// enemies.js — the spawn director and every ship's movement.
// Eight ships, each with its own silhouette, speed and trick: Skiffs sail
// straight, Darters zigzag, Hulks soak the beam, Splitters birth Darters,
// Weavers ride a sine wave, Bulwarks can only be hit from the side or rear,
// Mites arrive in packs of three, and Shades dampen the beam while alive.
// Bosses arrive every 5th wave with their own attack clock.

import {
  ENEMY_TYPES, BOSS_TYPES, bossForWave, waveSize, nightOf, isStormWave,
  NIGHTS, VIEW, ISLAND,
} from './config.js';
import { range, pick, chance } from './random.js';

let nextId = 1;

export function makeShip(type, rng, wave, x, y) {
  const night = nightOf(wave);
  const speedMul = 1 + NIGHTS.speedPerNight * (night - 1);
  const hpBonus = type.hp <= 2 ? Math.min(NIGHTS.hpBonusCap, night - 1) : 0;
  const angleToIsland = Math.atan2(ISLAND.y - y, ISLAND.x - x);
  return {
    id: nextId++,
    kind: 'ship',
    key: type.key,
    name: type.name,
    x, y,
    hp: type.hp + hpBonus,
    maxHp: type.hp + hpBonus,
    speed: type.speed * speedMul * range(rng, 0.9, 1.1),
    size: type.size,
    color: type.color,
    shape: type.shape,
    score: type.score,
    behavior: type.behavior,
    splits: !!type.splits,
    shielded: !!type.shielded,
    dampens: !!type.dampens,
    pack: type.pack || 1,
    bar: !!type.bar,
    heading: angleToIsland, // direction the ship sails (toward the island)
    phase: rng() * Math.PI * 2, // sine / zigzag phase
    burn: 0, // accumulated beam heat on this hull
    flash: 0, // white hit-flash timer
    wobble: range(rng, 0.6, 1.4),
  };
}

export function makeBoss(boss, rng, wave, x, y) {
  const loop = Math.floor((wave - 1) / 15); // endless loops make bosses tougher
  const angleToIsland = Math.atan2(ISLAND.y - y, ISLAND.x - x);
  return {
    id: nextId++,
    kind: 'boss',
    key: boss.key,
    name: boss.name,
    x, y,
    hp: boss.hp + loop * 20,
    maxHp: boss.hp + loop * 20,
    speed: boss.speed,
    size: boss.size,
    color: boss.color,
    shape: boss.shape,
    score: boss.score,
    behavior: 'straight',
    special: boss.special,
    shielded: !!boss.shielded,
    heading: angleToIsland,
    phase: 0,
    burn: 0,
    flash: 0,
    wobble: 1,
    bar: true,
    attackAt: 4, // seconds until the boss's first special attack
    chargeT: 0, // dreadnought charge timer
  };
}

// Pick a spawn point on a screen edge, away from the island.
export function edgePoint(rng) {
  const side = Math.floor(rng() * 4);
  const m = 24;
  if (side === 0) return { x: range(rng, m, VIEW.W - m), y: -m };
  if (side === 1) return { x: range(rng, m, VIEW.W - m), y: VIEW.H + m };
  if (side === 2) return { x: -m, y: range(rng, m, VIEW.H - m) };
  return { x: VIEW.W + m, y: range(rng, m, VIEW.H - m) };
}

// The wave's manifest: how many of each unlocked type, storm waves weighted
// to darters and mites, boss waves led by the boss plus escorts.
export function buildManifest(wave, rng) {
  const size = waveSize(wave);
  const unlocked = ENEMY_TYPES.filter((t) => t.unlockWave <= wave);
  const storm = isStormWave(wave);
  const manifest = [];
  const boss = bossForWave(wave);
  let remaining = size;
  if (boss) remaining = Math.max(2, size - 4); // boss + a small escort
  for (let i = 0; i < remaining; i++) {
    let type;
    if (storm && chance(rng, 0.55)) {
      type = pick(rng, unlocked.filter((t) => t.key === 'darter' || t.key === 'mite'));
    } else {
      // Later waves weight toward the harder half of the unlocked roster.
      const hard = unlocked.filter((t) => t.unlockWave >= 4);
      type = hard.length && chance(rng, Math.min(0.65, 0.25 + wave * 0.02))
        ? pick(rng, hard)
        : pick(rng, unlocked);
    }
    manifest.push(type);
  }
  return { manifest, boss };
}

