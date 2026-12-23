// What Paint Blasters looks like: one merged mesh for the map, a few per person, and up to a few hundred paint
// marks drawn in a single call. No textures and no shadow maps.
import { THREE, Shape, lambert, stage, particles, blobs, portrait, clamp, lerp } from '../shared/kit.js';
import { N, C, HALF, EYE, GUNS, height, cellAt } from './engine.js';

export const TEAM = ['#18a8ff', '#ff5a36'];
export const COLS = ['#18a8ff', '#ff5a36', '#37d67a', '#ffc21f', '#b15cff', '#ff5fb0', '#22d3c5', '#f5f7ff'];
const LOOKS = {
  Courtyard: { sky: '#9fdcff', low: '#e9f8ff', a: '#e9e2d0', b: '#dfd6c0', wall: '#f6f1e6', trim: '#3f7d6e', plat: '#cfe3d6', crate: '#d99a52', low1: '#b9c9bd' },
  Rooftops: { sky: '#ffb98a', low: '#ffe9d1', a: '#cdd3e2', b: '#c2c9da', wall: '#eef0fa', trim: '#5b5fc7', plat: '#b7c3ea', crate: '#e0894f', low1: '#a5aed0' },
  Factory: { sky: '#7f93c9', low: '#cfd8f2', a: '#a9b2bf', b: '#9fa8b6', wall: '#e8edf4', trim: '#e2a72e', plat: '#c3ccd8', crate: '#4f9d92', low1: '#e2a72e' }
};
const mat = lambert(), UP = new THREE.Vector3(0, 1, 0);

function mapShape(m, look) {
  const s = new Shape(), at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? 4.6 : null), k = new THREE.Color();
  const tint = (hex, j, amt) => { k.set(hex); const t = new THREE.Color(j < N / 2 ? TEAM[0] : TEAM[1]); return '#' + k.lerp(t, amt).getHexString(); };
  const corner = (i, j, cx, cz) => { const q = j * N + i; return m.h[q] + m.gx[q] * cx * C / 2 + m.gz[q] * cz * C / 2; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = m.rows[j][i], x0 = i * C - HALF, z0 = j * C - HALF, x1 = x0 + C, z1 = z0 + C, q = j * N + i, home = Math.min(j, N - 1 - j) < 3 ? 0.2 : 0.05;
    const h = [corner(i, j, -1, -1), corner(i, j, -1, 1), corner(i, j, 1, 1), corner(i, j, 1, -1)], ramp = m.gx[q] || m.gz[q];
    const top = c === '#' ? tint(look.trim, j, 0.1) : c === '1' ? look.crate : c === '=' ? look.low1 : c === '2' || c === '%' || ramp ? tint((i + j) % 2 && !ramp ? look.plat : look.plat, j, 0.12 + ((i + j) % 2 ? 0.04 : 0)) : tint((i + j) % 2 ? look.a : look.b, j, home);
    // Corners next to something tall are a little darker, which gives depth without real shadows.
    const dark = (cx, cz) => { let d = 1; for (const [a, b] of [[cx, 0], [0, cz], [cx, cz]]) { const e = at(i + a, j + b) ?? m.h[(j + b) * N + i + a]; if (e > m.h[q] + 0.7) d -= 0.1; } return d; };
    s.quad([x0, h[0], z0], [x0, h[1], z1], [x1, h[2], z1], [x1, h[3], z0], top, [dark(-1, -1), dark(-1, 1), dark(1, 1), dark(1, -1)]);
    // Sides, only where they show
    const side = c === '#' ? tint(look.wall, j, 0.07) : c === '1' ? look.crate : c === '=' ? look.low1 : tint(look.plat, j, 0.2);
    const edge = (i2, j2, a, b, pa, pb) => {
      const o = at(i2, j2) !== null; if (o) return; const q2 = j2 * N + i2, opp = [[-a[0], a[1]], [-b[0], b[1]]], dx = i2 - i; const A = dx ? corner(i2, j2, -dx, a[1]) : corner(i2, j2, a[0], -(j2 - j)), B = dx ? corner(i2, j2, -dx, b[1]) : corner(i2, j2, b[0], -(j2 - j)); void opp; void q2;
      const ha = corner(i, j, a[0], a[1]), hb = corner(i, j, b[0], b[1]); if (ha <= A + 0.01 && hb <= B + 0.01) return;
      s.quad([pa[0], Math.min(A, ha), pa[1]], [pb[0], Math.min(B, hb), pb[1]], [pb[0], hb, pb[1]], [pa[0], ha, pa[1]], side, [0.72, 0.72, 1, 1]);
      if (c === '#' && ha > 4) { const g = 0.03, nx = i2 - i, nz = j2 - j, y = 0.5, up = 4.1, col = tint(look.trim, j, 0.25), P = (p, yy) => [p[0] + nx * g, yy, p[1] + nz * g]; if (Math.max(A, B) < y) s.quad(P(pa, Math.max(A, 0)), P(pb, Math.max(B, 0)), P(pb, y), P(pa, y), col, 0.85); s.quad(P(pa, up), P(pb, up), P(pb, 4.6), P(pa, 4.6), col); }
      if (c === '1') { const g = 0.02, nx = i2 - i, nz = j2 - j, P = (p, r, yy) => [p[0] + (r[0] - p[0]) * 0.1 + nx * g, yy, p[1] + (r[1] - p[1]) * 0.1 + nz * g], y0 = Math.max(A, 0) + 0.12, y1 = ha - 0.12; if (y1 - y0 > 0.4) s.quad(P(pa, pb, y0), P(pb, pa, y0), P(pb, pa, y1), P(pa, pb, y1), look.crate, 0.8); }
    };
    edge(i + 1, j, [1, 1], [1, -1], [x1, z1], [x1, z0]); edge(i - 1, j, [-1, -1], [-1, 1], [x0, z0], [x0, z1]); edge(i, j + 1, [-1, 1], [1, 1], [x0, z1], [x1, z1]); edge(i, j - 1, [1, -1], [-1, -1], [x1, z0], [x0, z0]);
  }
  // Outer walls and a skyline beyond them
  const W = HALF, w = look.wall;
  for (const [a, b, col] of [[[-W, -W], [W, -W], TEAM[0]], [[W, W], [-W, W], TEAM[1]], [[W, -W], [W, W], look.trim], [[-W, W], [-W, -W], look.trim]]) {
    s.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 5.2, b[1]], [a[0], 5.2, a[1]], w, [0.7, 0.7, 1, 1]);
    const nx = a[1] === b[1] ? 0 : a[0] > 0 ? -0.05 : 0.05, nz = a[1] === b[1] ? (a[1] < 0 ? 0.05 : -0.05) : 0; s.quad([a[0] + nx, 3.6, a[1] + nz], [b[0] + nx, 3.6, b[1] + nz], [b[0] + nx, 4.4, b[1] + nz], [a[0] + nx, 4.4, a[1] + nz], col);
    s.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0] + nx * 20, 0.02, b[1] + nz * 20], [a[0] + nx * 20, 0.02, a[1] + nz * 20], look.trim);
  }
  let r = 7; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, d = 52 + rand() * 26, hh = 7 + rand() * 18; s.box(Math.cos(a) * d, -2, Math.sin(a) * d, 5 + rand() * 7, hh, 5 + rand() * 7, '#' + k.set(look.sky).lerp(new THREE.Color(look.trim), 0.25 + rand() * 0.2).getHexString(), {}); }
  return s;
}

