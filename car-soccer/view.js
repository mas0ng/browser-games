// The Car Soccer stadium, cars and ball. Everything still is merged into a few meshes. No shadow maps.
import { THREE, Shape, lambert, stage, particles, blobs, portrait, clamp, lerp } from '../shared/kit.js';
import { L, W, H, GW, GH, GD, BR, FIL, RC, RIDE, SUPER, PADS } from './engine.js';
import { BODIES, carBuild, wheelBuild, wheelsOf } from '../shared/car-model.js';
export { BODIES };

export const TEAM = ['#2f8cff', '#ff7a1f'], TEAM_D = ['#123e8a', '#9a3a06'];
export const PAINTS = ['#ffffff', '#ffd23f', '#34e39a', '#ff5fa8', '#a07bff', '#1c2233'];
export const TRAILS = ['Flame', 'Ice', 'Candy', 'Lime', 'Gold'];
const TRAIL = [['#fff3b0', '#ff9a2e', '#ff4d1c'], ['#ffffff', '#8fe9ff', '#3aa0ff'], ['#ffffff', '#ff9fe0', '#b45cff'], ['#f4ffd0', '#b6ff3d', '#2ecb5e'], ['#ffffff', '#ffe27a', '#ffb400']];
// A look is one number: body, paint, trail.
export const packLook = (b, p, t) => b + p * 10 + t * 100;
export const unpackLook = (n) => ({ body: (n % 10) % BODIES.length, paint: Math.floor(n / 10) % 10 % PAINTS.length, trail: Math.floor(n / 100) % 10 % TRAILS.length });

// A small painted sky for reflections, so paint and glass look shiny without real lights bouncing round.
function shine() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#dfe9ff'); q.addColorStop(0.42, '#8fa9e8'); q.addColorStop(0.5, '#f4f7ff'); q.addColorStop(0.54, '#2a5a48'); q.addColorStop(1, '#12251f'); g.fillStyle = q; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffffff'; for (const x of [14, 46, 78, 110]) g.fillRect(x, 10, 12, 7); const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
const mat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#8c96b4', shininess: 55, envMap: shine(), combine: THREE.MixOperation, reflectivity: 0.17 }), flat = lambert();
const colours = (team, paint) => ({ paint: TEAM[team], trim: PAINTS[paint], glass: '#0d1628', dark: '#1a2036', light: '#fffbe0', tail: '#ff2f45', metal: '#b9c2d6', tyre: '#1b1e29' });
const geoCache = new Map(), wheelGeo = wheelBuild().geo(colours(0, 0));
function carGeo(team, look) { const key = team + ':' + look % 100; if (!geoCache.has(key)) { const { body, paint } = unpackLook(look); geoCache.set(key, carBuild(body).geo(colours(team, paint), -RIDE)); } return geoCache.get(key); }
function carModel(team, look) {
  const g = new THREE.Group(), lean = new THREE.Group(), wheels = []; lean.add(new THREE.Mesh(carGeo(team, look), mat)); g.add(lean);
  for (const [x, z, r, front] of wheelsOf(unpackLook(look).body)) { const p = new THREE.Group(), w = new THREE.Mesh(wheelGeo, mat); p.position.set(x, r - RIDE, z); w.scale.set(r, r, r * 0.95); p.add(w); g.add(p); wheels.push([p, w, front, r]); }
  return { g, lean, wheels };
}

