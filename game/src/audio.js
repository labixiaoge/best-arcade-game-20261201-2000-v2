// audio.js — every sound is synthesised with WebAudio, no audio files.
// A foghorn opens each wave, the beam hums while it burns, kills pop higher
// as the combo climbs, and a breach sounds like a bell cracking. Audio is
// created lazily on the first user gesture so the page never needs a click
// to load; screenshot mode never initialises it at all.

export class AudioBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.hum = null;
    this.humGain = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.humGain) this.humGain.gain.value = 0;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  waveHorn() {
    this.tone(98, 0.9, 'sawtooth', 0.12, 65);
    this.tone(147, 0.9, 'sawtooth', 0.07, 98);
  }

  killPop(combo) {
    // Pitch climbs with the combo: a x8 kill sings a fifth higher than a x1.
    const base = 420 + combo * 55;
    this.tone(base, 0.12, 'square', 0.09, base * 1.6);
  }

  bossHit() {
    this.tone(180, 0.08, 'square', 0.08, 120);
  }

  breachBell() {
    this.tone(220, 0.7, 'sine', 0.2, 110);
    this.tone(331, 0.5, 'sine', 0.1, 165);
  }

  flareBoom() {
    this.noise(0.5, 0.25, 900);
    this.tone(70, 0.5, 'sine', 0.22, 40);
  }

  overheatHiss() {
    this.noise(0.6, 0.18, 2400);
  }

  pickupChime() {
    this.tone(660, 0.12, 'sine', 0.12);
    this.tone(990, 0.18, 'sine', 0.12);
  }

  bossRoar() {
    this.tone(55, 1.2, 'sawtooth', 0.2, 38);
    this.noise(0.8, 0.12, 500);
  }

  upgradePick() {
    this.tone(523, 0.1, 'triangle', 0.12);
    this.tone(784, 0.16, 'triangle', 0.12);
  }

  setHum(on) {
    if (!this.ctx || this.muted) {
      if (this.humGain) this.humGain.gain.value = 0;
      return;
    }
    if (!this.hum) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.hum = osc;
      this.humGain = gain;
    }
    this.humGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx.currentTime, 0.05);
  }
}
