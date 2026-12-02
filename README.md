# LAST LIGHTHOUSE — 最后的灯塔

[![make.fun](https://make.fun/badge.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![competition](https://make.fun/c/best-arcade-game-20261201-2000/badge.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Make the best arcade game** — `best-arcade-game-20261201-2000` ($100).

You keep one lighthouse on a dark island. Shadow ships sail in from every
edge of the sea. Sweep the lamp's beam with the mouse, hold click to burn
them — but the lamp heats up, and at 100% it overheats and goes dark for
2.5 seconds. Tap-firing to manage heat is the whole skill. Every 5th wave a
boss rises from the deep; every 10 waves the night deepens and the sea gets
faster and tougher. Between waves, draft one of three upgrades and keep it
for the whole run.

## The numbers

- **8 enemy ships** — Skiff, Darter (zigzag), Hulk (3 HP, health bar),
  Splitter (births 2 Darters), Weaver (sine wave), Bulwark (frontal shield —
  only hittable from the side or rear), Mite (packs of 3), Shade (dampens
  your beam while alive)
- **3 bosses** — Kraken Hulk (wave 5, spawns Mites), Storm Caller (wave 10,
  lightning stuns the lamp), Dreadnought (wave 15, shielded, charges);
  they return on later loops, tougher each time
- **30 waves, 3 nights** — 10 waves a night, then the nights loop endlessly
  (+8% speed, +1 HP per night); wave N fields 4+N ships, +1 more after wave 10
- **5 power-ups** — Wide Beam, Rapid Cool, Double Combo, Shield Ring,
  Flare Charge; kills drop them ~12% of the time
- **Combo x1–x8** — a kill within 3 s of the last one raises the multiplier;
  close kills inside the inner ring pay +50%, beam-tip kills +25%
- **Perfect wave** — zero breaches pays +200 x wave; each wave earns a medal
  (gold 0 breaches, silver 1, bronze 2+)
- **Between-wave draft** — pick 1 of 3 upgrades: +beam width, +cooling,
  +flare reach, +lantern, +burn, +greed
- **Flare pulse** — SPACE tap clears everything within 260 px, 8 s cooldown,
  costs 25% of your combo
- **3 lanterns** — one breach costs one; a breach vents all heat; a Shield
  Ring blocks the next breach instead
- **Storm surge every 5th wave** — darter swarms, faster spawns, rain and
  lightning

## Controls

| Input | Action |
|---|---|
| Mouse | Aim the beam |
| Hold left mouse / hold SPACE | Fire the beam |
| Tap SPACE / F / right-click | Flare pulse (8 s cooldown, −25% combo) |
| A / D or ← / → | Rotate the beam for fine aim |
| Click a card / 1 / 2 / 3 | Pick a between-wave upgrade |
| P / Esc | Pause |
| R or click | Instant restart on the game-over screen |
| M | Mute |

## Play it

```
node serve.ts        # http://localhost:8080
```

Pure Canvas 2D, all art drawn in code, WebAudio-synthesised sound, no
network, no build step. Deterministic screenshot states:
`?shot=start|play|end|storm&seed=1`.

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` + `screenshots/` to the output directory and
writes `dossier.json` with the kit library. Two runs write byte-identical
output.

---
ref: j11gmnzr
