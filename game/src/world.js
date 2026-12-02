// world.js — the game itself: state machine, waves, scoring, lives.
// States: title -> playing -> upgrade (draft) -> playing ... -> gameover.
// Score pays for risk: combo x1-x8, +50% for a kill inside the inner ring,
// +25% for a kill near the beam tip, +200 x wave for a perfect wave, and a
// medal per wave (gold for zero breaches, silver for one, bronze for more).
// Nights run 10 waves each; after wave 30 the nights loop endlessly.

import {
  VIEW, ISLAND, INNER_RING_R, BEAM_LEN, BEAM_TIP_R, COMBO, FLARE,
  LANTERNS, SCORING, nightOf, isStormWave, bossForWave,
} from './config.js';
import { makeRng } from './random.js';
import { buildManifest, makeShip, makeBoss, edgePoint, updateShip, updateBossAttack, splitDeath } from './enemies.js';
import { burnBeam, updateHeat, fireFlare } from './beam.js';
import { maybeDrop, updatePowerups } from './powerups.js';
import { offerUpgrades, applyUpgrade } from './upgrades.js';

export class World {
  constructor(audio, seed) {
    this.audio = audio;
    this.rng = makeRng(seed ?? ((Math.random() * 1e9) | 0));
    this.state = 'title';
    this.time = 0;
    this.score = 0;
    this.best = 648674; // v1's R1 score, shown on the title screen as the mark to beat
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.wave = 0;
    this.kills = 0;
    this.lives = LANTERNS.start;
    this.maxLives = LANTERNS.start;
    this.heat = 0;
    this.overheat = 0;
    this.flareCd = 0;
    this.beamAngle = -Math.PI / 2;
    this.firing = false;
    this.enemies = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.boss = null;
    this.bossIntro = 0;
    this.powerups = [];
    this.particles = [];
    this.sparks = [];
    this.floaters = [];
    this.flareFx = null;
    this.lightning = 0;
    this.flash = 0;
    this.shake = 0;
    this.storm = false;
    this.breachesThisWave = 0;
    this.medals = { gold: 0, silver: 0, bronze: 0 };
    this.lastMedal = '';
    this.perfectWaves = 0;
    this.upgradeOffers = [];
    this.upgradeTaken = '';
    this.mods = { beamWidth: 1, coolRate: 1, flareRadius: 1, burnRate: 1, scoreMul: 1 };
    this.effects = { wideUntil: 0, coolUntil: 0, doubleUntil: 0, ring: false, flareBoost: false };
    this.waveBanner = 0;
    this.breachFlash = 0;
    this.gameOverAt = 0;
  }

  startGame() {
    this.score = 0;
    this.combo = 1;
    this.bestCombo = 1;
    this.wave = 0;
    this.kills = 0;
    this.lives = LANTERNS.start;
    this.maxLives = LANTERNS.start;
    this.heat = 0;
    this.overheat = 0;
    this.flareCd = 0;
    this.enemies = [];
    this.powerups = [];
    this.particles = [];
    this.floaters = [];
    this.medals = { gold: 0, silver: 0, bronze: 0 };
    this.perfectWaves = 0;
    this.mods = { beamWidth: 1, coolRate: 1, flareRadius: 1, burnRate: 1, scoreMul: 1 };
    this.effects = { wideUntil: 0, coolUntil: 0, doubleUntil: 0, ring: false, flareBoost: false };
    this.state = 'playing';
    this.startWave(1);
  }

  startWave(n) {
    this.wave = n;
    this.state = 'playing'; // the upgrade draft hands back to playing here
    this.night = nightOf(n);
    this.storm = isStormWave(n);
    this.breachesThisWave = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0.6;
    this.boss = null;
    const { manifest, boss } = buildManifest(n, this.rng);
    this.spawnQueue = manifest;
    if (boss) {
      const p = edgePoint(this.rng);
      this.boss = makeBoss(boss, this.rng, n, p.x, p.y);
      this.enemies.push(this.boss);
      this.bossIntro = 2.2;
      this.audio.bossRoar();
    }
    this.waveBanner = 2.0;
    this.audio.waveHorn();
  }

