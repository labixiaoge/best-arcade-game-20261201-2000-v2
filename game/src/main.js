// main.js — boot, the frame loop, and the test hook.
// Normal play runs on requestAnimationFrame with a clamped delta. Screenshot
// mode (?shot=...&seed=1) builds a scripted state, renders one frame and
// stops, so the pixels are identical on every run. window.__game exposes
// the live state for scripted play-tests: aim, fire, read the score, force
// breaches, skip the upgrade draft.

import { VIEW } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { AudioBank } from './audio.js';
import { drawWorld } from './render.js';
import { applyShot } from './shots.js';
import { applyUpgrade } from './upgrades.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.W;
canvas.height = VIEW.H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

const audio = new AudioBank();
const input = new Input(canvas);
const world = new World(audio, shot ? 1 : undefined);

let paused = false;
let last = performance.now();

function render() {
  drawWorld(ctx, world);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (input.pauseQueued) paused = !paused;
  if (input.muteQueued) {
    audio.ensure();
    audio.toggleMute();
  }
  if (!paused) {
    if (world.state === 'title' && (input.clicked || input.pressed.has('Enter') || input.pressed.has('Space'))) {
      audio.ensure();
      world.startGame();
    }
    if (world.state === 'upgrade' && input.clicked) {
      const rects = world.upgradeCardRects || [];
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (input.clickX >= r.x && input.clickX <= r.x + r.w && input.clickY >= r.y && input.clickY <= r.y + r.h) {
          input.clickedCard = i + 1;
        }
      }
    }
    world.update(dt, input);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('PAUSED — P TO RESUME', VIEW.W / 2, VIEW.H / 2);
  }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shot) {
  // Deterministic screenshot mode: one scripted frame, then stop.
  applyShot(world, shot);
  render();
  window.__shotDone = true;
} else {
  requestAnimationFrame(frame);
}

// Test hook: drives the game headlessly for scripted play-tests.
window.__game = {
  world,
  state: () => world.state,
  score: () => world.score,
  wave: () => world.wave,
  lives: () => world.lives,
  combo: () => world.combo,
  heat: () => world.heat,
  kills: () => world.kills,
  enemies: () => world.enemies.map((e) => ({ key: e.key, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), hp: e.hp })),
  start: () => world.startGame(),
  aim: (x, y) => { input.mouseX = x; input.mouseY = y; },
  setFiring: (b) => { input.mouseDown = b; },
  flare: () => { input.flareQueued = true; },
  tick: (dt) => world.update(dt, input),
  // Teleport breaches: the fastest honest way to reach game over in a test.
  forceBreach: (n) => { for (let i = 0; i < n; i++) world.breach({ x: 640, y: 240 }); },
  skipUpgrade: () => {
    if (world.state === 'upgrade') {
      applyUpgrade(world, 0);
      world.startWave(world.wave + 1);
    }
  },
};