// A friendly round-headed painter with a visor. Colour comes from the person.
// Hats, in the order they are numbered: none, cap, beanie, headphones, cone, party hat, top hat, spikes, crown.
function hat(s, n, col) {
  const y = 1.74, d = '#242a45';
  if (n === 1) s.box(0, y - 0.04, 0.02, 0.5, 0.15, 0.48, '#ff3f5e', { tx: 0.06, tz: 0.06 }).box(0, y - 0.03, -0.34, 0.42, 0.04, 0.28, '#d92a48', { tz: 0.02 }).box(0, y + 0.11, 0.02, 0.08, 0.03, 0.08, '#fff');
  else if (n === 2) s.box(0, y - 0.12, 0, 0.54, 0.12, 0.54, '#ffffff').box(0, y, 0, 0.5, 0.17, 0.5, '#6d5cff', { tx: 0.1, tz: 0.1 }).tube(0, y + 0.22, 0, 0.08, 0.13, 1, '#ffffff', 8);
  else if (n === 3) s.tube(0.28, 1.5, 0, 0.13, 0.1, 0, d, 12, 0.13, '#ffd23f').tube(-0.28, 1.5, 0, 0.13, 0.1, 0, d, 12, 0.13, '#ffd23f').box(0, y + 0.02, 0, 0.6, 0.06, 0.1, d).box(0.28, 1.56, 0, 0.05, 0.22, 0.08, d).box(-0.28, 1.56, 0, 0.05, 0.22, 0.08, d);
  else if (n === 4) s.box(0, y, 0, 0.5, 0.05, 0.5, '#ff7a1f').tube(0, y + 0.14, 0, 0.18, 0.18, 1, '#ff7a1f', 14, 0.13).tube(0, y + 0.28, 0, 0.13, 0.1, 1, '#ffffff', 14, 0.1).tube(0, y + 0.41, 0, 0.1, 0.16, 1, '#ff7a1f', 14, 0.05);
  else if (n === 5) s.tube(0, y + 0.1, 0, 0.21, 0.2, 1, '#22d3c5', 14, 0.14).tube(0, y + 0.25, 0, 0.14, 0.1, 1, '#ffd23f', 14, 0.1).tube(0, y + 0.38, 0, 0.1, 0.17, 1, '#ff5fb0', 14, 0.02).tube(0, y + 0.48, 0, 0.06, 0.08, 1, '#ffffff', 8);
  else if (n === 6) s.tube(0, y + 0.02, 0, 0.36, 0.04, 1, d, 18).tube(0, y + 0.22, 0, 0.22, 0.38, 1, d, 18, 0.24).tube(0, y + 0.09, 0, 0.228, 0.08, 1, col, 18);
  else if (n === 7) for (let i = 0; i < 5; i++) s.tube(0, y - 0.02 + [0.1, 0.16, 0.18, 0.15, 0.08][i], -0.2 + i * 0.11, 0.075, 0.3, 1, i % 2 ? '#ffd23f' : '#ff3fa0', 6, 0.01);
  else if (n === 8) { s.tube(0, y + 0.05, 0, 0.24, 0.12, 1, '#ffc21f', 10, 0.26); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; s.tube(Math.sin(a) * 0.24, y + 0.18, Math.cos(a) * 0.24, 0.07, 0.17, 1, '#ffd84d', 6, 0.01).tube(Math.sin(a) * 0.245, y + 0.05, Math.cos(a) * 0.245, 0.03, 0.05, 1, i % 2 ? '#ff3f5e' : '#35c6ff', 6); } }
}
const people = new Map();
function personGeo(col, top = 0) {
  const key = col + top; if (people.has(key)) return people.get(key);
  const dark = '#' + new THREE.Color(col).multiplyScalar(0.55).getHexString(), body = new Shape(), leg = new Shape(), head = new Shape(), arms = new Shape();
  body.box(0, 0.62, 0, 0.62, 0.62, 0.42, col, { tx: -0.04, foot: 0.8 }).box(0, 0.66, 0.27, 0.44, 0.5, 0.2, dark).tube(0.12, 0.92, 0.42, 0.1, 0.44, 1, '#f7f9ff', 10).tube(-0.12, 0.92, 0.42, 0.1, 0.44, 1, '#f7f9ff', 10).box(0, 0.6, 0, 0.66, 0.1, 0.46, '#2a2f45').box(0, 0.8, -0.215, 0.3, 0.28, 0.03, '#ffffff').box(0, 0.62, -0.235, 0.12, 0.07, 0.03, '#ffd23f');
  head.box(0, 1.28, 0, 0.5, 0.46, 0.5, col, { tx: 0.07, tz: 0.07 }).box(0, 1.37, -0.235, 0.42, 0.24, 0.06, '#1b2036').box(0.09, 1.51, -0.268, 0.13, 0.05, 0.02, '#ffffff').box(-0.1, 1.42, -0.268, 0.06, 0.04, 0.02, '#8fd8ff').tube(0.25, 1.48, 0, 0.09, 0.06, 0, dark, 10).tube(-0.25, 1.48, 0, 0.09, 0.06, 0, dark, 10); if (top) hat(head, top, col); else head.box(0, 1.74, 0, 0.16, 0.06, 0.4, dark);
  leg.box(0, -0.62, 0, 0.23, 0.62, 0.26, '#39405c', { foot: 0.75 }).box(0, -0.62, -0.05, 0.25, 0.14, 0.36, '#f7f9ff');
  // Arms reach from the shoulders to the blaster.
  arms.tube(0.05, -0.1, -0.1, 0.085, 0.36, 2, col, 8, 0.075).box(0.03, -0.17, -0.34, 0.14, 0.14, 0.14, '#f7f9ff').box(-0.05, -0.17, -0.66, 0.14, 0.13, 0.14, '#f7f9ff');
  const a = [-0.62, -0.02, 0.06], b = [-0.09, -0.11, -0.6], w = 0.075; arms.quad([a[0] - w, a[1] + w, a[2]], [a[0] + w, a[1] + w, a[2]], [b[0] + w, b[1] + w, b[2]], [b[0] - w, b[1] + w, b[2]], col).quad([a[0] - w, a[1] - w, a[2]], [a[0] - w, a[1] + w, a[2]], [b[0] - w, b[1] + w, b[2]], [b[0] - w, b[1] - w, b[2]], col, 0.85).quad([a[0] + w, a[1] + w, a[2]], [a[0] + w, a[1] - w, a[2]], [b[0] + w, b[1] - w, b[2]], [b[0] + w, b[1] + w, b[2]], col, 0.7).quad([a[0] + w, a[1] - w, a[2]], [a[0] - w, a[1] - w, a[2]], [b[0] - w, b[1] - w, b[2]], [b[0] + w, b[1] - w, b[2]], col, 0.6);
  const g = { body: body.geo(), head: head.geo(), leg: leg.geo(), arms: arms.geo() }; people.set(key, g); return g;
}
function person(color, top, w) {
  const q = personGeo(color, top), g = new THREE.Group(), body = new THREE.Mesh(q.body, mat), head = new THREE.Mesh(q.head, mat), l = new THREE.Mesh(q.leg, mat), r = new THREE.Mesh(q.leg, mat), arm = new THREE.Group(), gun = new THREE.Mesh(blaster(w, color), mat);
  l.position.set(0.16, 0.63, 0); r.position.set(-0.16, 0.63, 0); arm.position.set(0.3, 1.08, -0.08); gun.position.set(0, 0, -0.38); gun.scale.setScalar(1.25); arm.add(gun, new THREE.Mesh(q.arms, mat)); g.add(body, head, l, r, arm);
  return { g, body, head, l, r, arm, gun, w, col: color, hat: top, x: 0, z: 0, walk: 0, sp: 0, low: 0 };
}
const TIP = [0.6, 0.52, 1.05, 0.5, 0.42, 0.72, 0.72, 0.86, 0.62, 0.4];   // how far forward each blaster ends
// Blasters point along -z. The same shapes are used in your hands and in other people's.
const gunGeo = new Map();
export function blaster(w, col) {
  const key = w + col; if (gunGeo.has(key)) return gunGeo.get(key);
  const s = new Shape(), body = '#f1f4fb', dark = '#2b3150';
  if (w === 0) s.box(0, -0.05, -0.05, 0.11, 0.13, 0.5, body, { tx: 0.01 }).tube(0, 0.02, -0.42, 0.035, 0.3, 2, dark, 8).tube(0, 0.13, 0.04, 0.06, 0.13, 1, col, 10).box(0, -0.2, 0.12, 0.07, 0.17, 0.1, dark).box(0, 0.08, -0.2, 0.05, 0.03, 0.2, col);
  else if (w === 1) s.box(0, -0.06, 0.02, 0.15, 0.15, 0.42, body).tube(0.045, 0.03, -0.32, 0.045, 0.34, 2, dark, 8).tube(-0.045, 0.03, -0.32, 0.045, 0.34, 2, dark, 8).box(0, -0.07, -0.24, 0.13, 0.08, 0.2, col).box(0, -0.2, 0.15, 0.08, 0.16, 0.1, dark).box(0, 0.09, 0.05, 0.1, 0.08, 0.2, col);
  else if (w === 2) s.box(0, -0.04, 0.02, 0.09, 0.12, 0.6, body).tube(0, 0.02, -0.62, 0.026, 0.72, 2, dark, 8).tube(0, 0.02, -0.98, 0.045, 0.08, 2, col, 8).tube(0, 0.13, 0.0, 0.045, 0.28, 2, dark, 10, 0.045, col).box(0, -0.18, 0.15, 0.07, 0.15, 0.09, dark).box(0, -0.06, 0.34, 0.08, 0.16, 0.12, col);
  else if (w === 4) s.box(0, -0.03, -0.08, 0.09, 0.12, 0.36, body, { tx: 0.01 }).tube(0, 0.03, -0.32, 0.035, 0.16, 2, col, 8).box(0, -0.2, 0.06, 0.08, 0.18, 0.11, dark).box(0, 0.09, -0.06, 0.05, 0.03, 0.26, col).tube(0, 0.13, 0.05, 0.045, 0.1, 1, col, 8);
  else if (w === 5) { s.box(0, -0.06, 0.02, 0.12, 0.15, 0.5, body, { tx: 0.01 }).box(0, -0.2, 0.16, 0.08, 0.16, 0.1, dark).box(0, -0.24, -0.08, 0.07, 0.2, 0.12, col).box(0, 0.09, 0.02, 0.05, 0.06, 0.24, dark).box(0, -0.05, 0.32, 0.09, 0.14, 0.14, col); for (const [x, y] of [[0, 0.07], [0.04, 0], [-0.04, 0]]) s.tube(x, y, -0.44, 0.026, 0.46, 2, dark, 8, 0.026, col); }
  else if (w === 6) { s.tube(0, 0, 0.06, 0.12, 0.34, 2, body, 14, 0.12, col).tube(0, 0, -0.62, 0.095, 0.06, 2, col, 14).tube(0, 0, -0.32, 0.09, 0.05, 2, col, 14).box(0, -0.24, 0.12, 0.08, 0.2, 0.1, dark).tube(-0.17, -0.02, 0.08, 0.11, 0.2, 2, col, 12, 0.11, '#ffffff').box(0, 0.11, 0.06, 0.05, 0.07, 0.24, dark); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; s.tube(Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.38, 0.02, 0.6, 2, dark, 6); } }
  else if (w === 7) s.box(0, -0.05, 0.0, 0.1, 0.13, 0.52, col, { tx: 0.01 }).tube(0, 0.02, -0.5, 0.03, 0.56, 2, dark, 8).tube(0, 0.02, -0.8, 0.042, 0.09, 2, body, 8).tube(0, 0.13, -0.02, 0.04, 0.2, 2, dark, 10, 0.04, '#8fd8ff').box(0, -0.2, 0.15, 0.07, 0.16, 0.1, dark).box(0, -0.22, -0.06, 0.06, 0.17, 0.12, body).box(0, -0.05, 0.32, 0.08, 0.13, 0.14, body);
  else if (w === 8) s.tube(0, 0.02, -0.08, 0.1, 0.84, 2, col, 14, 0.1, dark).tube(0, 0.02, -0.52, 0.13, 0.12, 2, '#ffd23f', 14, 0.15, dark).tube(0, 0.02, 0.38, 0.14, 0.12, 2, '#ffd23f', 14, 0.1, dark).box(0, -0.22, 0.08, 0.08, 0.2, 0.1, dark).box(0, -0.18, -0.2, 0.07, 0.14, 0.09, dark).box(0.13, 0.04, -0.06, 0.05, 0.13, 0.16, body).tube(0, 0.02, -0.18, 0.104, 0.07, 2, body, 14).tube(0, 0.02, 0.14, 0.104, 0.07, 2, body, 14);
  else if (w === 9) s.box(0, -0.04, -0.02, 0.12, 0.14, 0.34, col, { tx: 0.01 }).tube(0, 0.02, -0.27, 0.05, 0.18, 2, body, 10, 0.06, dark).box(0, -0.2, 0.09, 0.07, 0.17, 0.09, dark).box(0, -0.27, -0.09, 0.06, 0.23, 0.08, body).tube(0, 0.15, 0.0, 0.07, 0.24, 2, body, 12, 0.07, col);
  else s.tube(0, 0.0, -0.18, 0.1, 0.56, 2, body, 12, 0.1, dark).tube(0, 0.0, -0.45, 0.12, 0.08, 2, col, 12).box(0, -0.05, 0.12, 0.13, 0.12, 0.2, col).box(0, -0.24, 0.13, 0.08, 0.18, 0.1, dark).tube(0, 0.15, 0.02, 0.06, 0.14, 1, col, 8);
  const g = s.geo(); gunGeo.set(key, g); return g;
}