  // One kill, scored. zone: 'close' (inner ring, +50%), 'tip' (beam tip,
  // +25%), or 'normal'. The combo climbs per kill, +2 while Double Combo runs.
  scoreKill(e, along) {
    const dist = Math.hypot(e.x - ISLAND.x, e.y - ISLAND.y);
    let mul = 1;
    let zone = 'normal';
    if (dist < INNER_RING_R) {
      mul = SCORING.closeCallMul;
      zone = 'close';
    } else if (along > BEAM_LEN - BEAM_TIP_R) {
      mul = SCORING.longShotMul;
      zone = 'tip';
    }
    const pts = Math.round(e.score * this.combo * mul * this.mods.scoreMul);
    this.score += pts;
    this.kills += 1;
    const step = this.effects.doubleUntil > this.time ? 2 : 1;
    this.combo = Math.min(COMBO.max, this.combo + step);
    this.comboTimer = COMBO.windowSeconds;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.floaters.push({
      x: e.x, y: e.y - 12,
      text: '+' + pts + (zone === 'close' ? ' CLOSE!' : zone === 'tip' ? ' LONG SHOT!' : ''),
      life: 0.9, color: zone === 'normal' ? '#ffd60a' : '#ff5a3c',
    });
    this.audio.killPop(this.combo);
    this.burst(e.x, e.y, e.color, e.kind === 'boss' ? 40 : 12);
    if (e.splits) splitDeath(e, this);
    maybeDrop(this, e.x, e.y);
    return pts;
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 40 + this.rng() * 160;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + this.rng() * 0.4, maxLife: 0.8, color, size: 2 + this.rng() * 3 });
    }
  }

  breach(e) {
    if (this.state !== 'playing') return; // no double-counting after game over
    if (this.effects.ring) {
      // The shield ring eats the breach instead of a lantern.
      this.effects.ring = false;
      this.floaters.push({ x: ISLAND.x, y: ISLAND.y - 90, text: 'SHIELD RING HELD!', life: 1.2, color: '#80ed99' });
      this.burst(e.x, e.y, '#80ed99', 16);
      return;
    }
    this.lives -= 1;
    this.breachesThisWave += 1;
    this.heat = 0; // a breach vents all heat and grants a moment of safety
    this.overheat = 0;
    this.breachFlash = 0.5;
    this.shake = Math.max(this.shake, 12);
    this.combo = 1;
    this.audio.breachBell();
    this.floaters.push({ x: ISLAND.x, y: ISLAND.y - 80, text: 'BREACH! -1 LANTERN', life: 1.4, color: '#ff5a3c' });
    if (this.lives <= 0) this.gameOver();
  }

  waveClear() {
    const clearBonus = SCORING.waveClearBase * this.wave;
    this.score += clearBonus;
    let medal = 'bronze';
    let bonus = 0;
    if (this.breachesThisWave === 0) {
      medal = 'gold';
      bonus = SCORING.perfectWaveMul * this.wave;
      this.perfectWaves += 1;
    } else if (this.breachesThisWave === 1) {
      medal = 'silver';
    }
    this.medals[medal] += 1;
    this.lastMedal = medal;
    this.score += bonus;
    this.floaters.push({
      x: VIEW.W / 2, y: 150,
      text: 'WAVE ' + this.wave + ' CLEAR  +' + clearBonus + (bonus ? '  PERFECT +' + bonus : '') + '  ' + medal.toUpperCase() + ' MEDAL',
      life: 2.2, color: '#ffd60a',
    });
    offerUpgrades(this);
  }

  gameOver() {
    this.state = 'gameover';
    this.gameOverAt = this.time;
    this.best = Math.max(this.best, this.score);
    this.audio.setHum(false);
  }

  update(dt, input) {
    this.time += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.lightning > 0) this.lightning -= dt;
    if (this.breachFlash > 0) this.breachFlash -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.waveBanner > 0) this.waveBanner -= dt;
    if (this.bossIntro > 0) this.bossIntro -= dt;
    if (this.flareCd > 0) this.flareCd -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.flareFx) {
      this.flareFx.life -= dt;
      this.flareFx.r += (this.flareFx.maxR - this.flareFx.r) * dt * 14;
      if (this.flareFx.life <= 0) this.flareFx = null;
    }
    this.updateParticles(dt);
    this.updateFloaters(dt);

    if (this.state === 'title') {
      this.driftTitle(dt);
      return;
    }
    if (this.state === 'gameover') {
      if (input.restartQueued || input.clicked) this.startGame();
      return;
    }
    if (this.state === 'upgrade') {
      const pick = input.upgradePick || input.clickedCard;
      if (pick >= 1 && pick <= 3) {
        if (applyUpgrade(this, pick - 1)) {
          this.startWave(this.wave + 1);
        }
      }
      return;
    }

    // --- playing ---
    this.beamAngle = input.aimAngle(dt);
    this.firing = input.wantsFire() && this.overheat <= 0;
    if (input.flareQueued) {
      const flareKills = fireFlare(this);
      if (flareKills) for (const k of flareKills) this.scoreKill(k.enemy, k.along);
      this.removeDead();
    }
    updateHeat(this, dt);
    const { kills } = burnBeam(this, dt);
    for (const k of kills) this.scoreKill(k.enemy, k.along);
    this.removeDead();
    updatePowerups(this, dt);

    // Spawn director: one ship every interval, faster on storm waves.
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const type = this.spawnQueue.shift();
        const count = type.pack || 1;
        for (let i = 0; i < count; i++) {
          const p = edgePoint(this.rng);
          this.enemies.push(makeShip(type, this.rng, this.wave, p.x + i * 18, p.y + i * 10));
        }
        this.spawnTimer = this.storm ? 0.45 : 0.8;
      }
    }

    // Move everything; breaches cost lanterns.
    for (const e of [...this.enemies]) {
      if (e.kind === 'boss') updateBossAttack(e, dt, this);
      if (updateShip(e, dt, this) === 'breach') {
        this.enemies = this.enemies.filter((x) => x !== e);
        this.breach(e);
        if (this.state !== 'playing') return;
      }
    }

    // Wave clear: queue empty, no ships left (boss included).
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && this.state === 'playing') {
      this.waveClear();
    }
    this.audio.setHum(this.firing);
  }

  removeDead() {
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.sparks) s.life -= dt;
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  updateFloaters(dt) {
    for (const f of this.floaters) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // Title screen ambience: a few ships drift in from the edges, never breaching.
  driftTitle(dt) {
    if (this.enemies.length < 6 && this.rng() < 0.02) {
      const p = edgePoint(this.rng);
      const type = { key: 'skiff', name: 'Skiff', hp: 1, speed: 26, size: 15, color: '#ff5a3c', shape: 'triangle', score: 10, behavior: 'straight' };
      this.enemies.push(makeShip(type, this.rng, 1, p.x, p.y));
    }
    for (const e of this.enemies) {
      const dx = ISLAND.x - e.x;
      const dy = ISLAND.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * e.speed * dt;
      e.y += (dy / d) * e.speed * dt;
    }
    this.enemies = this.enemies.filter((e) => Math.hypot(e.x - ISLAND.x, e.y - ISLAND.y) > ISLAND.r + 90);
  }
}
