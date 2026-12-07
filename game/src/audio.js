// audio.js — every sound in Striker's Cup is synthesized live with WebAudio.
// No audio files are shipped: a crowd murmur, a goal roar, a whistle and the
// thump of a kicked ball are all built from oscillators and filtered noise.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.crowdOn = false;
    this.muted = false;
  }

  // Browsers only let audio start after a user gesture, so the game calls
  // this from its first click or keypress.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      this.startCrowd();
    } catch {
      // No audio on this browser: the game plays on silently.
      this.ctx = null;
    }
  }

  // A looping bed of filtered brown noise: the crowd, heard but never loud.
  startCrowd() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.045;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
    this.crowdOn = true;
  }

  // A short burst of louder, brighter noise: the crowd reacting to a goal.
  cheer() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const duration = 1.6;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    if (this.crowdGain) {
      this.crowdGain.gain.setValueAtTime(0.09, ctx.currentTime);
      this.crowdGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 2.5);
    }
  }

  // The referee's whistle: two blasts of a bright square wave.
  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    for (let b = 0; b < blasts; b++) {
      const start = ctx.currentTime + b * 0.28;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }

  // The thump of boot on ball; harder kicks thump lower and louder.
  kick(power = 0.5) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 40, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25 + power * 0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  }

  // A soft UI tick for menu buttons.
  click() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.crowdGain) this.crowdGain.gain.value = muted ? 0 : 0.045;
  }
}
