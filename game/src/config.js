// config.js — every number that tunes LAST LIGHTHOUSE v2.
// One place for the whole balance sheet: waves, nights, enemies, bosses,
// power-ups, upgrades, heat, combo and scoring. Nothing else in the game
// hard-codes a balance number; it reads it from here.

export const VIEW = { W: 1280, H: 480 };

export const ISLAND = { x: 640, y: 240, r: 46 };
export const INNER_RING_R = 130; // kills inside this ring pay the close-call bonus
export const BEAM_LEN = 620; // beam tip: kills near the tip pay the long-shot bonus
export const BEAM_TIP_R = 90; // within this distance of the beam tip counts as long-shot

export const HEAT = {
  perSecondFiring: 34, // heat gained while the beam burns
  coolPerSecond: 30, // heat shed while the beam is off
  overheatLockSeconds: 2.5, // beam dead time after hitting 100%
  warningAt: 75, // heat bar turns red and the lamp hisses
};

export const COMBO = {
  windowSeconds: 3, // a kill inside this window after the last one raises the combo
  max: 8, // combo multiplier caps at x8
};

export const FLARE = {
  cooldownSeconds: 8,
  baseRadius: 260,
  comboCost: 0.25, // firing a flare spends a quarter of the current combo
  bossDamage: 12, // flat damage a flare deals to a boss
};

export const LANTERNS = { start: 3, max: 5 };

export const NIGHTS = {
  wavesPerNight: 10, // night 1 = waves 1-10, night 2 = 11-20, night 3 = 21-30
  totalStoryWaves: 30, // after wave 30 the nights loop endlessly, harder each loop
  speedPerNight: 0.08, // +8% enemy speed every night
  hpPerNight: 1, // +1 HP for small ships every night, capped below
  hpBonusCap: 2,
};

// Wave size: 4 + N, and after wave 10 one extra ship per wave on top.
export function waveSize(wave) {
  return 4 + wave + Math.max(0, wave - 10);
}
export function nightOf(wave) {
  return Math.floor((wave - 1) / NIGHTS.wavesPerNight) + 1;
}
export function isStormWave(wave) {
  return wave % 5 === 0;
}
export function isBossWave(wave) {
  return wave % 5 === 0;
}

// --- The eight ships -------------------------------------------------------
// shape is the draw routine render.js picks; behavior is the movement update
// enemies.js runs. unlockWave is the first wave the type can appear in.
export const ENEMY_TYPES = [
  { key: 'skiff', name: 'Skiff', hp: 1, speed: 42, size: 15, color: '#ff5a3c', shape: 'triangle', score: 10, unlockWave: 1, behavior: 'straight' },
  { key: 'darter', name: 'Darter', hp: 1, speed: 78, size: 12, color: '#ff9f1c', shape: 'dart', score: 15, unlockWave: 2, behavior: 'zigzag' },
  { key: 'hulk', name: 'Hulk', hp: 3, speed: 30, size: 24, color: '#e63946', shape: 'hex', score: 30, unlockWave: 3, behavior: 'straight', bar: true },
  { key: 'splitter', name: 'Splitter', hp: 2, speed: 46, size: 18, color: '#b388ff', shape: 'diamond', score: 20, unlockWave: 4, behavior: 'straight', splits: true },
  { key: 'weaver', name: 'Weaver', hp: 2, speed: 55, size: 14, color: '#2ec4b6', shape: 'crescent', score: 25, unlockWave: 5, behavior: 'sine' },
  { key: 'bulwark', name: 'Bulwark', hp: 3, speed: 34, size: 20, color: '#7fb3ff', shape: 'shield', score: 35, unlockWave: 6, behavior: 'straight', shielded: true, bar: true },
  { key: 'mite', name: 'Mite', hp: 1, speed: 96, size: 8, color: '#ffe66d', shape: 'dot', score: 8, unlockWave: 7, behavior: 'straight', pack: 3 },
  { key: 'shade', name: 'Shade', hp: 2, speed: 40, size: 17, color: '#c77dff', shape: 'wisp', score: 30, unlockWave: 8, behavior: 'drift', dampens: true },
];

