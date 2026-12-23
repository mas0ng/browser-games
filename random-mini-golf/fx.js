// Small synthesised sounds, so nothing extra is downloaded.
let ctx = null, master = null, muted = false;
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function unlock() {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}
function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, q = 1, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}
export const sfx = {
  putt(p) { noise(0.05, 0.5 + p * 0.5, 2400, 2); tone(180 + p * 120, 0.08, 'triangle', 0.25); },
  wall(v) { tone(520, 0.06, 'square', 0.05 + v * 0.12, 0.6); noise(0.03, 0.2 * v, 3000, 3); },
  bump(v) { tone(330, 0.22, 'sine', 0.25 + v * 0.2, 2.2); tone(660, 0.12, 'triangle', 0.1, 1.5, 0.02); },
  bar(v) { tone(240, 0.09, 'square', 0.08 + v * 0.1, 0.7); },
  cup() { tone(392, 0.14, 'triangle', 0.3); tone(294, 0.18, 'triangle', 0.25, 1, 0.07); noise(0.08, 0.3, 900, 1, 0.02); },
  splash() { noise(0.45, 0.6, 700, 0.7); tone(140, 0.3, 'sine', 0.15, 0.5); },
  cheer() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, 1, i * 0.08)); },
  land(v) { tone(150, 0.1, 'sine', 0.15 + v * 0.3, 0.6); noise(0.05, 0.25 * v, 900, 1.2); },
  jump(v) { noise(0.18, 0.12 + v * 0.2, 1800, 0.8); tone(300, 0.16, 'sine', 0.06 + v * 0.08, 2); },
  lip(v) { tone(1200, 0.06, 'triangle', 0.12 + v * 0.1, 0.8); tone(700, 0.08, 'square', 0.05, 0.7, 0.03); },
  spring() { tone(220, 0.28, 'sine', 0.35, 3); tone(440, 0.2, 'triangle', 0.12, 2.4, 0.03); },
  warp() { tone(900, 0.22, 'sine', 0.25, 0.3); tone(260, 0.3, 'sine', 0.22, 3.2, 0.1); },
  coin() { tone(988, 0.08, 'square', 0.09); tone(1319, 0.22, 'square', 0.09, 1, 0.07); },
  buy() { [660, 880, 1175].forEach((f, i) => tone(f, 0.14, 'triangle', 0.2, 1, i * 0.06)); },
  click() { tone(880, 0.04, 'sine', 0.08); },
  tick() { tone(660, 0.05, 'sine', 0.06); }
};
