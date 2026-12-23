// Random Mini Golf bots: they try shots with the real physics, keep the best, then miss a little like a person would.
import { tileAt, playable } from './course.js';
import { simulate, cleanShot } from './physics.js';

// Roughly how many tiles a ball still has to travel from a point to the cup, through portals and over springs.
const fields = new Map();
export function field(P) {
  if (fields.has(P)) return fields.get(P);
  const key = (c, r) => r * P.w + c, dist = new Map(), q = [[Math.floor(P.cup.x), Math.floor(P.cup.z), 0]];
  const walls = new Set(P.walls.map((w) => `${w.x1},${w.z1},${w.x2},${w.z2}`));
  const ok = (c, r) => { const t = tileAt(P, c + 0.5, r + 0.5); return playable(t) ? t : null; };
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [c, r, d] = q.shift();
    if (dist.has(key(c, r))) continue;
    dist.set(key(c, r), d);
    for (const [dc, dr, e] of [[1, 0, [c + 1, r, c + 1, r + 1]], [-1, 0, [c, r, c, r + 1]], [0, 1, [c, r + 1, c + 1, r + 1]], [0, -1, [c, r, c + 1, r]]]) {
      const n = ok(c + dc, r + dr);
      if (n && !walls.has(e.join())) q.push([c + dc, r + dr, d + (n.k === '~' ? 3 : 1)]);
      // A spring two to four tiles away can throw the ball here.
      for (let i = 1; i <= 4; i++) { const s = ok(c + dc * i, r + dr * i); if (s?.k === 'u') q.push([c + dc * i, r + dr * i, d + 1.5]); }
    }
    for (const p of P.portals) if (Math.floor(p.x) === c && Math.floor(p.z) === r) q.push([Math.floor(p.tx), Math.floor(p.tz), d + 0.5]);
  }
  const h = (x, z) => { const d = dist.get(key(Math.floor(x), Math.floor(z))); return d === undefined ? 60 : d + Math.hypot(x - P.cup.x, z - P.cup.z) * 0.3; };
  fields.set(P, h);
  return h;
}

// A step-by-step plan, so a page can spread the work over several frames. Yields until it returns [angle, power].
export function* planShot(P, x, z, clock, level) {
  const h = field(P), from = h(x, z), aim = Math.atan2(P.cup.z - z, P.cup.x - x), tries = [40, 75, 120][level];
  let best = null, bs = 1e9;
  for (let i = 0; i < tries; i++) {
    let a, p;
    if (best && i > tries * 0.6) { a = best[0] + (Math.random() - 0.5) * 0.12; p = best[1] + (Math.random() - 0.5) * 0.1; }
    else if (i % 3 === 0) { a = aim + (Math.random() - 0.5) * 0.3; p = 0.1 + Math.random() * 0.7; }
    else { a = Math.random() * 6.283; p = 0.15 + Math.random() * 0.85; }
    const shot = cleanShot(a, Math.max(0.05, Math.min(1, p))), s = simulate(P, x, z, shot[0], shot[1], clock() + 20, false);
    const score = s.result === 'holed' ? -3 : s.result === 'rest' ? h(s.end.x, s.end.z) : from + 3;
    if (score < bs) { bs = score; best = shot; }
    if (i % 4 === 3) yield null;
  }
  const near = Math.hypot(P.cup.x - x, P.cup.z - z) < 1.3 ? 0.45 : 1, wobble = [0.08, 0.042, 0.02][level] * near, g = () => Math.random() + Math.random() + Math.random() - 1.5;
  return cleanShot(best[0] + g() * wobble, Math.max(0.04, Math.min(1, best[1] * (1 + g() * wobble * 1.4))));
}