// One ship's movement for a frame. Returns 'breach' when it reaches the island.
export function updateShip(e, dt, world) {
  const dx = ISLAND.x - e.x;
  const dy = ISLAND.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const toIsland = Math.atan2(dy, dx);
  e.heading = toIsland;
  let vx = (dx / dist) * e.speed;
  let vy = (dy / dist) * e.speed;
  const t = world.time + e.phase * e.wobble;

  if (e.behavior === 'zigzag') {
    const px = -dy / dist;
    const py = dx / dist;
    const sway = Math.sin(t * 5) * e.speed * 0.7;
    vx += px * sway;
    vy += py * sway;
  } else if (e.behavior === 'sine') {
    const px = -dy / dist;
    const py = dx / dist;
    const sway = Math.sin(t * 2.4) * e.speed * 0.85;
    vx += px * sway;
    vy += py * sway;
  } else if (e.behavior === 'drift') {
    // Shades wander sideways and flicker; they never hurry.
    const px = -dy / dist;
    const py = dx / dist;
    const sway = Math.sin(t * 1.6) * e.speed * 0.9;
    vx = vx * 0.7 + px * sway;
    vy = vy * 0.7 + py * sway;
  }
  if (e.chargeT > 0) {
    // Dreadnought charge: triple speed straight at the island.
    e.chargeT -= dt;
    vx *= 3;
    vy *= 3;
  }
  e.x += vx * dt;
  e.y += vy * dt;
  if (e.flash > 0) e.flash -= dt;
  if (dist < ISLAND.r + e.size * 0.4) return 'breach';
  return null;
}

// Boss special attacks, on a clock. Mites spawn, lightning stuns the lamp,
// the dreadnought charges.
export function updateBossAttack(boss, dt, world) {
  boss.attackAt -= dt;
  if (boss.attackAt > 0) return;
  if (boss.special === 'spawnMites') {
    const mite = ENEMY_TYPES.find((t) => t.key === 'mite');
    for (let i = 0; i < 3; i++) {
      world.enemies.push(makeShip(mite, world.rng, world.wave, boss.x + (i - 1) * 26, boss.y + 18));
    }
    world.floaters.push({ x: boss.x, y: boss.y - 60, text: 'MITES!', life: 1, color: '#ffe66d' });
    boss.attackAt = 6;
  } else if (boss.special === 'lightning') {
    world.lightning = 0.35; // white flash + the lamp stutters
    world.heat = Math.min(100, world.heat + 22);
    world.shake = Math.max(world.shake, 10);
    world.floaters.push({ x: boss.x, y: boss.y - 60, text: 'LIGHTNING!', life: 1, color: '#7fb3ff' });
    boss.attackAt = 5;
  } else if (boss.special === 'charge') {
    boss.chargeT = 1.1;
    world.floaters.push({ x: boss.x, y: boss.y - 70, text: 'CHARGE!', life: 1, color: '#ff9f1c' });
    boss.attackAt = 8;
  }
}

// A splitter dies into two darters at its own position.
export function splitDeath(e, world) {
  const darter = ENEMY_TYPES.find((t) => t.key === 'darter');
  for (let i = 0; i < 2; i++) {
    const child = makeShip(darter, world.rng, world.wave, e.x + (i === 0 ? -14 : 14), e.y + 10);
    child.phase = world.rng() * Math.PI * 2;
    world.enemies.push(child);
  }
}
