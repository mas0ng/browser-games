// The four tracks. Each is a closed loop through points [x, z, height, half width]; the rest is worked out from that.
// at is how far round (0 to 1): boosts, boxes and coins are laid across the road there, ramps throw karts in the air.
export const GAP = 2, SIZE = 1.22;               // distance between one road sample and the next
export const TRACKS = [
  { id: 'palm', name: 'Palm Bay', note: 'Wide and sunny. A good first track.', skin: 'beach', edge: 5, grip: 1,
    pts: [[-70, 92, 0, 9], [-10, 94, 0, 9], [55, 90, 0, 9], [104, 72, 1, 8.5], [122, 34, 3, 8.5], [100, 0, 5, 8.5], [58, -8, 5, 8.5], [34, -34, 3, 8.5], [52, -66, 1, 8.5], [40, -98, 0, 8.5], [-4, -106, 0, 8.5], [-44, -88, 0, 8.5], [-52, -50, 2, 8.5], [-28, -18, 4, 8.5], [-38, 18, 3, 8.5], [-76, 24, 1, 8.5], [-108, 44, 0, 8.5], [-104, 78, 0, 9]],
    boosts: [[0.12, 0], [0.47, -3], [0.76, 3]], boxes: [0.17, 0.4, 0.62, 0.88], coins: [[0.06, 0], [0.24, 1], [0.33, -1], [0.53, 0], [0.69, 1], [0.82, -1]], ramps: [[0.57, 1.9]] },
  { id: 'canyon', name: 'Canyon Run', note: 'Big jumps and a bridge over your own road.', skin: 'desert', edge: 4, grip: 1,
    pts: [[-20, 86, 0, 8.5], [36, 88, 0, 8.5], [86, 78, 0, 8], [108, 44, 0, 8], [84, 14, 1, 8], [40, 2, 4, 8], [0, -2, 9, 7.5], [-40, -6, 9, 7.5], [-84, -18, 5, 8], [-108, -52, 1, 8], [-86, -88, 0, 8], [-46, -92, 0, 8], [-24, -64, 0, 8], [-22, -30, 0, 7.5], [-20, 0, 0, 7.5], [-22, 30, 0, 8], [-46, 46, 0, 8], [-84, 36, 1, 8], [-114, 52, 2, 8], [-102, 82, 1, 8.5], [-66, 88, 0, 8.5]],
    boosts: [[0.09, 0], [0.33, 0], [0.56, 0], [0.92, -3]], boxes: [0.14, 0.37, 0.6, 0.84], coins: [[0.05, 1], [0.2, -1], [0.29, 0], [0.45, 1], [0.66, 0], [0.8, -1]], ramps: [[0.115, 2.4], [0.945, 2.4]] },
  { id: 'frost', name: 'Frost Peak', note: 'Climb the mountain, then hold on. Slippery.', skin: 'snow', edge: 4, grip: 0.62,
    pts: [[-40, 100, 0, 8.5], [20, 102, 0, 8.5], [76, 94, 2, 8.5], [112, 62, 6, 8.5], [96, 26, 10, 8.5], [54, 30, 14, 8.5], [14, 44, 17, 8.5], [-22, 24, 19, 8.5], [-8, -14, 20, 8.5], [36, -22, 18, 8.5], [80, -26, 14, 8.5], [108, -58, 10, 8.5], [84, -94, 6, 8.5], [36, -90, 4, 8.5], [-2, -66, 4, 8.5], [-44, -76, 4, 8.5], [-84, -96, 3, 8.5], [-116, -68, 2, 8.5], [-100, -28, 1, 8.5], [-70, 4, 0, 8.5], [-84, 42, 0, 8.5], [-106, 72, 0, 8.5], [-84, 98, 0, 8.5]],
    boosts: [[0.13, 0], [0.5, 2], [0.87, 0]], boxes: [0.1, 0.32, 0.55, 0.78], coins: [[0.06, 0], [0.22, 1], [0.41, -1], [0.61, 1], [0.7, 0], [0.92, -1]], ramps: [[0.525, 2]] },
  { id: 'neon', name: 'Neon City', note: 'Tight corners between the towers at night.', skin: 'city', edge: 2.5, grip: 1,
    pts: [[-30, 90, 0, 8], [30, 90, 0, 8], [78, 88, 0, 8], [100, 66, 0, 8], [84, 42, 0, 8], [44, 40, 1, 8], [22, 20, 3, 8], [42, -4, 4, 8], [86, -6, 4, 8], [110, -30, 3, 8], [98, -62, 1, 8], [62, -70, 0, 8], [36, -50, 0, 8], [6, -40, 0, 8], [-14, -64, 0, 8], [-38, -90, 0, 8], [-76, -88, 1, 8], [-92, -60, 3, 8], [-72, -34, 5, 8], [-34, -22, 6, 8], [-18, 8, 5, 8], [-40, 34, 3, 8], [-80, 30, 1, 8], [-106, 50, 0, 8], [-96, 82, 0, 8], [-66, 90, 0, 8]],
    boosts: [[0.08, 0], [0.36, 0], [0.66, 3], [0.97, 0]], boxes: [0.12, 0.34, 0.58, 0.82], coins: [[0.04, -1], [0.19, 1], [0.3, 0], [0.46, 0], [0.7, -1], [0.88, 1]], ramps: [[0.68, 1.8]] }
];
const cache = new Map();
export function build(i) {
  if (cache.has(i)) return cache.get(i);
  const D = TRACKS[i], P = D.pts.map((p) => [p[0] * SIZE, p[1] * SIZE, p[2] * 1.1, p[3]]), n = P.length, fine = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let k = 0; k < n; k++) for (let s = 0; s < 40; s++) { const q = [-1, 0, 1, 2].map((o) => P[(k + o + n) % n]), t = s / 40; fine.push([0, 1, 2, 3].map((j) => cr(q[0][j], q[1][j], q[2][j], q[3][j], t))); }
  // Round off the corners a little, so none is tighter than a kart can drift.
  for (let pass = 0; pass < 60; pass++) { const c = fine.map((q) => [q[0], q[1]]), m = fine.length; for (let k = 0; k < m; k++) for (const j of [0, 1]) fine[k][j] = (c[(k + m - 3) % m][j] + c[k][j] * 2 + c[(k + 3) % m][j]) / 4; }
  let len = 0; const at = [0]; for (let k = 0; k < fine.length; k++) { const a = fine[k], b = fine[(k + 1) % fine.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); at.push(len); }
  const N = Math.round(len / GAP), x = [], z = [], y = [], w = [], tx = [], tz = [], bend = []; let k = 0;
  for (let j = 0; j < N; j++) { const want = j / N * len; while (at[k + 1] < want) k++; const t = (want - at[k]) / (at[k + 1] - at[k]), a = fine[k], b = fine[(k + 1) % fine.length]; for (const [arr, m] of [[x, 0], [z, 1], [y, 2], [w, 3]]) arr.push(a[m] + (b[m] - a[m]) * t); }
  for (const h of [y, w]) for (let pass = 0; pass < 3; pass++) { const c = h.slice(); for (let j = 0; j < N; j++) h[j] = (c[(j + N - 2) % N] + c[(j + N - 1) % N] + c[j] + c[(j + 1) % N] + c[(j + 2) % N]) / 5; }
  const flat = y.slice();
  for (let j = 0; j < N; j++) { const a = (j + N - 1) % N, b = (j + 1) % N, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz); tx.push(dx / l); tz.push(dz / l); }
  for (let j = 0; j < N; j++) { const b = (j + 1) % N; bend.push(Math.atan2(tx[j] * tz[b] - tz[j] * tx[b], tx[j] * tx[b] + tz[j] * tz[b]) / GAP); }
  const idx = (f) => Math.round(f * N) % N, ramps = D.ramps.map(([f, h]) => { const j = idx(f); for (let m = 0; m <= 5; m++) y[(j + m) % N] += h * (m / 5) ** 1.3; return { i: j, h }; });
  const put = (f, lat, up = 0) => { const j = idx(f); return { i: j, d: lat, x: x[j] - tz[j] * lat, z: z[j] + tx[j] * lat, y: y[j] + up, h: Math.atan2(tz[j], tx[j]) }; };
  const boosts = D.boosts.map(([f, d]) => put(f, d)), boxes = D.boxes.flatMap((f) => [-0.72, -0.36, 0, 0.36, 0.72].map((l) => put(f, l * w[idx(f)], 1.1)));
  const coins = D.coins.flatMap(([f, side]) => [0, 1, 2, 3, 4].map((m) => put(f + m * 3 / N, side * (w[idx(f)] * 0.5) + (side ? 0 : (m - 2) * 1.6), 0.8)));
  const T = { D, N, x, z, y, w, tx, tz, bend, flat, len, ramps, boosts, boxes, coins, edge: D.edge }; cache.set(i, T); return T;
}
