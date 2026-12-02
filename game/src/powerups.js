// powerups.js — drops, drift, and pickup.
// A kill has a ~12% chance to drop one of five power-ups. The drop drifts
// slowly toward the island; touching it with the beam collects it, and so
// does letting it reach the shore. Each one is a timed effect on the world,
// except Flare Charge, which readies the flare at once.

import { POWERUPS, DROP_CHANCE_TOTAL, ISLAND } from './config.js';
import { chance } from './random.js';
import { beamHitDistance } from './beam.js';

export function maybeDrop(world, x, y) {
  if (!chance(world.rng, DROP_CHANCE_TOTAL)) return;
  let roll = world.rng() * DROP_CHANCE_TOTAL;
  let type = POWERUPS[0];
  for (const p of POWERUPS) {
    roll -= p.dropChance;
    if (roll <= 0) {
      type = p;
      break;
    }
  }
  world.powerups.push({ key: type.key, name: type.name, color: type.color, seconds: type.seconds, desc: type.desc, x, y, life: 14 });
}

export function applyPowerup(world, p) {
  world.audio.pickupChime();
  world.floaters.push({ x: p.x, y: p.y - 18, text: p.name + '!', life: 1.2, color: p.color });
  if (p.key === 'wide') world.effects.wideUntil = world.time + p.seconds;
  else if (p.key === 'cool') world.effects.coolUntil = world.time + p.seconds;
  else if (p.key === 'double') world.effects.doubleUntil = world.time + p.seconds;
  else if (p.key === 'ring') world.effects.ring = true;
  else if (p.key === 'flare') {
    world.flareCd = 0;
    world.effects.flareBoost = true;
  }
}

export function updatePowerups(world, dt) {
  for (const p of world.powerups) {
    // Drift toward the island, slowly, so a drop is never out of reach.
    const dx = ISLAND.x - p.x;
    const dy = ISLAND.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.x += (dx / d) * 16 * dt;
    p.y += (dy / d) * 16 * dt;
    p.life -= dt;
    if (beamHitDistance(world, p.x, p.y) >= 0 && world.firing) {
      applyPowerup(world, p);
      p.life = 0;
    } else if (d < ISLAND.r + 10) {
      applyPowerup(world, p);
      p.life = 0;
    }
  }
  world.powerups = world.powerups.filter((p) => p.life > 0);
}
