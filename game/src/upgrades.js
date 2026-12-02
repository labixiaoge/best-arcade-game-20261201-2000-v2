// upgrades.js — the between-wave draft.
// Clearing a wave opens three upgrade cards; the player takes one (click,
// or keys 1-3) and the next wave starts. The draft is the long-game hook:
// beam width, cooling, flare reach, an extra lantern, burn rate, greed.
// The three offers are drawn without replacement from the six-card pool.

import { UPGRADES } from './config.js';

export function offerUpgrades(world) {
  const pool = [...UPGRADES];
  const offers = [];
  while (offers.length < 3 && pool.length) {
    const i = Math.floor(world.rng() * pool.length);
    offers.push(pool.splice(i, 1)[0]);
  }
  world.upgradeOffers = offers;
  world.state = 'upgrade';
  world.audio.upgradePick();
}

export function applyUpgrade(world, index) {
  const up = world.upgradeOffers[index];
  if (!up) return false;
  up.apply(world);
  world.upgradeOffers = [];
  world.upgradeTaken = up.name;
  world.audio.upgradePick();
  return true;
}
