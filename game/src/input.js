// input.js — mouse aim, hold-to-fire, tap-SPACE flare, keys.
// The beam follows the cursor from the island centre. Holding the left mouse
// button (or holding SPACE) fires the beam; a quick SPACE tap fires a flare
// instead. A / D or the arrow keys rotate the beam for fine aim without
// moving the mouse. Keys 1-3 pick an upgrade card; R restarts from game over.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouseX = 640;
    this.mouseY = 120; // start aiming up, away from the island
    this.mouseDown = false;
    this.firing = false; // true while the beam should burn
    this.spaceHeld = false;
    this.spaceDownAt = 0;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.upgradePick = 0; // 1, 2 or 3 when the player picks a draft card
    this.clickedCard = 0; // card index clicked with the mouse
    this.restartQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;
    this.flareQueued = false;
    this.attach(canvas);
  }

  attach(canvas) {
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * 1280;
      this.mouseY = ((e.clientY - r.top) / r.height) * 480;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouseDown = true;
      if (e.button === 2) this.flareQueued = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (e.code === 'Space') {
        this.spaceHeld = true;
        this.spaceDownAt = performance.now();
        e.preventDefault();
      }
      if (e.code === 'KeyF') this.flareQueued = true;
      if (e.code === 'KeyR') this.restartQueued = true;
      if (e.code === 'KeyP' || e.code === 'Escape') this.pauseQueued = true;
      if (e.code === 'KeyM') this.muteQueued = true;
      if (e.code === 'Digit1') this.upgradePick = 1;
      if (e.code === 'Digit2') this.upgradePick = 2;
      if (e.code === 'Digit3') this.upgradePick = 3;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') {
        this.spaceHeld = false;
        // A quick tap (<200 ms) is a flare; holding SPACE fires the beam.
        if (performance.now() - this.spaceDownAt < 200) this.flareQueued = true;
      }
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 1280;
      const y = ((e.clientY - r.top) / r.height) * 480;
      this.clickX = x;
      this.clickY = y;
      this.clicked = true;
    });
  }

  // Beam angle from the island centre to the cursor, nudged by A/D keys.
  aimAngle(dt) {
    let a = Math.atan2(this.mouseY - 240, this.mouseX - 640);
    const spin = 2.6 * dt;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) a -= spin;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) a += spin;
    return a;
  }

  wantsFire() {
    return this.mouseDown || this.spaceHeld;
  }

  endFrame() {
    this.pressed.clear();
    this.upgradePick = 0;
    this.clicked = false;
    this.clickedCard = 0;
    this.restartQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;
    this.flareQueued = false;
  }
}
