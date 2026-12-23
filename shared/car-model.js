// The car shapes. Parts are smooth lofts and turned rings, joined into one mesh with a colour per corner.
import { THREE } from './kit.js';

export const BODIES = ['Comet', 'Brick', 'Dart', 'Buggy'];
// Wheels for each body: front x, back x, sideways, front and back size.
const WHEELS = [[0.76, -0.76, 0.74, 0.31, 0.35], [0.82, -0.78, 0.76, 0.33, 0.33], [0.84, -0.8, 0.78, 0.29, 0.33], [0.84, -0.8, 0.8, 0.36, 0.42]];
const pow = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);

export class Build {
  constructor() { this.parts = []; }
  part(mat, p, f, smooth = true) { this.parts.push({ mat, p, f, smooth }); return this; }
  // A skin over rings along the car. Each ring: x, half width, bottom, top.
  loft(mat, st, { n = 4, taper = 0.12, pts = 16, y = 0, z = 0, scale = 1 } = {}) {
    const p = [], f = [];
    for (const [x, w, a, b] of st) for (let i = 0; i < pts; i++) { const t = (i + 0.5) / pts * 6.28318, s = pow(Math.sin(t), n), c = pow(Math.cos(t), n); p.push([x, y + (a + b) / 2 + s * (b - a) / 2, z + c * w * scale * (1 - taper * (s + 1) / 2)]); }
    for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < pts; i++) { const a = k * pts + i, b = k * pts + (i + 1) % pts; f.push([a, b + pts, b], [a, a + pts, b + pts]); }
    this.part(mat, p, f);
    for (const e of [0, st.length - 1]) { const q = p.slice(e * pts, (e + 1) * pts), m = [q[0][0], (st[e][2] + st[e][3]) / 2 + y, z], g = []; for (let i = 0; i < pts; i++) g.push(e ? [pts, (i + 1) % pts, i] : [pts, i, (i + 1) % pts]); this.part(mat, [...q, m], g, false); }
    return this;
  }
  // A profile of [radius, sideways] pairs turned round an axle.
  turn(mat, x, y, z, prof, { from = 0, to = 6.28318, seg = 20 } = {}) {
    const p = [], f = [], m = prof.length;
    for (let i = 0; i <= seg; i++) { const a = from + (to - from) * i / seg; for (const [r, o] of prof) p.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z + o]); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; f.push([a, a + m, a + m + 1], [a, a + m + 1, a + 1]); }
    return this.part(mat, p, f, false);
  }
  box(mat, x, y, z, w, h, d, { sx = 0, tx = 0, tz = 0 } = {}) {
    const a = w / 2, b = d / 2, p = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a + tx + sx, h, -b + tz], [a - tx + sx, h, -b + tz], [a - tx + sx, h, b - tz], [-a + tx + sx, h, b - tz]].map((q) => [q[0] + x, q[1] + y, q[2] + z]);
    return this.part(mat, p, [[4, 7, 6], [4, 6, 5], [0, 1, 2], [0, 2, 3], [3, 2, 6], [3, 6, 7], [1, 0, 4], [1, 4, 5], [2, 1, 5], [2, 5, 6], [0, 3, 7], [0, 7, 4]], false);
  }
  geo(cols, dy = 0) {
    const P = [], N = [], C = [], k = new THREE.Color();
    for (const { mat, p, f, smooth } of this.parts) {
      k.set(cols[mat] || '#888'); const vn = p.map(() => [0, 0, 0]), fn = f.map(([a, b, c]) => { const u = p[b].map((v, i) => v - p[a][i]), w = p[c].map((v, i) => v - p[a][i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; });
      f.forEach((t, i) => t.forEach((v) => { for (let j = 0; j < 3; j++) vn[v][j] += fn[i][j]; }));
      f.forEach((t, i) => t.forEach((v) => { const n = smooth ? vn[v] : fn[i], l = Math.hypot(...n) || 1; P.push(p[v][0], p[v][1] + dy, p[v][2]); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(k.r, k.g, k.b); }));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
  }
}

export function carBuild(body, fine = 1) {
  const b = new Build(), pts = 16 * fine, [fx, rx, wz, fr, rr] = WHEELS[body], both = (f) => { f(1); f(-1); };
  const arch = (x, r, z, w = 0.17) => both((s) => b.turn(body === 3 ? 'trim' : 'paint', x, r, s * z, [[r + 0.045, -w], [r + 0.1, -w * 0.8], [r + 0.1, w * 0.8], [r + 0.045, w], [r + 0.03, w], [r + 0.03, -w], [r + 0.045, -w]], { from: 0.25, to: 2.9, seg: 12 * fine }));
  const lights = (x, y, z, w = 0.26, h = 0.1) => both((s) => b.box('light', x, y, s * z, 0.06, h, w, { sx: -0.02 }));
  const tails = (x, y, z, w = 0.3) => both((s) => b.box('tail', x, y, s * z, 0.05, 0.08, w));
  const pipes = (x, y, z) => both((s) => b.loft('metal', [[x - 0.12, 0.075, y - 0.075, y + 0.075], [x + 0.2, 0.065, y - 0.065, y + 0.065]], { n: 2, taper: 0, pts: 10, z: s * z }));
  if (body === 0) {        // a hot hatch
    b.loft('paint', [[-1.2, 0.58, 0.3, 0.6], [-1.12, 0.7, 0.2, 0.68], [-0.7, 0.72, 0.16, 0.7], [0, 0.7, 0.14, 0.66], [0.55, 0.72, 0.15, 0.62], [0.95, 0.7, 0.17, 0.53], [1.14, 0.62, 0.19, 0.46], [1.22, 0.52, 0.24, 0.4]], { pts });
    b.loft('glass', [[-1.04, 0.5, 0.55, 0.68], [-0.82, 0.58, 0.55, 0.92], [-0.35, 0.6, 0.55, 1.0], [0.05, 0.57, 0.55, 0.94], [0.34, 0.54, 0.55, 0.78], [0.58, 0.48, 0.55, 0.62]], { pts, taper: 0.24, n: 4 });
    b.loft('paint', [[-0.88, 0.4, 0.9, 0.95], [-0.7, 0.47, 0.93, 1.0], [-0.35, 0.49, 0.96, 1.035], [-0.02, 0.45, 0.92, 0.985], [0.06, 0.4, 0.9, 0.95]], { pts, taper: 0.1 });
    b.box('trim', -1.08, 0.94, 0, 0.3, 0.045, 1.3, { sx: -0.05 }); both((s) => b.box('dark', -1.05, 0.66, s * 0.42, 0.1, 0.29, 0.05, { sx: -0.04 }));
    b.box('trim', 0.84, 0.545, 0, 0.5, 0.05, 0.2, { tx: 0.04, sx: -0.03 }); b.box('dark', 1.16, 0.2, 0, 0.12, 0.13, 0.8, { tx: 0.02 }); both((s) => b.box('trim', 0, 0.15, s * 0.7, 0.86, 0.06, 0.06));
    lights(1.13, 0.37, 0.46); tails(-1.17, 0.52, 0.44); pipes(-1.18, 0.29, 0.24);
  } else if (body === 1) { // a chunky van
    b.loft('paint', [[-1.2, 0.66, 0.24, 0.78], [-1.12, 0.74, 0.18, 0.86], [0.1, 0.75, 0.16, 0.84], [0.62, 0.74, 0.16, 0.72], [1.04, 0.72, 0.18, 0.64], [1.2, 0.64, 0.22, 0.54]], { pts, n: 6, taper: 0.06 });
    b.loft('glass', [[-1.14, 0.62, 0.7, 1.12], [-0.6, 0.66, 0.7, 1.16], [0.1, 0.65, 0.7, 1.15], [0.36, 0.62, 0.7, 1.0], [0.6, 0.58, 0.68, 0.74]], { pts, n: 6, taper: 0.12 });
    b.loft('paint', [[-1.16, 0.58, 1.1, 1.18], [-0.5, 0.6, 1.13, 1.22], [0.12, 0.56, 1.1, 1.19]], { pts, n: 6, taper: 0.05 });
    both((s) => { b.box('trim', -0.5, 1.21, s * 0.42, 1.1, 0.05, 0.06); b.box('paint', -0.42, 0.8, s * 0.61, 0.1, 0.34, 0.06, { tz: 0.01 }); }); b.box('light', 0.02, 1.2, 0, 0.1, 0.08, 0.8);
    b.box('trim', 1.2, 0.2, 0, 0.12, 0.17, 1.24, { tx: 0.02 }); b.box('dark', 1.17, 0.4, 0, 0.08, 0.1, 0.6); lights(1.16, 0.45, 0.5, 0.2, 0.12); tails(-1.19, 0.6, 0.52, 0.18); pipes(-1.2, 0.28, 0.5);
  } else if (body === 2) { // a low wedge
    b.loft('paint', [[-1.24, 0.66, 0.24, 0.56], [-1.1, 0.76, 0.16, 0.62], [-0.5, 0.76, 0.13, 0.6], [0.1, 0.72, 0.12, 0.53], [0.7, 0.74, 0.12, 0.45], [1.1, 0.7, 0.13, 0.35], [1.32, 0.58, 0.15, 0.25]], { pts, taper: 0.16 });
    b.loft('glass', [[-0.95, 0.4, 0.5, 0.6], [-0.6, 0.5, 0.5, 0.79], [-0.2, 0.52, 0.48, 0.83], [0.2, 0.48, 0.44, 0.72], [0.62, 0.4, 0.4, 0.48]], { pts, taper: 0.3 });
    b.loft('paint', [[-0.72, 0.32, 0.76, 0.8], [-0.4, 0.38, 0.8, 0.85], [-0.08, 0.36, 0.79, 0.835]], { pts, taper: 0.1 });
    b.box('trim', -1.16, 0.8, 0, 0.32, 0.04, 1.5, { sx: -0.06 }); both((s) => { b.box('trim', -1.16, 0.56, s * 0.73, 0.34, 0.28, 0.04, { sx: -0.08, tx: 0.03 }); b.box('trim', 0.85, 0.375, s * 0.3, 0.7, 0.03, 0.09, { sx: -0.02 }); b.box('dark', -0.45, 0.3, s * 0.7, 0.42, 0.18, 0.08, { sx: -0.08 }); });
    b.box('dark', 1.24, 0.11, 0, 0.26, 0.05, 1.2); lights(1.16, 0.26, 0.46, 0.3, 0.055); b.box('tail', -1.24, 0.46, 0, 0.04, 0.06, 1.1); pipes(-1.22, 0.33, 0.13);
  } else {                 // an open buggy
    b.loft('paint', [[-1.05, 0.4, 0.32, 0.62], [-0.6, 0.5, 0.24, 0.62], [0.1, 0.5, 0.2, 0.56], [0.7, 0.42, 0.22, 0.6], [1.1, 0.3, 0.28, 0.52], [1.24, 0.2, 0.34, 0.46]], { pts });
    b.loft('dark', [[-0.7, 0.36, 0.55, 0.68], [-0.5, 0.38, 0.55, 0.66], [0.15, 0.36, 0.5, 0.6]], { pts }); both((s) => { for (const x of [-0.42]) b.box('trim', x, 0.6, s * 0.18, 0.12, 0.34, 0.24, { sx: -0.08 }); });
    const bar = (a, c, r = 0.035) => { const d = c.map((v, i) => v - a[i]), l = Math.hypot(...d), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...d).divideScalar(l)), t = new Build().loft('metal', [[0, r, -r, r], [l, r, -r, r]], { n: 2, taper: 0, pts: 8 }); for (const o of t.parts) { o.p = o.p.map((v) => { const w = new THREE.Vector3(...v).applyQuaternion(q); return [w.x + a[0], w.y + a[1], w.z + a[2]]; }); b.parts.push(o); } };
    both((s) => { bar([-0.75, 0.55, s * 0.44], [-0.55, 1.1, s * 0.36]); bar([-0.55, 1.1, s * 0.36], [0.1, 1.07, s * 0.34]); bar([0.1, 1.07, s * 0.34], [0.5, 0.55, s * 0.4]); bar([-1.0, 0.6, s * 0.3], [-0.55, 1.1, s * 0.36]); bar([fx, fr, s * 0.3], [fx, fr + 0.02, s * wz], 0.05); bar([rx, rr, s * 0.3], [rx, rr + 0.02, s * wz], 0.05); });
    bar([-0.55, 1.1, -0.36], [-0.55, 1.1, 0.36]); bar([0.1, 1.07, -0.34], [0.1, 1.07, 0.34]); b.box('light', 0.1, 1.1, 0, 0.09, 0.1, 0.56); b.box('metal', -0.98, 0.6, 0, 0.34, 0.24, 0.44, { tx: 0.04, tz: 0.04 }); lights(1.12, 0.42, 0.2, 0.14, 0.12); tails(-1.08, 0.46, 0.28, 0.16); pipes(-1.12, 0.62, 0.12);
  }
  arch(fx, fr, wz); arch(rx, rr, wz);
  b.box('dark', 0, 0.12, 0, 1.7, 0.16, 1.0);
  return b;
}
export function wheelBuild(fine = 1) {
  const b = new Build(), seg = 18 * fine;   // size 1 across the radius, scaled to fit each car
  b.turn('tyre', 0, 0, 0, [[0.6, -0.4], [0.88, -0.42], [1, -0.28], [1, 0.28], [0.88, 0.42], [0.6, 0.4]], { seg });
  for (const s of [-1, 1]) { b.turn('dark', 0, 0, 0, s > 0 ? [[0.62, 0.3], [0.001, 0.3]] : [[0.001, -0.3], [0.62, -0.3]], { seg }); b.turn('metal', 0, 0, 0, s > 0 ? [[0.68, 0.38], [0.56, 0.36]] : [[0.56, -0.36], [0.68, -0.38]], { seg }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28318, t = new Build().box('metal', 0.32, -0.08, 0, 0.6, 0.16, 0.7, { tx: 0.02 }), c = Math.cos(a), s = Math.sin(a); for (const o of t.parts) { o.p = o.p.map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]); b.parts.push(o); } }
  return b;
}
export const wheelsOf = (body) => { const [fx, rx, z, fr, rr] = WHEELS[body]; return [[fx, z, fr, true], [fx, -z, fr, true], [rx, z, rr, false], [rx, -z, rr, false]]; };
