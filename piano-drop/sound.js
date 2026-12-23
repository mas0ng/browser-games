// A small piano made from sums of fading tones, worked out on this device, so there are no sound files to download.
const KINDS = {
  piano: { len: 2.6, parts: [1, 0.62, 0.36, 0.24, 0.13, 0.09, 0.05, 0.03, 0.02], fade: 1.15, stiff: 0.00035, thud: 0.05, vol: 0.62 },
  box: { len: 1.9, parts: [1, 0, 0, 0.42, 0, 0, 0, 0, 0, 0.12], fade: 1.7, stiff: 0.0006, thud: 0.02, vol: 0.5, up: 12 },
  synth: { len: 0.9, parts: [1, 0, 0.34, 0, 0.2, 0, 0.13, 0, 0.09], fade: 3.2, stiff: 0, thud: 0, vol: 0.4 }
};
export const INSTRUMENTS = [['piano', 'Piano'], ['box', 'Music box'], ['synth', 'Synth']];
const made = new Map();
function sample(kind, midi) {
  const key = kind + midi; if (made.has(key)) return made.get(key);
  const K = KINDS[kind], sr = 32000, f0 = 440 * 2 ** ((midi - 69) / 12), len = Math.floor(sr * K.len * (midi > 80 ? 0.6 : 1)), d = new Float32Array(len);
  K.parts.forEach((amp, i) => {
    const n = i + 1, f = f0 * n * Math.sqrt(1 + K.stiff * n * n * (midi / 50)); if (!amp || f > sr * 0.42) return;
    // Each tone is the last two values times a constant, which is far quicker than calling sin for every point.
    const w = 2 * Math.PI * f / sr, decay = Math.exp(-(K.fade * (0.55 + n * 0.42) * (f0 / 260) ** 0.45) / sr), c = 2 * Math.cos(w) * decay, dd = decay * decay; let a = 0, b = Math.sin(w) * amp;
    for (let k = 0; k < len; k++) { d[k] += a; const y = c * b - dd * a; a = b; b = y; }
  });
  let seed = 7; if (K.thud) for (let k = 0; k < sr * 0.03; k++) { seed = (seed * 16807) % 2147483647; d[k] += (seed / 1073741823 - 1) * K.thud * (1 - k / (sr * 0.03)) ** 3; }
  let top = 0; for (let k = 0; k < len; k++) top = Math.max(top, Math.abs(d[k]));
  const rise = Math.floor(sr * 0.002), fall = Math.floor(sr * 0.08); for (let k = 0; k < len; k++) d[k] *= K.vol / top * Math.min(1, k / rise, (len - k) / fall);
  const buf = new AudioBuffer({ length: len, sampleRate: sr }); buf.copyToChannel(d, 0); made.set(key, buf); return buf;
}
const BASES = []; for (let m = 36; m <= 96; m += 4) BASES.push(m);
const baseOf = (n) => Math.min(96, Math.max(36, 36 + Math.round((n - 36) / 4) * 4));

export const sound = {
  ctx: null, kind: 'piano', muted: false, level: 0.8, live: new Set(),
  // Get the notes ready a few at a time, so nothing stutters.
  warm() { const todo = BASES.filter((m) => !made.has(this.kind + m)), kind = this.kind, go = () => { const m = todo.shift(); if (m === undefined || kind !== this.kind) return; sample(kind, m); setTimeout(go, 4); }; go(); },
  unlock() {
    if (!this.ctx) try {
      this.ctx = new AudioContext({ latencyHint: 'interactive' }); const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination);
      this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : this.level; this.out.connect(comp);
      const n = Math.floor(c.sampleRate * 0.9), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) * (1 - i / n) ** 3.2 - y) * 0.35; d[i] = y; } }
      const room = c.createConvolver(), wet = c.createGain(); wet.gain.value = 0.32; room.buffer = ir; this.out.connect(room); room.connect(wet).connect(comp);
    } catch { this.ctx = null; }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  set(on) { this.muted = !on; if (this.out) this.out.gain.setTargetAtTime(on ? this.level : 0, this.ctx.currentTime, 0.02); },
  play(n, vol = 0.8, at = 0, hold = 9) {
    if (!this.ctx || this.muted) return;
    n += KINDS[this.kind].up || 0; while (n > 100) n -= 12;
    const b = baseOf(n), s = this.ctx.createBufferSource(), g = this.ctx.createGain(), t = this.ctx.currentTime + at;
    s.buffer = sample(this.kind, b); s.playbackRate.value = 2 ** ((n - b) / 12); g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + hold, 0.14);
    s.connect(g).connect(this.out); s.start(t); s.stop(t + Math.min(3, hold + 0.8)); const v = { s, g }; this.live.add(v); s.onended = () => { this.live.delete(v); g.disconnect(); };
  },
  hush() { if (this.ctx) for (const v of this.live) { try { v.g.gain.cancelScheduledValues(0); v.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); v.s.stop(this.ctx.currentTime + 0.4); } catch {} } },
  // A tapped tile: its own note now, and the left hand that goes under it in time with the tune.
  tile(t, rate, vol = 1) { this.play(t.n, (t.twin ? 0.5 : 0.85) * vol, 0, Math.max(0.5, t.full / rate + 0.25)); for (const b of t.back) for (const n of b.notes) this.play(n, (b.notes.length > 1 ? 0.26 : 0.36) * vol, b.at / rate, Math.max(0.35, b.len / rate + 0.15)); },
  thud() { for (const n of [37, 38, 43]) this.play(n, 0.5, 0, 0.18); }
};