export function createView(canvas) {
  const S = stage(canvas, { fov: 78, near: 0.04, far: 170 }), { scene, camera } = S; camera.rotation.order = 'YXZ'; scene.add(camera);
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9b3a5', 2.3), sun = new THREE.DirectionalLight('#fff3df', 1.5); sun.position.set(14, 30, 20); scene.add(hemi, sun);
  let map = null, mesh = null, m0 = null; const folk = new Map(), fx = particles(scene, 240), shade = blobs(scene, 9);
  // ---------- paint marks
  const MARKS = 420, sg = new THREE.BufferGeometry(); { const p = []; const pts = 15; for (let i = 0; i < pts; i++) { const r = (q) => { const z = q % pts, n = [1, 0.6, 0.86, 0.55, 0.95, 0.62, 0.78, 1.02, 0.58, 0.9, 0.6, 0.8, 0.56, 1, 0.66][z], a = z / pts * 6.2832; return [Math.cos(a) * n, 0, Math.sin(a) * n]; }; p.push(0, 0, 0, ...r(i + 1), ...r(i)); } for (const [x, z, q] of [[1.15, 0.5, 0.15], [-0.95, 0.9, 0.12], [-0.4, -1.2, 0.17]]) p.push(x, 0, z, x, 0, z + q, x + q, 0, z, x, 0, z, x + q, 0, z, x, 0, z - q, x, 0, z, x, 0, z - q, x - q, 0, z, x, 0, z, x - q, 0, z, x, 0, z + q); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
  const marks = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MARKS); marks.count = 0; marks.frustumCulled = false; scene.add(marks);
  let mk = 0; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), K = new THREE.Color();
  function mark(p, n, col, size) {
    if (!n) return; const lift = 0.012 + (mk % 12) * 0.0012; Q.setFromUnitVectors(UP, V.set(...n)); Q2.setFromAxisAngle(UP, Math.random() * 6.28); Q.multiply(Q2);
    // Shrink marks near the edge of a surface so none hang in the air.
    let s = size; if (n[1] > 0.9 && m0) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) while (s > 0.12 && Math.abs(height(m0, p[0] + a * s, p[2] + b * s) - p[1]) > 0.35) s *= 0.7;
    if (n[1] < 0.5 && m0) { const top = height(m0, p[0] - n[0] * 0.1, p[2] - n[2] * 0.1); s = Math.min(s, Math.max(0.12, top - p[1]), Math.max(0.12, p[1])); }
    M.compose(V2.set(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift), Q, V.set(s, 1, s)); marks.setMatrixAt(mk % MARKS, M); marks.setColorAt(mk % MARKS, K.set(col)); mk++; marks.count = Math.min(MARKS, mk); marks.instanceMatrix.needsUpdate = true; marks.instanceColor.needsUpdate = true;
  }
  // ---------- drops flying from blaster to where they land
  const TR = 60, drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 1), new THREE.MeshBasicMaterial(), TR), shots = []; drops.frustumCulled = false; drops.count = 0; scene.add(drops);
  const Z = new THREE.Vector3(0, 0, 1);
  function tracer(a, b, col, land) { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (shots.length >= TR) { shots.shift().land?.(); } shots.push({ a, b, col, d, t: 0, v: 130, land }); }
  // ---------- things to pick up
  let items = [], padMesh = null;
  function pickup(it) {
    const s = new Shape(); if (it.kind === 0) s.box(0, -0.1, 0, 0.66, 0.2, 0.2, '#ff4d6d').box(0, -0.33, 0, 0.2, 0.66, 0.2, '#ff4d6d'); else s.tube(0, 0, 0, 0.38, 0.16, 2, '#37c7ff', 6, 0.38, '#d9f6ff');
    const g = s.mesh(mat); g.position.set(it.x, it.y + 0.9, it.z); scene.add(g); return g;
  }
  // ---------- blobs from the Lobber
  const lobs = new Map(), lobGeo = new THREE.IcosahedronGeometry(0.2, 1), ringM = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); scene.add(ringM); let ringT = 9;
  // While a replay is showing, live blobs keep moving but are not drawn. The replay has its own ball of paint.
  let filming = false; const glob = new THREE.Group(), globM = new THREE.MeshLambertMaterial({ emissiveIntensity: 0.45 }); for (const [z, s] of [[0, 1], [0.95, 0.66], [1.65, 0.4], [2.15, 0.22]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), globM); m.position.z = z; m.scale.set(s, s, s * 1.25); glob.add(m); } glob.visible = false; scene.add(glob);
  function film(on) { filming = on; shots.length = 0; fx.clear(); for (const l of lobs.values()) l.g.visible = !on; }
  function ball(p, d, col, size) { glob.visible = !!p; if (!p) return; glob.position.set(...p); glob.quaternion.setFromUnitVectors(Z, V.set(-d[0], -d[1], -d[2])); const w = Math.sin(performance.now() * 0.02) * 0.1; glob.scale.set(size * (1 + w), size * (1 - w), size * 1.1); globM.color.set(col); globM.emissive.set(col); }
  function addLob(id, p, v, col, w = 3) { const g = new THREE.Mesh(lobGeo, new THREE.MeshBasicMaterial({ color: col })); g.position.set(...p); g.visible = !filming; scene.add(g); lobs.set(id, { g, v: v.slice(), t: 0, fall: GUNS[w].fall, col }); }
  function dropLob(id) { const l = lobs.get(id); if (l) { scene.remove(l.g); l.g.material.dispose(); lobs.delete(id); } }
  function boom(p, col) {
    ringM.position.set(...p); ringM.material.color.set(col); ringT = 0; fx.burst(p[0], p[1], p[2], S.lite ? 18 : 40, 9, { col: [col, col, '#ffffff'], size: 0.28, life: 0.7, grav: 14, up: 2 });
    if (m0) for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 2.6, x = p[0] + Math.cos(a) * r, z = p[2] + Math.sin(a) * r, k = cellAt(x, z); if (k < 0) continue; const y = height(m0, x, z); if (Math.abs(y - p[1]) < 1.6) mark([x, y, z], [0, 1, 0], col, 0.5 + Math.random() * 0.7); }
  }

  function setMap(m) {
    m0 = m; const L = LOOKS[m.name] || LOOKS.Courtyard; if (map !== m.name) { map = m.name; if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); } mesh = mapShape(m, L).mesh(mat); scene.add(mesh); }
    scene.fog = new THREE.Fog(L.low, 55, 125); document.body.style.background = `linear-gradient(${L.sky},${L.low} 62%)`; hemi.groundColor.set(L.b);
    for (const x of items) scene.remove(x); items = m.items.map(pickup); if (padMesh) scene.remove(padMesh);
    const s = new Shape(); for (const p of m.pads) { s.tube(p.x, 0.05, p.z, 0.9, 0.1, 1, '#ffffff', 14, 0.8, '#ffd23f'); for (let k = 0; k < 2; k++) s.tri([p.x - 0.4, 0.115, p.z + 0.35 - k * 0.42], [p.x + 0.4, 0.115, p.z + 0.35 - k * 0.42], [p.x, 0.115, p.z - 0.05 - k * 0.42], '#1d2340'); } padMesh = s.mesh(mat); scene.add(padMesh);
    mk = 0; marks.count = 0; shots.length = 0; for (const id of [...lobs.keys()]) dropLob(id); fx.clear();
  }
  function setPeople(list) {
    for (const [id, f] of folk) if (!list.some((p) => p.id === id && p.color === f.col && (p.hat || 0) === f.hat)) { scene.remove(f.g); folk.delete(id); }
    for (const p of list) if (!folk.has(p.id)) { const f = person(p.color, p.hat || 0, 0); scene.add(f.g); folk.set(p.id, f); }
  }
  function placePerson(id, s, dt) {
    const f = folk.get(id); if (!f) return; f.g.visible = !s.dead; if (s.dead) return;
    const dx = s.x - f.x, dz = s.z - f.z; f.x = s.x; f.z = s.z; const v = dt > 0 ? Math.min(12, Math.hypot(dx, dz) / dt) : 0; f.sp = lerp(f.sp, v, 0.2); f.walk += f.sp * dt * 1.9; const sw = Math.sin(f.walk) * clamp(f.sp / 7, 0, 1) * 0.75;
    f.g.position.set(s.x, s.y + Math.abs(Math.sin(f.walk)) * 0.04, s.z); f.g.rotation.y = -s.yaw; f.l.rotation.x = sw; f.r.rotation.x = -sw; f.arm.rotation.x = s.pitch; f.head.rotation.x = clamp(s.pitch * 0.5, -0.4, 0.4);
    // Crouching drops everything above the knees.
    f.low = lerp(f.low, s.low ? 1 : 0, dt > 0 ? Math.min(1, dt * 14) : 0); const lo = f.low; f.body.position.y = f.head.position.y = -0.42 * lo; f.arm.position.y = 1.08 - 0.42 * lo; f.l.position.y = f.r.position.y = 0.63 - 0.38 * lo; if (lo > 0.02) { f.l.rotation.x = lerp(sw, 1.25, lo); f.r.rotation.x = lerp(-sw, -0.9, lo); }
    if (f.w !== s.gun) { f.w = s.gun; f.gun.geometry = blaster(s.gun, f.col); }
    const k = m0 ? height(m0, s.x, s.z) : 0; if (s.y - k < 5) shade.put(s.x, k + 0.02, s.z, 0.5);
    if (s.shield && Math.random() < 0.3) fx.add(s.x + (Math.random() - 0.5) * 0.9, s.y + Math.random() * 1.7, s.z + (Math.random() - 0.5) * 0.9, 0, 0.8, 0, { size: 0.07, life: 0.4, col: '#fff' });
  }
  const muzzle = (id) => { const f = folk.get(id); if (!f) return null; f.gun.getWorldPosition(V); V2.set(0, 0, -0.5).applyQuaternion(f.gun.getWorldQuaternion(Q)); return [V.x + V2.x, V.y + V2.y, V.z + V2.z]; };

  // ---------- your own hands
  const rig = new THREE.Group(), hand = new THREE.Group(), glove = new THREE.Mesh(new THREE.BufferGeometry(), mat), held = new THREE.Mesh(blaster(0, TEAM[0]), mat), flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial()); hand.add(held, glove, flash); hand.scale.setScalar(0.62); rig.add(hand); camera.add(rig);
  const sleeves = (col) => new Shape().box(0.0, -0.2, 0.14, 0.12, 0.13, 0.13, '#f7f9ff').tube(0.05, -0.17, 0.42, 0.09, 0.46, 2, col, 8, 0.07).box(-0.02, -0.15, -0.2, 0.13, 0.1, 0.13, '#f7f9ff').geo(); glove.geometry = sleeves(TEAM[0]); hand.visible = false; flash.visible = false;
  const H = { w: 0, col: TEAM[0], kick: 0, run: 0, bob: 0, sway: 0, swayY: 0, down: 0, flash: 0 };
  function hold(w, col) { if (H.w !== w || H.col !== col) { if (H.w !== w) H.down = 1; if (H.col !== col) { glove.geometry.dispose(); glove.geometry = sleeves(col); } H.w = w; H.col = col; held.geometry = blaster(w, col); flash.material.color.set(col); } }
  function recoil(n) { H.kick = Math.min(1, H.kick + n); H.flash = 0.05; }
  function hands(dt, o) {
    hand.visible = o.show; if (!o.show) return; H.kick *= Math.exp(-dt * 13); H.down = Math.max(0, H.down - dt * 5); H.bob += o.speed * dt * 1.35; H.sway = lerp(H.sway, clamp(-o.turn * 1.6, -0.09, 0.09), 1 - Math.exp(-dt * 12)); const b = o.ground ? clamp(o.speed / 7, 0, 1) : 0, z = o.zoom;
    // Zooming in makes everything bigger, so the blaster is shrunk by the same amount and kept low and to the side.
    const base = Math.tan(o.base * Math.PI / 360), r = Math.tan(camera.fov * Math.PI / 360) / base; rig.scale.set(r, r, 1); hand.scale.setScalar([0.56, 0.54, 0.54, 0.5, 0.58, 0.54, 0.46, 0.54, 0.42, 0.56][H.w]); H.run = lerp(H.run, o.run ? 1 : 0, 1 - Math.exp(-dt * 11));
    hand.position.set(0.2 + z * 0.015 + Math.cos(H.bob) * (0.01 + H.run * 0.02) * b + H.sway * 0.3, -0.175 - z * 0.035 + Math.abs(Math.sin(H.bob)) * -0.014 * b - H.down * 0.2 - o.reload * 0.16 - H.run * 0.03 + (o.ground ? 0 : 0.012), -0.42 + H.kick * 0.07);
    hand.rotation.set(H.kick * 0.16 - H.down * 0.5 - o.reload * 0.7 - H.run * 0.25, H.sway + 0.03 + H.run * 0.7, o.reload * 0.35 + H.run * 0.15); H.flash -= dt; flash.visible = H.flash > 0; flash.position.set(0, 0.03, -TIP[H.w]); flash.scale.setScalar(0.8 + Math.random() * 0.8);
  }
  const tip = () => { V.set(0, 0.02, -TIP[H.w]); hand.updateWorldMatrix(true, false); hand.localToWorld(V); return [V.x, V.y, V.z]; };

  // Small pictures for the shop, the bar at the bottom and the party screen.
  const shots2 = new Map(), once = (k, f) => { if (!shots2.has(k)) shots2.set(k, f()); return shots2.get(k); };
  const gunPic = (w, col = TEAM[0]) => once('g' + w + col, () => { const g = new THREE.Group(), m = new THREE.Mesh(blaster(w, col), mat), L = [1, 0.86, 1.35, 0.8, 0.6, 1.1, 1.05, 1.15, 1, 0.66][w]; m.position.z = TIP[w] - L / 2; g.add(m); return portrait(S, g, { w: 260, h: 150, from: [3, 0.7, -0.9], at: [0, -0.03, 0], fov: Math.max(9.5, L * 11.2) }); });
  const personPic = (col, top, w) => once('p' + col + top + w, () => portrait(S, person(col, top, w).g, { w: 260, h: 300, from: [1.9, 1.75, -3.9], at: [0.03, 1.08, 0], fov: 28.5 })), hatPic = (col, top) => once('h' + col + top, () => portrait(S, person(col, top, 0).g, { w: 240, h: 170, from: [1.7, 1.95, -3.6], at: [0, 1.66, 0], fov: 15 }));

  let t = 0;
  function frame(dt, ms, off) {
    t += dt; items.forEach((g, i) => { g.visible = !(off && off[i] > 0); g.rotation.y = t * 1.8 + i; g.position.y = m0.items[i].y + 0.9 + Math.sin(t * 2.4 + i) * 0.1; });
    let n = 0; for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt * s.v; if (s.t >= s.d) { s.land?.(); shots.splice(i, 1); } }
    for (const s of shots) { const k = s.t / (s.d || 1), len = Math.min(1.5, s.d * 0.4); V.set(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]).normalize(); Q.setFromUnitVectors(Z, V); M.compose(V2.set(lerp(s.a[0], s.b[0], k), lerp(s.a[1], s.b[1], k), lerp(s.a[2], s.b[2], k)), Q, V.set(1, 1, len)); drops.setMatrixAt(n, M); drops.setColorAt(n++, K.set(s.col)); }
    drops.count = n; if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
    for (const [id, l] of lobs) { l.t += dt; l.v[1] -= l.fall * dt; if (l.fall < 5 && dt && !filming) { const p = l.g.position; for (let k = 0; k < 2; k++) fx.add(p.x, p.y, p.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, { size: 0.13, life: 0.35, col: k ? l.col : '#ffe28a' }); } l.g.position.x += l.v[0] * dt; l.g.position.y += l.v[1] * dt; l.g.position.z += l.v[2] * dt; if (m0 && height(m0, l.g.position.x, l.g.position.z) > l.g.position.y) l.g.visible = false; if (l.t > 4.5) dropLob(id); }
    if (ringT < 1) { ringT += dt * 4; ringM.scale.setScalar(0.5 + ringT * 3.2); ringM.material.opacity = Math.max(0, 0.4 * (1 - ringT)); ringM.visible = ringT < 1; }
    fx.step(dt); shade.end(); S.render(ms); shade.start();
  }
  S.onLite = (v) => { fx.max = v ? 110 : 240; }; S.onLite(S.lite); shade.start();
  return { S, camera, fx, setMap, setPeople, placePerson, mark, tracer, addLob, dropLob, boom, film, ball, hold, recoil, hands, tip, muzzle, frame, folk, gunPic, personPic, hatPic };
}