export function createView(canvas) {
  const S = stage(canvas, { fov: 66, near: 0.25, far: 420 }), { scene, camera } = S;
  scene.fog = new THREE.Fog('#141a3d', 130, 360);
  scene.add(new THREE.HemisphereLight('#dfe8ff', '#26304f', 2.1)); const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(30, 60, 24); scene.add(sun);

  // ---------- pitch
  // The grass is one picture drawn here: stripes, team colours, lines and the boost pad plates.
  const TX = S.lite ? 1024 : 2048, tz = Math.round(TX * W / L), gc = document.createElement('canvas'); gc.width = TX; gc.height = tz;
  { const g = gc.getContext('2d'), k = TX / (2 * L), X0 = (x) => (x + L) * k, Z0 = (z) => (z + W) * k;
    for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#2f9f58' : '#279050'; g.fillRect(i * TX / 18, 0, TX / 18 + 1, tz); }
    let q = g.createLinearGradient(0, 0, TX, 0); q.addColorStop(0, '#1b5fd6b8'); q.addColorStop(0.3, '#1b5fd600'); q.addColorStop(0.7, '#ff7a1f00'); q.addColorStop(1, '#ff7a1fb0'); g.fillStyle = q; g.fillRect(0, 0, TX, tz);
    // faint hexagons
    g.strokeStyle = '#ffffff14'; g.lineWidth = 0.14 * k; g.beginPath(); const hx = 4 * k, hy = hx * 0.866; for (let r = -1; r * hy * 2 < tz + hy * 2; r++) for (let c = -1; c * hx * 1.5 < TX + hx; c++) { const x = c * hx * 1.5, y = r * hy * 2 + (c % 2 ? hy : 0); g.moveTo(x + hx, y); for (const a of [1.0472, 2.0944, 3.14159]) g.lineTo(x + Math.cos(a) * hx, y + Math.sin(a) * hx); } g.stroke();
    g.strokeStyle = '#f2fff6'; g.lineWidth = 0.42 * k; g.beginPath(); g.moveTo(X0(0), Z0(-W + 4)); g.lineTo(X0(0), Z0(W - 4)); g.stroke(); g.beginPath(); g.arc(X0(0), Z0(0), 17 * k, 0, 7); g.stroke();
    for (const s of [-1, 1]) { g.strokeRect(X0(s > 0 ? L - 24 : -L + 3), Z0(-29), 21 * k, 58 * k); g.strokeRect(X0(s > 0 ? L - 11 : -L + 3), Z0(-GW - 2), 8 * k, (GW + 2) * 2 * k); }
    g.fillStyle = '#f2fff6'; g.beginPath(); g.arc(X0(0), Z0(0), 1.1 * k, 0, 7); g.fill();
    for (const p of PADS) { const x = X0(p.x), y = Z0(p.z), r = (p.big ? 3.4 : 1.7) * k; g.fillStyle = '#10261fd0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#ffc93a'; g.lineWidth = (p.big ? 0.4 : 0.22) * k; g.beginPath(); g.arc(x, y, r * 0.84, 0, 7); g.stroke(); }
  }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = S.lite ? 2 : 6;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * W).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: gt })); scene.add(grass);
  const mouth = new Shape(); for (const s of [-1, 1]) { const c = TEAM_D[s < 0 ? 0 : 1], a = Math.min(s * L, s * (L + GD)), b = Math.max(s * L, s * (L + GD)); mouth.quad([a, 0, -GW], [a, 0, GW], [b, 0, GW], [b, 0, -GW], c); }
  scene.add(mouth.mesh(flat));

  // ---------- walls: the same curved shell the physics uses, drawn as see-through panels
  const ring = [];
  { const cx = L - RC, cz = W - RC, push = (x, z, nx, nz) => ring.push([x, z, nx, nz]);
    for (let z = -cz; z < cz; z += (2 * cz) / 23) push(L, z, 1, 0);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI / 2; push(cx + Math.cos(a) * RC, cz + Math.sin(a) * RC, Math.cos(a), Math.sin(a)); }
    for (let x = cx; x > -cx; x -= 2 * cx / 20) push(x, W, 0, 1);
    for (let k = 0; k < 9; k++) { const a = Math.PI / 2 + k / 9 * Math.PI / 2; push(-cx + Math.cos(a) * RC, cz + Math.sin(a) * RC, Math.cos(a), Math.sin(a)); }
    for (let z = cz; z > -cz; z -= (2 * cz) / 23) push(-L, z, -1, 0);
    for (let k = 0; k < 9; k++) { const a = Math.PI + k / 9 * Math.PI / 2; push(-cx + Math.cos(a) * RC, -cz + Math.sin(a) * RC, Math.cos(a), Math.sin(a)); }
    for (let x = -cx; x < cx; x += 2 * cx / 20) push(x, -W, 0, -1);
    for (let k = 0; k < 9; k++) { const a = Math.PI * 1.5 + k / 9 * Math.PI / 2; push(cx + Math.cos(a) * RC, -cz + Math.sin(a) * RC, Math.cos(a), Math.sin(a)); } }
  const rows = []; for (let k = 0; k <= 4; k++) { const a = k / 4 * Math.PI / 2; rows.push([FIL - FIL * Math.sin(a), FIL - FIL * Math.cos(a)]); } rows.push([0, GH], [0, 21], [0, H - FIL]);
  const lines = [];
  const curb = new Shape(), wall = new Shape(), edge = new Shape();
  const at = ([x, z, nx, nz], [off, y]) => [x - nx * off, y, z - nz * off];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], end = Math.abs(a[2]) > 0.99 && Math.abs(b[2]) > 0.99, mx = (a[0] + b[0]) / 2, col = mx < -20 ? TEAM[0] : mx > 20 ? TEAM[1] : '#8fa3d8';
    for (let k = 0; k < rows.length - 1; k++) {
      const gate = end && Math.max(Math.abs(a[1]), Math.abs(b[1])) < GW + 0.4 && rows[k + 1][1] <= GH + 0.01;
      if (gate) continue;
      (k < 4 ? curb : wall).quad(at(a, rows[k]), at(b, rows[k]), at(b, rows[k + 1]), at(a, rows[k + 1]), k < 4 ? (mx < -20 ? '#173f86' : mx > 20 ? '#8f4415' : '#2a4560') : col, k < 4 ? 0.7 + k * 0.12 : 1);
    }
    const inGate = end && Math.max(Math.abs(a[1]), Math.abs(b[1])) < GW + 0.4;
    for (const y of [FIL, GH, 21, H - FIL]) if (!inGate || y > GH) lines.push(...at(a, [0, y]), ...at(b, [0, y]));
    if (i % 2 === 0) lines.push(...at(a, [0, inGate ? GH : FIL]), ...at(a, [0, H - FIL]));
    if (!inGate) edge.quad(at(a, [FIL, 0.05]), at(b, [FIL, 0.05]), at(b, [FIL - 0.35, 0.07]), at(a, [FIL - 0.35, 0.07]), col);
    edge.quad(at(a, [0, H - FIL]), at(b, [0, H - FIL]), at(b, [-0.5, H - FIL + 0.6]), at(a, [-0.5, H - FIL + 0.6]), col);
  }
  scene.add(curb.mesh(lambert({ side: THREE.DoubleSide })));
  const wm = wall.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); wm.renderOrder = 4; scene.add(wm);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.17 }))); }
  // Goals: glowing frame and a net
  const net = [];
  for (const s of [-1, 1]) {
    const x = s * L, c = TEAM[s < 0 ? 0 : 1], t = 0.6;
    edge.box(x, 0, GW + 0.3, t, GH + t, t, c).box(x, 0, -GW - 0.3, t, GH + t, t, c).box(x, GH, 0, t, t, GW * 2 + t, c);
    // The floor curve is cut where the goal mouth is, so close its two ends.
    const bx = s * (L + GD);
    for (let k = 0; k <= 16; k++) { const z = -GW + k * GW / 8; net.push(bx, 0, z, bx, GH, z, x, GH, z, bx, GH, z); }
    for (let k = 0; k <= 6; k++) { const y = k * GH / 6; net.push(bx, y, -GW, bx, y, GW, x, y, -GW, bx, y, -GW, x, y, GW, bx, y, GW); }
    for (let k = 1; k <= 4; k++) { const xx = x + s * GD * k / 4; net.push(xx, 0, GW, xx, GH, GW, xx, 0, -GW, xx, GH, -GW, xx, GH, -GW, xx, GH, GW); }
  }
  scene.add(edge.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(net, 3));
  scene.add(new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.3 })));

  // ---------- stands, crowd and floodlights outside
  const stands = new Shape();
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    stands.box(0, -3 + k * 4, s * (W + 14 + k * 5.4), 2 * L + 36, 4, 5.4, k % 2 ? '#1b2350' : '#222c62');
    stands.box(s * (L + 26 + k * 5.4), -3 + k * 4, 0, 5.4, 4, 2 * W + 30, k % 2 ? '#1b2350' : '#222c62');
  }
  stands.box(0, -3.6, 0, 320, 0.4, 270, '#10152f');
  for (const x of [-1, 1]) for (const z of [-1, 1]) { stands.box(x * (L + 34), 0, z * (W + 30), 2.4, 58, 2.4, '#39427a'); for (let k = 0; k < 3; k++) stands.box(x * (L + 32), 54 + k * 3.2, z * (W + 28), 15, 2.4, 1.6, '#ffffff'); }
  scene.add(stands.mesh(flat));
  const CROWD = 1000, crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 2.1, 1.3), new THREE.MeshLambertMaterial(), CROWD), M = new THREE.Matrix4(), K = new THREE.Color(), hues = ['#ffd9b0', '#c98d5f', '#8a5a3c', '#ffffff', '#ffd23f', '#ff6f91'];
  for (let i = 0; i < CROWD; i++) {
    const k = Math.floor(Math.random() * 7), s = Math.random() < 0.5 ? -1 : 1, long = Math.random() < 0.6, y = 2 + k * 4;
    let x, z; if (long) { x = (Math.random() * 2 - 1) * (L + 14); z = s * (W + 14 + k * 5.4); } else { x = s * (L + 26 + k * 5.4); z = (Math.random() * 2 - 1) * (W + 12); }
    M.makeTranslation(x, y, z); crowd.setMatrixAt(i, M); crowd.setColorAt(i, K.set(Math.random() < 0.55 ? TEAM[x < 0 ? 0 : 1] : hues[i % 6]));
  }
  scene.add(crowd);

  // ---------- boost pads
  const bigs = PADS.map((p, i) => i).filter((i) => PADS[i].big), smalls = PADS.map((p, i) => i).filter((i) => !PADS[i].big);
  const orbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.15, 2), new THREE.MeshBasicMaterial({ color: '#ffc62e' }), bigs.length), halos = new THREE.InstancedMesh(new THREE.SphereGeometry(1.75, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff9d1f', transparent: true, opacity: 0.28, depthWrite: false }), bigs.length), chips = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.95, 0.22, 14), new THREE.MeshBasicMaterial({ color: '#ffd24a' }), smalls.length);
  for (const m of [orbs, halos, chips]) { m.frustumCulled = false; scene.add(m); }
  // ---------- ball: five and six sided panels with dark seams, painted onto one picture
  const bt = document.createElement('canvas'); bt.width = 512; bt.height = 256;
  { const g = bt.getContext('2d'), im = g.createImageData(512, 256), ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, five = [], six = [], seen = new Set();
    for (let i = 0; i < ico.count; i += 3) { const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(ico, i + k).normalize()); six.push(t[0].clone().add(t[1]).add(t[2]).normalize()); for (const v of t) { const k = v.toArray().map((x) => x.toFixed(2)).join(); if (!seen.has(k)) { seen.add(k); five.push(v); } } }
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
      const th = (y + 0.5) / 256 * Math.PI, ph = (x + 0.5) / 512 * 6.28318, dx = -Math.cos(ph) * Math.sin(th), dy = Math.cos(th), dz = Math.sin(ph) * Math.sin(th); let a = -1, b = -1, pent = false;
      for (const v of five) { const d = v.x * dx + v.y * dy + v.z * dz + 0.0195; if (d > a) { b = a; a = d; pent = true; } else if (d > b) b = d; }
      for (const v of six) { const d = v.x * dx + v.y * dy + v.z * dz; if (d > a) { b = a; a = d; pent = false; } else if (d > b) b = d; }
      const e = a - b, s = clamp((e - 0.012) / 0.012, 0, 1), base = pent ? [44, 54, 104] : [236, 241, 252], o = (y * 512 + x) * 4, rim = pent ? clamp((e - 0.03) / 0.01, 0, 1) : 1;
      for (let k = 0; k < 3; k++) im.data[o + k] = lerp(26 + k * 8, lerp([92, 124, 224][k], base[k], rim), s); im.data[o + 3] = 255;
    } g.putImageData(im, 0, 0); }
  const bm = new THREE.CanvasTexture(bt); bm.colorSpace = THREE.SRGBColorSpace; bm.anisotropy = 4;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 32, 22), new THREE.MeshPhongMaterial({ map: bm, emissive: '#3a4064', specular: '#6c7690', shininess: 40 })); scene.add(ball);
  const mark = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false })); scene.add(mark);
  const wave = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); scene.add(wave); let waveT = 9;

  const fx = particles(scene, S.lite ? 160 : 340), shade = blobs(scene, 14), cars = new Map();
  S.onLite = (v) => { fx.max = v ? 140 : 340; crowd.count = v ? 480 : CROWD; }; S.onLite(S.lite);

  // Boost flames, and the two streaks behind a car at top speed.
  const coneG = new THREE.ConeGeometry(0.17, 1, 9, 1, true).translate(0, 0.5, 0).rotateZ(Math.PI / 2), RN = 22;
  function streak(col) {
    const g = new THREE.BufferGeometry(), n = RN * 2 * 2, p = new Float32Array(n * 3), c = new Float32Array(n * 3), ix = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i < RN - 1; i++) { const a = s * RN * 2 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    K.set(col); for (let s = 0; s < 2; s++) for (let i = 0; i < RN; i++) for (let e = 0; e < 2; e++) { const o = (s * RN * 2 + i * 2 + e) * 3, k = (1 - i / (RN - 1)) ** 1.5; c[o] = K.r * k; c[o + 1] = K.g * k; c[o + 2] = K.b * k; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.visible = false; return m;
  }
  function drop(o) { scene.remove(o.g, o.st); o.st.geometry.dispose(); o.st.material.dispose(); for (const f of o.fl) f.material.dispose(); }
  function setCars(list) {
    for (const [id, c] of cars) if (!list.some((x) => x.id === id)) { drop(c); cars.delete(id); }
    for (const x of list) {
      const old = cars.get(x.id), key = x.team + ':' + x.look; if (old && old.key === key) continue; if (old) drop(old);
      const m = carModel(x.team, x.look), trail = TRAIL[unpackLook(x.look).trail], fl = [];
      for (const z of [0.2, -0.2]) { const f = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ color: trail[1], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(-1.2, 0.32 - RIDE, z); f.visible = false; m.g.add(f); fl.push(f); }
      const st = streak(TEAM[x.team]); scene.add(m.g, st);
      cars.set(x.id, { ...m, fl, st, pts: [], key, trail, roll: 0, steer: 0, e: [0, 0, 0], vf: 0, lp: 0, lr: 0 });
    }
  }
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), R = new THREE.Matrix4(), Q = new THREE.Quaternion();
  function placeCar(id, c, dt) {
    const o = cars.get(id); if (!o) return;
    o.g.visible = !c.dead; if (c.dead) { o.st.visible = false; o.pts.length = 0; return; }
    for (let i = 0; i < 3; i++) o.e[i] *= Math.exp(-dt * 12);
    const px = c.p[0] + o.e[0], py = c.p[1] + o.e[1], pz = c.p[2] + o.e[2];
    X.fromArray(c.f); Y.fromArray(c.u); Z.crossVectors(X, Y); R.makeBasis(X, Y, Z); Q.setFromRotationMatrix(R);
    if (o.g.quaternion.angleTo(Q) > 1.4) o.g.quaternion.copy(Q); else o.g.quaternion.slerp(Q, 1 - Math.exp(-dt * 30));
    o.g.position.set(px, py, pz);
    const vf = c.v[0] * c.f[0] + c.v[1] * c.f[1] + c.v[2] * c.f[2], sp = Math.hypot(...c.v); o.roll -= vf * dt / 0.33;
    const turn = (c.inp & 4 ? 1 : 0) - (c.inp & 8 ? 1 : 0); o.steer = lerp(o.steer, turn * 0.42, Math.min(1, dt * 14));
    // The body leans on its springs: back when speeding up, outwards in turns.
    if (dt > 0) { const acc = clamp((vf - o.vf) / dt / 40, -1, 1); o.vf = vf; o.lp = lerp(o.lp, c.ground ? acc * 0.05 : 0, Math.min(1, dt * 7)); o.lr = lerp(o.lr, c.ground ? turn * Math.min(1, sp / 24) * 0.075 : 0, Math.min(1, dt * 7)); o.lean.rotation.set(o.lr, 0, o.lp); }
    for (const [p, w, front] of o.wheels) { w.rotation.z = o.roll; if (front) p.rotation.y = o.steer; }
    if (c.p[1] < 14) { const k = 1.05 - c.p[1] * 0.04, h = Math.hypot(c.f[0], c.f[2]) || 1; for (const e of [0.55, -0.55]) shade.put(px + c.f[0] / h * e, 0.05, pz + c.f[2] / h * e, k); }
    for (const f of o.fl) { f.visible = !!c.burn; if (c.burn) f.scale.set(1.1 + Math.random() * 0.9, 0.85 + Math.random() * 0.4, 0.85 + Math.random() * 0.4); }
    if (c.burn) for (let k = 0; k < (S.lite ? 1 : 2); k++) fx.add(px - c.f[0] * 1.7, py - c.f[1] * 1.7, pz - c.f[2] * 1.7, c.v[0] * 0.3 - c.f[0] * 7 + (Math.random() - 0.5) * 2.4, c.v[1] * 0.3 - c.f[1] * 7 + (Math.random() - 0.5) * 2.4, c.v[2] * 0.3 - c.f[2] * 7 + (Math.random() - 0.5) * 2.4, { size: 0.36, life: 0.3, col: o.trail[Math.floor(Math.random() * 3)] });
    else if ((c.inp & 448) && c.ground && Math.abs(vf) > 9 && Math.random() < 0.6) fx.add(px - c.f[0], py - 0.3, pz - c.f[2], 0, 1.2, 0, { size: 0.38, life: 0.5, col: '#dfe6f5', grow: 1.4 });
    // Streaks
    const fast = sp > SUPER - 1; if (dt > 0) { if (fast) o.pts.unshift([px, py, pz, Z.x, Z.y, Z.z, c.u[0], c.u[1], c.u[2]]); else o.pts.splice(Math.max(0, o.pts.length - 2)); if (o.pts.length > RN) o.pts.length = RN; }
    o.st.visible = o.pts.length > 2;
    if (o.st.visible) { const a = o.st.geometry.attributes.position; for (let s = 0; s < 2; s++) for (let i = 0; i < RN; i++) { const q = o.pts[Math.min(i, o.pts.length - 1)], w = (s ? -1 : 1) * 0.74; for (let e = 0; e < 2; e++) a.setXYZ(s * RN * 2 + i * 2 + e, q[0] + q[3] * w + q[6] * (e ? 0.1 : -0.16), q[1] + q[4] * w + q[7] * (e ? 0.1 : -0.16), q[2] + q[5] * w + q[8] * (e ? 0.1 : -0.16)); } a.needsUpdate = true; }
  }
  // Small pictures of cars for the garage and party screens.
  const shots = new Map();
  function picture(team, look) { const k = team + ':' + look % 100; if (!shots.has(k)) shots.set(k, portrait(S, carModel(team, look).g, { w: 360, h: 220, from: [2.9, 1.25, 2.5], at: [0, 0.02, 0], fov: 33 })); return shots.get(k); }
  const spinA = new THREE.Vector3();
  let be = [0, 0, 0];
  function placeBall(b, dt) {
    for (let i = 0; i < 3; i++) be[i] *= Math.exp(-dt * 12);
    const x = b.p[0] + be[0], y = b.p[1] + be[1], z = b.p[2] + be[2], w = Math.hypot(...b.w), sp = Math.hypot(...b.v);
    ball.visible = mark.visible = y > -5;
    ball.position.set(x, y, z); if (w > 0.01) ball.rotateOnWorldAxis(spinA.fromArray(b.w).divideScalar(w), w * dt);
    mark.position.set(x, 0.07, z); const s = 1 + clamp(y / 16, 0, 1.4); mark.scale.set(s, 1, s); mark.material.opacity = clamp(0.2 + y / 12, 0.2, 0.75);
    if (y > -5) shade.put(x, 0.05, z, 1.7);
    if (sp > 42 && ball.visible && !S.lite && Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z) > 12) fx.add(x, y, z, 0, 0, 0, { size: 1.2, life: 0.35, col: b.v[0] > 0 ? '#7db8ff' : '#ffb27d' });
  }
  function nudge(id, from, to) { const o = cars.get(id); if (!o) return; for (let i = 0; i < 3; i++) o.e[i] += from[i] - to[i]; if (Math.hypot(...o.e) > 7) o.e = [0, 0, 0]; }
  function nudgeBall(from, to) { for (let i = 0; i < 3; i++) be[i] += from[i] - to[i]; if (Math.hypot(...be) > 7) be = [0, 0, 0]; }
  let cheer = 0;
  function goal(team, x, y, z) {
    wave.position.set(x, Math.max(2, y), z); wave.material.color.set(TEAM[team]); waveT = 0; cheer = 3;
    fx.burst(x, Math.max(2, y), z, S.lite ? 70 : 190, 46, { col: [TEAM[team], '#ffffff', '#ffe27a'], size: 0.8, life: 1.3, grav: 14, drag: 0.8 });
  }
  let t = 0;
  function frame(dt, ms, padsOff) {
    t += dt;
    bigs.forEach((i, k) => { const p = PADS[i], s = padsOff && padsOff[i] > 0 ? 0.001 : 1 + Math.sin(t * 3 + i) * 0.05; M.makeScale(s, s, s).setPosition(p.x, 2 + Math.sin(t * 2 + i) * 0.18, p.z); orbs.setMatrixAt(k, M); halos.setMatrixAt(k, M); });
    smalls.forEach((i, k) => { const p = PADS[i], s = padsOff && padsOff[i] > 0 ? 0.001 : 1; M.makeScale(s, s, s).setPosition(p.x, 0.18, p.z); chips.setMatrixAt(k, M); });
    for (const m of [orbs, halos, chips]) m.instanceMatrix.needsUpdate = true;
    if (waveT < 1) { waveT += dt * 1.5; wave.scale.setScalar(3 + waveT * 52); wave.material.opacity = Math.max(0, 0.45 * (1 - waveT)); }
    if (cheer > 0) { cheer -= dt; crowd.position.y = Math.abs(Math.sin(t * 9)) * 0.8 * Math.min(1, cheer); }
    fx.step(dt); shade.end(); S.render(ms); shade.start();
  }
  shade.start();
  return { S, camera, fx, setCars, placeCar, placeBall, nudge, nudgeBall, goal, frame, cars, picture };
}
