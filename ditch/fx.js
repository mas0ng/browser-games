// Small effects for Ditch: one canvas that only runs while something is on it, and synthesised sound. No files to download.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cv, g, run = false, last = 0, slow = 0, cut = 1;
const parts = [];
function start() {
  if (!cv) {
    cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); g = cv.getContext('2d');
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; }; size(); addEventListener('resize', size);
  }
  if (!run) { run = true; last = performance.now(); requestAnimationFrame(frame); }
}
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  if (now - last > 30) { if (++slow > 10) cut = 0.45; } else slow = Math.max(0, slow - 1);
  last = now;
  g.clearRect(0, 0, cv.width, cv.height);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.t += dt;
    if (p.t > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    const k = 1 - p.t / p.life;
    if (p.ring) { g.globalAlpha = k; g.strokeStyle = p.color; g.lineWidth = 9 * k; g.beginPath(); g.arc(p.x, p.y, p.ring * (1 - k * k), 0, 7); g.stroke(); continue; }
    p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt;
    g.globalAlpha = Math.min(1, k * 2); g.fillStyle = p.color;
    const c = Math.cos(p.a), s = Math.sin(p.a);
    g.setTransform(c, s, -s, c, p.x, p.y); g.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  g.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(frame); else { run = false; g.clearRect(0, 0, cv.width, cv.height); }
}
export function burst(x, y, colors, n = 18, speed = 420, gravity = 700) {
  if (calm()) return; start();
  for (let i = 0; i < n * cut && parts.length < 220; i++) { const a = Math.random() * 6.3, v = speed * (0.3 + Math.random() * 0.7); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, g: gravity, t: 0, life: 0.5 + Math.random() * 0.6, size: 3 + Math.random() * 4, a: a, spin: Math.random() * 16 - 8, color: colors[i % colors.length] }); }
}
export function ring(x, y, color, size = 180) { if (calm()) return; start(); parts.push({ ring: size, x, y, color, t: 0, life: 0.5 }); }
export function rain(colors, n = 90) {
  if (calm()) return; start();
  for (let i = 0; i < n * cut; i++) parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: Math.random() * 80 - 40, vy: 160 + Math.random() * 200, g: 180, t: 0, life: 2 + Math.random() * 1.4, size: 4 + Math.random() * 4, a: 0, spin: Math.random() * 12 - 6, color: colors[i % colors.length] });
}

let ac, out;
export const sound = { on: true };
const ctx = () => {
  if (!sound.on) return null;
  try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.55; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); } catch { return null; }
  return ac;
};
function tone(f, at, len, vol = 0.12, type = 'triangle', slide = 1) {
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), v = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(v); v.connect(out); o.start(t); o.stop(t + len + 0.02);
}
let nb;
function hiss(at, len, vol, from, to) {
  const a = ctx(); if (!a) return;
  if (!nb) { nb = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), t = a.currentTime + at;
  s.buffer = nb; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(v); v.connect(out); s.start(t); s.stop(t + len);
}
const STEPS = [262, 294, 330, 392, 440, 523, 587, 659, 784];
export const play = {
  draw(i = 0) { hiss(i * 0.07, 0.09, 0.3, 2600, 900); },
  slap(heat = 0) { hiss(0, 0.07, 0.5, 1800, 420); tone(150, 0, 0.1, 0.25, 'sine', 0.5); tone(STEPS[Math.min(heat, 8)], 0.02, 0.16, 0.07); },
  turn() { tone(660, 0, 0.09, 0.09); tone(880, 0.08, 0.14, 0.09); },
  nap() { tone(330, 0, 0.3, 0.1, 'sine', 0.6); tone(220, 0.18, 0.4, 0.1, 'sine', 0.6); },
  flip() { tone(300, 0, 0.18, 0.08, 'sawtooth', 2.4); tone(700, 0.16, 0.18, 0.06, 'sawtooth', 0.45); },
  owed(n) { for (let i = 0; i < Math.min(5, Math.ceil(n / 2)); i++) tone(130 - i * 8, i * 0.08, 0.2, 0.22, 'square', 0.7); },
  wild() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.05, 0.3, 0.07)); },
  boom() { tone(70, 0, 0.6, 0.5, 'sine', 0.4); hiss(0, 0.4, 0.5, 900, 90); },
  swap() { tone(440, 0, 0.2, 0.09, 'triangle', 1.6); tone(700, 0.12, 0.2, 0.09, 'triangle', 0.6); },
  call() { [784, 988, 1175].forEach((f, i) => tone(f, i * 0.06, 0.2, 0.1, 'square')); },
  caught() { tone(400, 0, 0.18, 0.12, 'square', 0.7); tone(260, 0.16, 0.35, 0.14, 'square', 0.6); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.5, 0.11)); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.15, 0.35, 0.09)); },
  no() { tone(170, 0, 0.12, 0.12, 'square', 0.8); },
  tick() { tone(980, 0, 0.05, 0.05, 'square'); }
};