// --- The three bosses, one every 5 waves -----------------------------------
export const BOSS_TYPES = [
  { wave: 5, key: 'kraken', name: 'KRAKEN HULK', hp: 42, speed: 22, size: 52, color: '#e63946', shape: 'kraken', score: 500, special: 'spawnMites' },
  { wave: 10, key: 'stormcaller', name: 'STORM CALLER', hp: 64, speed: 26, size: 56, color: '#7fb3ff', shape: 'caller', score: 800, special: 'lightning' },
  { wave: 15, key: 'dreadnought', name: 'DREADNOUGHT', hp: 95, speed: 18, size: 62, color: '#ff9f1c', shape: 'dread', score: 1200, special: 'charge', shielded: true },
];
// Bosses repeat on later loops: wave 20 is Kraken again, 25 Storm Caller, 30 Dreadnought.
export function bossForWave(wave) {
  if (!isBossWave(wave)) return null;
  const cycle = Math.floor((wave - 1) / 5) % 3;
  return BOSS_TYPES[cycle];
}

// --- The five power-up drops -----------------------------------------------
// dropChance is rolled per kill. Effects last `seconds` unless noted.
export const POWERUPS = [
  { key: 'wide', name: 'WIDE BEAM', color: '#ffd60a', seconds: 15, dropChance: 0.03, desc: 'Beam +60% wide' },
  { key: 'cool', name: 'RAPID COOL', color: '#4cc9f0', seconds: 15, dropChance: 0.03, desc: 'Heat sheds 2x faster' },
  { key: 'double', name: 'DOUBLE COMBO', color: '#ff5a3c', seconds: 15, dropChance: 0.025, desc: 'Each kill raises combo +2' },
  { key: 'ring', name: 'SHIELD RING', color: '#80ed99', seconds: 20, dropChance: 0.02, desc: 'Blocks the next breach' },
  { key: 'flare', name: 'FLARE CHARGE', color: '#ff9f1c', seconds: 0, dropChance: 0.015, desc: 'Flare ready now, +50% radius' },
];
export const DROP_CHANCE_TOTAL = POWERUPS.reduce((s, p) => s + p.dropChance, 0);

// --- Between-wave upgrade draft: pick 1 of 3 --------------------------------
export const UPGRADES = [
  { key: 'beamWidth', name: '+BEAM WIDTH', desc: 'Beam 10% wider, forever', apply: (w) => { w.mods.beamWidth *= 1.1; } },
  { key: 'coolRate', name: '+COOLING', desc: 'Heat sheds 12% faster, forever', apply: (w) => { w.mods.coolRate *= 1.12; } },
  { key: 'flareRadius', name: '+FLARE REACH', desc: 'Flare radius +15%, forever', apply: (w) => { w.mods.flareRadius *= 1.15; } },
  { key: 'lantern', name: '+LANTERN', desc: '+1 lantern, up to 5', apply: (w) => { w.maxLives = Math.min(LANTERNS.max, w.maxLives + 1); w.lives = Math.min(w.maxLives, w.lives + 1); } },
  { key: 'burn', name: '+BURN', desc: 'Beam burns 15% faster, forever', apply: (w) => { w.mods.burnRate *= 1.15; } },
  { key: 'greed', name: '+GREED', desc: 'All scores +10%, forever', apply: (w) => { w.mods.scoreMul *= 1.1; } },
];

// --- Scoring ----------------------------------------------------------------
export const SCORING = {
  closeCallMul: 1.5, // kill inside the inner ring
  longShotMul: 1.25, // kill near the beam tip
  waveClearBase: 50, // wave-clear bonus is 50 x wave
  perfectWaveMul: 200, // perfect wave (zero breaches) pays 200 x wave extra
};
