// beam.js — the lamp beam: aim, heat, flare, and what it burns.
// The beam is a wedge from the island centre. An enemy is hit when it lies
// inside the wedge and within beam range. Bulwarks and the Dreadnought wear
// a frontal shield: a beam that meets them nearly head-on is deflected with
// a spark and no damage — they must be caught from the side or the rear.
// Shades dampen the lamp while any of them is alive: the beam burns slower.

import { ISLAND, BEAM_LEN, HEAT, FLARE, COMBO } from './config.js';

export function beamWidth(world) {
  let w = 15 * world.mods.beamWidth;
  if (world.effects.wideUntil > world.time) w *= 1.6;
  return w;
}

export function beamLength() {
  return BEAM_LEN;
}

// Is point (x, y) inside the beam wedge? Returns the distance along the beam.
export function beamHitDistance(world, x, y) {
  const dx = x - ISLAND.x;
  const dy = y - ISLAND.y;
  const along = dx * Math.cos(world.beamAngle) + dy * Math.sin(world.beamAngle);
  if (along < 0 || along > beamLength()) return -1;
  const across = Math.abs(-dx * Math.sin(world.beamAngle) + dy * Math.cos(world.beamAngle));
  const half = beamWidth(world) / 2 + (along / beamLength()) * 10; // wedge widens outward
  if (across > half) return -1;
  return along;
}

// A shielded hull deflects a nearly head-on beam. True when the beam meets
// the ship from its front (the ship sails at the island, the beam comes
// from the island, so a parallel meeting is frontal).
export function isFrontalHit(world, e) {
  if (!e.shielded) return false;
  const toIsland = Math.atan2(ISLAND.y - e.y, ISLAND.x - e.x);
  let diff = Math.abs(world.beamAngle - toIsland);
  while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
  return diff < 0.7;
}

// Burn every enemy inside the wedge for one frame. Returns the list of kills
// and deflections so world.js can score them and render.js can spark them.
export function burnBeam(world, dt) {
  const kills = [];
  const deflects = [];
  if (!world.firing || world.overheat > 0) return { kills, deflects };
  const dampened = world.enemies.some((e) => e.dampens);
  const dps = 2.4 * world.mods.burnRate * (dampened ? 0.6 : 1);
  for (const e of world.enemies) {
    const along = beamHitDistance(world, e.x, e.y);
    if (along < 0) continue;
    if (isFrontalHit(world, e)) {
      deflects.push({ x: e.x, y: e.y, along });
      continue;
    }
    e.burn += dps * dt;
    e.flash = 0.08;
    world.sparks.push({ x: e.x, y: e.y, life: 0.15, color: '#ffd60a' });
    if (e.burn >= 1) {
      e.burn = 0;
      e.hp -= 1;
      if (e.hp <= 0) kills.push({ enemy: e, along });
    }
  }
  return { kills, deflects };
}

// Heat model: firing builds heat, resting sheds it, 100% locks the lamp out.
export function updateHeat(world, dt) {
  if (world.firing && world.overheat <= 0) {
    world.heat += HEAT.perSecondFiring * dt;
    if (world.heat >= 100) {
      world.heat = 100;
      world.overheat = HEAT.overheatLockSeconds;
      world.audio.overheatHiss();
      world.floaters.push({ x: ISLAND.x, y: ISLAND.y - 80, text: 'OVERHEAT!', life: 1.2, color: '#ff5a3c' });
    }
  } else {
    let rate = HEAT.coolPerSecond * world.mods.coolRate;
    if (world.effects.coolUntil > world.time) rate *= 2;
    world.heat = Math.max(0, world.heat - rate * dt);
  }
  if (world.overheat > 0) world.overheat -= dt;
}

// Flare pulse: radial blast around the island. Kills small ships outright,
// wounds bosses, costs a quarter of the combo, then cools down.
export function fireFlare(world) {
  if (world.flareCd > 0 || world.state !== 'playing') return false;
  const radius = FLARE.baseRadius * world.mods.flareRadius * (world.effects.flareBoost ? 1.5 : 1);
  world.effects.flareBoost = false;
  world.flareCd = FLARE.cooldownSeconds;
  world.combo = Math.max(1, Math.floor(world.combo * (1 - FLARE.comboCost)));
  world.audio.flareBoom();
  world.shake = Math.max(world.shake, 8);
  world.flash = 0.25;
  world.flareFx = { x: ISLAND.x, y: ISLAND.y, r: 0, maxR: radius, life: 0.4 };
  const kills = [];
  for (const e of [...world.enemies]) {
    const d = Math.hypot(e.x - ISLAND.x, e.y - ISLAND.y);
    if (d > radius) continue;
    if (e.kind === 'boss') {
      e.hp -= FLARE.bossDamage;
      e.flash = 0.15;
      if (e.hp <= 0) kills.push({ enemy: e, along: d });
    } else {
      e.hp = 0; // a flare kill must actually remove the ship (removeDead filters hp > 0)
      kills.push({ enemy: e, along: d });
    }
  }
  return kills;
}
