// shots.js — deterministic screenshot states (?shot=start|play|end|storm&seed=1).
// Each state builds the world from seed 1, runs a fixed number of 1/60 s
// ticks with scripted input, renders once, and freezes. No wall clock, no
// Math.random, no audio: the same query always paints the same pixels.

import { ISLAND } from './config.js';
import { ENEMY_TYPES, BOSS_TYPES } from './config.js';
import { makeShip, makeBoss, edgePoint } from './enemies.js';
import { makeRng } from './random.js';

function scriptedInput(angle, firing) {
  return {
    aimAngle: () => angle,
    wantsFire: () => firing,
    flareQueued: false,
    upgradePick: 0,
    clickedCard: 0,
    restartQueued: false,
    clicked: false,
  };
}

function scatterShips(world, entries) {
  // entries: [typeKey, angleAroundIsland, distance] — fixed stage positions.
  for (const [key, ang, dist] of entries) {
    const type = ENEMY_TYPES.find((t) => t.key === key);
    const x = ISLAND.x + Math.cos(ang) * dist;
    const y = ISLAND.y + Math.sin(ang) * dist;
    world.enemies.push(makeShip(type, world.rng, world.wave, x, y));
  }
}

export function applyShot(world, shot) {
  world.rng = makeRng(1);
  const dt = 1 / 60;
  if (shot === 'start') {
    world.state = 'title';
    world.score = 0;
    world.wave = 1;
    world.night = 1;
    scatterShips(world, [
      ['skiff', -2.4, 260], ['darter', -0.6, 300], ['hulk', 2.6, 400],
      ['weaver', 0.9, 240], ['mite', -1.4, 180], ['shade', 1.8, 200],
    ]);
    for (let i = 0; i < 40; i++) world.update(dt, scriptedInput(-Math.PI / 2, false));
    return;
  }

  if (shot === 'play') {
    // Wave 4 mid-action: beam burning, combo x5, a hulk and a bulwark with
    // health bars, a weaver, a shade, a mite pack, a power-up on the water,
    // floating score text — the densest honest frame of the game.
    world.startGame();
    world.wave = 4;
    world.night = 1;
    world.score = 12480;
    world.combo = 5;
    world.comboTimer = 2.4;
    world.bestCombo = 6;
    world.kills = 87;
    world.heat = 62;
    world.medals = { gold: 2, silver: 1, bronze: 0 };
    world.spawnQueue = [];
    world.enemies = [];
    scatterShips(world, [
      ['hulk', -2.5, 230], ['bulwark', 2.5, 230], ['weaver', -2.9, 260],
      ['darter', -0.3, 300], ['skiff', 0.5, 320], ['splitter', 1.2, 220],
      ['shade', 2.0, 240], ['mite', -2.6, 170], ['mite', -2.5, 190], ['mite', -2.7, 200],
      ['skiff', 2.9, 280], ['darter', 0.1, 260],
    ]);
    world.enemies[0].hp = 2; // the hulk has already taken a hit: bar at 2/3
    world.enemies[1].hp = 2; // the bulwark at 2/3
    world.powerups.push({ key: 'wide', name: 'WIDE BEAM', color: '#ffd60a', seconds: 15, desc: 'Beam +60% wide', x: 880, y: 150, life: 12 });
    world.floaters.push({ x: 520, y: 120, text: '+120 CLOSE!', life: 0.9, color: '#ff5a3c' });
    world.floaters.push({ x: 760, y: 300, text: '+40', life: 0.9, color: '#ffd60a' });
    // Aim up-left at the hulk: the beam stays clear of the score at top centre.
    const angle = -2.5;
    for (let i = 0; i < 24; i++) world.update(dt, scriptedInput(angle, true));
    return;
  }

  if (shot === 'storm') {
    // Wave 5: the Kraken Hulk boss with its health bar and intro banner,
    // rain, a lightning flash, and a darter swarm around it.
    world.startGame();
    world.wave = 5;
    world.night = 1;
    world.storm = true;
    world.score = 8240;
    world.combo = 4;
    world.comboTimer = 2.0;
    world.kills = 61;
    world.heat = 48;
    world.medals = { gold: 3, silver: 1, bronze: 0 };
    world.spawnQueue = [];
    world.enemies = [];
    const boss = BOSS_TYPES[0];
    world.boss = makeBoss(boss, world.rng, 5, 880, 170);
    world.boss.hp = 31; // already wounded: bar at ~3/4
    world.enemies.push(world.boss);
    world.bossIntro = 1.8;
    world.lightning = 0.12;
    scatterShips(world, [
      ['darter', -2.7, 260], ['darter', -2.4, 240], ['darter', -2.2, 200],
      ['mite', -0.4, 280], ['mite', -0.2, 300], ['mite', 0.3, 280],
      ['skiff', 1.0, 220], ['weaver', 2.4, 260], ['splitter', 2.8, 280],
      ['darter', 0.6, 300],
    ]);
    const angle = Math.atan2(170 - 240, 880 - 640);
    for (let i = 0; i < 18; i++) world.update(dt, scriptedInput(angle, true));
    world.bossIntro = 1.8; // keep the banner up for the photo
    world.waveBanner = 0; // the wave banner would collide with the boss banner
    world.lightning = 0.12;
    return;
  }

  // 'end': game over with the final score big in the middle.
  world.startGame();
  world.wave = 9;
  world.night = 1;
  world.score = 18930;
  world.kills = 143;
  world.bestCombo = 8;
  world.lives = 0;
  world.medals = { gold: 4, silver: 3, bronze: 2 };
  world.perfectWaves = 4;
  world.enemies = [];
  world.spawnQueue = [];
  world.gameOver();
}
