// Ball patterns and trails, bought with coins. Everything is drawn here, so there are no pictures to download.
export const SKINS = [
  { n: 'Plain', c: 0 }, { n: 'Dimples', c: 0 }, { n: 'Stripe', c: 60 }, { n: 'Dots', c: 60 }, { n: 'Checks', c: 100 }, { n: 'Star', c: 120 },
  { n: 'Swirl', c: 150 }, { n: 'Melon', c: 200 }, { n: 'Smile', c: 220 }, { n: 'Planet', c: 260 }, { n: 'Lava', c: 320 }, { n: 'Galaxy', c: 450 }, { n: 'Gold', c: 700 }
];
export const TRAILS = [
  { n: 'None', c: 0 }, { n: 'Chalk', c: 50, cols: ['#ffffff'] }, { n: 'Fire', c: 150, cols: ['#fff0a0', '#ffb02e', '#ff5a2e'] }, { n: 'Frost', c: 150, cols: ['#ffffff', '#a8ecff', '#58b8ff'] },
  { n: 'Slime', c: 200, cols: ['#d9ff8a', '#8be32f', '#38b54a'] }, { n: 'Rainbow', c: 400, cols: ['#ff5a5f', '#ffb02e', '#ffe45c', '#4fd97a', '#45b4ff', '#a97bff'] }, { n: 'Stardust', c: 600, cols: ['#ffffff', '#ffe27a', '#ffb6f0', '#a8d8ff'] }
];
const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k), f = (v) => Math.round(v + (t - v) * a); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
// Draws a pattern as a flat map that wraps round the ball. base is the player's colour (white when playing alone).
export function paintBall(id, base = '#ffffff', w = 256, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), plain = base === '#ffffff', ink = plain ? '#ff5a5f' : mix(base, -0.45), pale = plain ? '#3d8bff' : mix(base, 0.6);
  const disc = (x, y, r, f) => { g.fillStyle = f; for (const o of [-w, 0, w]) { g.beginPath(); g.arc(x + o, y, r, 0, 7); g.fill(); } };
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  switch (SKINS[id]?.n) {
    case 'Dimples': for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) disc((x + (y % 2) / 2) * w / 16, (y + 0.7) * h / 7.4, 3.4, plain ? '#cfd9e6' : mix(base, -0.2)); break;
    case 'Stripe': g.fillStyle = ink; g.fillRect(0, h * 0.36, w, h * 0.28); break;
    case 'Dots': for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) disc((x + (y % 2) / 2) * w / 8, (y + 0.5) * h / 4, 9, (x + y) % 2 ? ink : pale); break;
    case 'Checks': g.fillStyle = plain ? '#1b2440' : ink; for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * w / 8, y * h / 4, w / 8, h / 4); break;
    case 'Star': g.fillStyle = plain ? '#3d8bff' : mix(base, -0.3); g.fillRect(0, 0, w, h); for (const x of [w * 0.25, w * 0.75]) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 15 : 36, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); } break;
    case 'Swirl': g.strokeStyle = ink; g.lineWidth = 13; for (let k = -2; k < 7; k++) { g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(k * w / 4 + y * 0.9 + Math.sin(y / 18) * 9, y); g.stroke(); } break;
    case 'Melon': g.fillStyle = plain ? '#3fae49' : base; g.fillRect(0, 0, w, h); g.strokeStyle = plain ? '#1f6e2d' : ink; g.lineWidth = 9; for (let k = 0; k < 9; k++) { g.beginPath(); for (let y = 0; y <= h; y += 6) g.lineTo(k * w / 8 + Math.sin(y / 7 + k) * 5, y); g.stroke(); } break;
    case 'Smile': g.fillStyle = plain ? '#ffd23f' : base; g.fillRect(0, 0, w, h); for (const x of [w * 0.25, w * 0.75]) { disc(x - 14, h * 0.4, 6, '#1b2440'); disc(x + 14, h * 0.4, 6, '#1b2440'); g.strokeStyle = '#1b2440'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(x, h * 0.48, 20, 0.3, Math.PI - 0.3); g.stroke(); } break;
    case 'Planet': { const t = plain ? ['#e8b27a', '#c9854f', '#f2d1a0', '#b26b3e', '#e8b27a', '#d99a62', '#f2d1a0'] : [0.1, -0.2, 0.35, -0.35, 0, -0.15, 0.25].map((k) => mix(base, k)); t.forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.moveTo(0, i * h / 7); for (let x = 0; x <= w; x += 8) g.lineTo(x, i * h / 7 + Math.sin(x / w * 12.566 + i) * 4); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }); disc(w * 0.6, h * 0.62, 12, plain ? '#a8492e' : ink); break; }
    case 'Lava': g.fillStyle = '#2a1416'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { let x = rnd() * w, y = rnd() * h; g.strokeStyle = plain ? ['#ff5a1f', '#ffb02e'][i % 2] : [base, pale][i % 2]; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += (rnd() - 0.5) * 50, y += (rnd() - 0.5) * 40); g.stroke(); } break;
    case 'Galaxy': { const q = g.createLinearGradient(0, 0, w, h); (plain ? ['#1a1147', '#7a2fb8', '#1c3f9e', '#1a1147'] : [mix(base, -0.7), base, mix(base, -0.5), mix(base, -0.7)]).forEach((f, i) => q.addColorStop(i / 3, f)); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) disc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.8, i % 5 ? '#ffffff' : '#ffd9f5'); break; }
    case 'Gold': { const q = g.createLinearGradient(0, 0, 0, h); ['#fff3b8', '#f2bb2d', '#a86f0c', '#ffdf73', '#b97f12'].forEach((f, i) => q.addColorStop(i / 4, f)); g.fillStyle = q; g.fillRect(0, 0, w, h); if (!plain) { g.fillStyle = base; g.fillRect(0, h * 0.42, w, h * 0.16); } break; }
  }
  return c;
}
