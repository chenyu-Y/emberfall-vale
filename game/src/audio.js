'use strict';
/* Emberfall Vale — synthesized WebAudio ambience. No audio files. */
window.EF = window.EF || {};
(function (EF) {
  let ctx = null, master = null, muted = false, padTimer = 0;
  EF.audio = {
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    tone(freq, dur, type, vol, slideTo) {
      if (!ctx || muted) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g); g.connect(master);
      o.start(); o.stop(ctx.currentTime + dur + 0.02);
    },
    noise(dur, vol, freq) {
      if (!ctx || muted) return;
      const n = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 500;
      const g = ctx.createGain(); g.gain.value = vol || 0.08;
      src.connect(f); f.connect(g); g.connect(master); src.start();
    },
    chime() { [880, 1174.7, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.7, 'sine', 0.1), i * 90)); },
    blip() { this.tone(620, 0.09, 'triangle', 0.07, 840); },
    step() { this.noise(0.07, 0.035, 420); },
    rumble() { this.noise(0.22, 0.05, 160); },
    splash() { this.noise(0.3, 0.06, 900); },
    fanfare() { [523.3, 659.3, 784, 1046.5].forEach((f, i) => setTimeout(() => this.tone(f, 0.9, 'triangle', 0.12), i * 160)); },
    // Slow ambient pad + occasional bird chirp, driven from the game loop.
    ambient(dt, daytime) {
      if (!ctx || muted) return;
      padTimer -= dt;
      if (padTimer <= 0) {
        padTimer = 6 + Math.random() * 4;
        const base = [196, 220, 261.6][Math.floor(Math.random() * 3)];
        this.tone(base, 5.5, 'sine', 0.028);
        this.tone(base * 1.5, 5.5, 'sine', 0.018);
        if (daytime && Math.random() < 0.6)
          setTimeout(() => this.tone(2100 + Math.random() * 700, 0.14, 'sine', 0.03, 2600), 800);
      }
    },
  };
})(window.EF);
