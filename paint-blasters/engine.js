// Paint Blasters rules, maps and bots, shared by the page and the party server.
// Each player's own page moves them; this checks the moves and shots, keeps score and runs the bots.
export const N = 26, C = 2, HALF = N * C / 2, MAX = 8, EYE = 1.58, LOW = 1.02, RAD = 0.42, STEP = 0.55, SPEED = 7.4, SPRINT = 1.36, OUT = 5, GRAV = 21, JUMP = 8.4;
export const TICK = 1 / 30;
// kind: how bots use it. tier: how rare it looks in the shop, 0 to 4. run: how fast you move while holding it.
export const GUNS = [
  { name: 'Sprayer', kind: 'mid', tier: 0, cost: 0, dmg: 13, head: 1.6, rate: 0.105, clip: 32, reload: 1.4, spread: 0.02, pellets: 1, range: 70, auto: true, kick: 0.012, run: 1, about: 'Steady all-rounder' },
  { name: 'Scatter', kind: 'near', tier: 1, cost: 0, dmg: 12, head: 1.2, rate: 0.78, clip: 6, reload: 1.7, spread: 0.075, pellets: 9, range: 26, auto: false, kick: 0.05, run: 1, about: 'Huge splash up close' },
  { name: 'Longshot', kind: 'far', tier: 2, cost: 0, dmg: 78, head: 2, rate: 1.1, clip: 5, reload: 2, spread: 0.045, pellets: 1, range: 120, auto: false, zoom: 22, kick: 0.06, run: 0.95, about: 'One big shot from far away' },
  { name: 'Lobber', kind: 'lob', tier: 2, cost: 0, dmg: 88, head: 1, rate: 0.72, clip: 4, reload: 2, spread: 0, pellets: 0, range: 60, auto: false, lob: 25, rise: 2.5, fall: 15, blast: 3.9, kick: 0.04, run: 1, about: 'Throws paint over walls' },
  { name: 'Popper', kind: 'mid', tier: 0, cost: 250, dmg: 25, head: 1.9, rate: 0.17, clip: 12, reload: 1, spread: 0.008, pellets: 1, range: 60, auto: false, kick: 0.02, run: 1.08, about: 'Quick, tidy and light to carry' },
  { name: 'Triple', kind: 'mid', tier: 1, cost: 450, dmg: 17, head: 1.6, rate: 0.4, clip: 9, reload: 1.6, spread: 0.011, pellets: 3, range: 85, auto: true, kick: 0.028, run: 1, about: 'Three drops at a time' },
  { name: 'Drencher', kind: 'mid', tier: 3, cost: 900, dmg: 9, head: 1.4, rate: 0.06, clip: 90, reload: 2.8, spread: 0.034, pellets: 1, range: 55, auto: true, kick: 0.008, run: 0.86, about: 'Pours out paint, but heavy' },
  { name: 'Pinpoint', kind: 'far', tier: 2, cost: 650, dmg: 43, head: 1.8, rate: 0.36, clip: 10, reload: 1.8, spread: 0.026, pellets: 1, range: 105, auto: false, zoom: 34, kick: 0.035, run: 0.98, about: 'Faster shots with a small scope' },
  { name: 'Firework', kind: 'lob', tier: 4, cost: 1200, dmg: 76, head: 1, rate: 0.95, clip: 2, reload: 2.3, spread: 0, pellets: 0, range: 80, auto: false, lob: 40, rise: 0, fall: 1.5, blast: 3.3, kick: 0.07, run: 0.94, about: 'Flies straight, bursts wide' },
  { name: 'Mister', kind: 'near', tier: 1, cost: 400, dmg: 10, head: 1.4, rate: 0.066, clip: 36, reload: 1.2, spread: 0.034, pellets: 1, range: 34, auto: true, kick: 0.009, run: 1.1, about: 'Very fast, for getting close' }
];
export const LADDER = [0, 9, 1, 5, 4, 7, 3, 6, 2, 8, 1, 4];
// What someone wears and carries fits in one number: four blasters, then a hat.
export const HATS = 9;
export const packLook = (kit, hat) => kit[0] + kit[1] * 10 + kit[2] * 100 + kit[3] * 1000 + hat * 10000;
export function unpackLook(v) {
  v = Number.isInteger(v) && v >= 0 ? v : 0; const kit = [v % 10, Math.floor(v / 10) % 10, Math.floor(v / 100) % 10, Math.floor(v / 1000) % 10];
  return { kit: new Set(kit).size === 4 && kit.every((k) => GUNS[k]) ? kit : [0, 1, 2, 3], hat: Math.floor(v / 10000) % 10 % HATS };
}
export const MODES = { teams: { name: 'Teams', goal: 40 }, solo: { name: 'Everyone for themselves', goal: 20 }, ladder: { name: 'Blaster ladder', goal: LADDER.length } };
const BOTS = ['Blot', 'Dribble', 'Smudge', 'Roller', 'Speckle', 'Gloss', 'Primer', 'Crayon', 'Doodle', 'Stencil', 'Marker', 'Sponge'];

// Maps: half is drawn, the other half is the same turned round. Each letter is a 2 by 2 square.
// . floor  1 crate  2 platform  # wall  = low wall  n/N e/E s/S-ramps: lower and upper half, rising that way
// o jump pad  + health  * shield  % shield on a platform  A start
const DRAWN = {
  Courtyard: ['..A...A....AA....A...A....', '..........................', '..##..1....##....1..##....', '..##.......##.......##....', '..........+...........1...', '....eE22222222Ww......1...', '....##22....22##..........', '....................##....', '.1..==..........==..##....', '.1......##..##............', '....o...#....#......1.....', '..........==.......11....+', '###.........*..........==.'],
  Rooftops: ['A..A..22222222222..A..A..A', '......22222222222.........', '..1...N.........N.........', '......n...###...n..22.....', '.==.......#.#......22..1..', '..........#+#......N......', '22222..............n...==.', '22222Ww.....11............', '22222......1..1....###....', '..N........o.......#......', '..n...==...........#..1...', '..........2222......1.....', '+...==..eE2%22Ww..==......'],
  Factory: ['A.A..#....A..A....#..A.A..', '.....#............#.......', '.....#..11....11..#..==...', '..........................', '###..####..##..####..#####', '#.....#....##....#.......+', '#..1..#..........#..1..1..', '#.......eE2222Ww..........', '##..#.....2222......#..###', '....#..=..2222..=...#.....', '....#...............##....', '.1.....##..*....##.....1..', '.1..o..##.......##..=.....']
};
export const MAPS = Object.keys(DRAWN);
const TOP = { '1': 1.2, '2': 2.4, '%': 2.4, '#': 4.6, '=': 0.95 }, TURN = { n: 's', s: 'n', e: 'w', w: 'e', N: 'S', S: 'N', E: 'W', W: 'E' }, DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const made = {};
export function getMap(name) {
  if (made[name]) return made[name];
  const half = DRAWN[name] || DRAWN.Courtyard, rows = [...half, ...half.slice().reverse().map((r) => [...r].reverse().map((c) => TURN[c] || c).join(''))];
  const m = { name, rows, h: new Float32Array(N * N), gx: new Float32Array(N * N), gz: new Float32Array(N * N), wall: new Uint8Array(N * N), items: [], pads: [], starts: [[], []] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = rows[j][i], k = j * N + i, x = (i + 0.5) * C - HALF, z = (j + 0.5) * C - HALF, d = DIR[c.toLowerCase()];
    m.h[k] = TOP[c] || 0; m.wall[k] = c === '#' ? 1 : 0;
    if (d) { m.h[k] = c === c.toLowerCase() ? 0.6 : 1.8; m.gx[k] = d[0] * 0.6; m.gz[k] = d[1] * 0.6; }
    if (c === '+' || c === '*' || c === '%') m.items.push({ x, y: m.h[k], z, kind: c === '+' ? 0 : 1 });
    if (c === 'o') m.pads.push({ x, z });
    if (c === 'A') m.starts[j < N / 2 ? 0 : 1].push([x, z]);
  }
  // Which squares a bot can walk (or hop) between.
  m.next = Array.from({ length: N * N }, (_, k) => {
    const out = [], i = k % N, j = (k - i) / N;
    if (m.wall[k]) return out;
    const ok = (di, dj) => {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) return false;
      const q = b * N + a; if (m.wall[q]) return false;
      const x = (i + 0.5 + di * 0.49) * C - HALF, z = (j + 0.5 + dj * 0.49) * C - HALF;
      return height(m, x + di * 0.06, z + dj * 0.06) - height(m, x, z) < 1.4;
    };
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(di, dj)) out.push((j + dj) * N + i + di);
    for (const [di, dj] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; if ([b * N + a, j * N + a, b * N + i].every((q) => m.h[q] === m.h[k] && !m.gx[q] && !m.gz[q]) && !m.gx[k] && !m.gz[k]) out.push(b * N + a); }
    return out;
  });
  return (made[name] = m);
}
export const cellAt = (x, z) => { const i = Math.floor((x + HALF) / C), j = Math.floor((z + HALF) / C); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
export function height(m, x, z) {
  const k = cellAt(x, z); if (k < 0) return 9;
  const i = k % N, j = (k - i) / N;
  return m.h[k] + m.gx[k] * (x - (i + 0.5) * C + HALF) + m.gz[k] * (z - (j + 0.5) * C + HALF);
}
// Where a ray first meets the map. Exact, square by square.
export function cast(m, o, d, max) {
  const x0 = (o[0] + HALF) / C, z0 = (o[2] + HALF) / C, dx = d[0] / C, dz = d[2] / C; let i = Math.floor(x0), j = Math.floor(z0), t = 0, side = 1;
  const si = Math.sign(dx), sj = Math.sign(dz), ti = si ? Math.abs(1 / dx) : 1e9, tj = sj ? Math.abs(1 / dz) : 1e9; let ni = si ? ((si > 0 ? i + 1 - x0 : x0 - i) * ti) : 1e9, nj = sj ? ((sj > 0 ? j + 1 - z0 : z0 - j) * tj) : 1e9;
  for (let guard = 0; guard < 90 && t < max; guard++) {
    if (i < 0 || j < 0 || i >= N || j >= N) return { t, n: side === 1 ? [0, 1, 0] : side === 0 ? [-si, 0, 0] : [0, 0, -sj] };
    const end = Math.min(ni, nj, max), k = j * N + i, f = (s) => o[1] + d[1] * s - (m.h[k] + m.gx[k] * (o[0] + d[0] * s - (i + 0.5) * C + HALF) + m.gz[k] * (o[2] + d[2] * s - (j + 0.5) * C + HALF)), a = f(t + 1e-5), b = f(end);
    if (a < 0) return { t, n: side === 1 ? [0, 1, 0] : side === 0 ? [-si, 0, 0] : [0, 0, -sj] };
    if (b < 0) { const l = Math.hypot(m.gx[k], 1, m.gz[k]); return { t: t + (end - t) * a / (a - b), n: [-m.gx[k] / l, 1 / l, -m.gz[k] / l] }; }
    t = end; if (ni < nj) { i += si; ni += ti; side = 0; } else { j += sj; nj += tj; side = 2; }
  }
  return { t: max, n: null };
}
export const aimDir = (yaw, pitch) => { const c = Math.cos(pitch); return [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]; };
// A person is an upright tube with a round head. Returns the distance and whether it was the head.
export function hitBody(o, d, x, y, z, grow = 0, low = false) {
  const drop = low ? EYE - LOW : 0, r = 0.5 + grow, hx = o[0] - x, hy = o[1] - y - 1.55 + drop, hz = o[2] - z, hb = hx * d[0] + hy * d[1] + hz * d[2], hr = 0.33 + grow, hc = hx * hx + hy * hy + hz * hz - hr * hr, q = hb * hb - hc;
  let best = null;
  if (q > 0) { const t = -hb - Math.sqrt(q); if (t > 0) best = { t, head: true }; }
  const a = d[0] * d[0] + d[2] * d[2]; if (a < 1e-6) return best;
  const b = hx * d[0] + hz * d[2], c = hx * hx + hz * hz - r * r, s = b * b - a * c;
  if (s > 0) { const t = (-b - Math.sqrt(s)) / a, h = o[1] + d[1] * t - y; if (t > 0 && h > -grow && h < 1.36 - drop + grow && (!best || t < best.t)) best = { t, head: false }; }
  return best;
}

// Walking, shared by people and bots. p has x y z vx vy vz ground; want is a direction on the ground, up to length 1.
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
export function walk(m, p, wx, wz, jump, dt, speed = SPEED, hold = 14) {
  const grip = p.ground ? hold : hold < 3.2 ? hold : 3.2, e = 1 - Math.exp(-grip * dt);
  p.vx += (wx * speed - p.vx) * e; p.vz += (wz * speed - p.vz) * e;
  let ev = 0;
  if (jump && p.ground) { p.vy = JUMP; p.ground = false; ev = 1; }
  p.vy -= GRAV * dt;
  const clear = (x, z) => RING.every(([a, b]) => height(m, x + a * RAD, z + b * RAD) <= p.y + STEP);
  const nx = p.x + p.vx * dt; if (clear(nx, p.z)) p.x = nx; else p.vx = 0;
  const nz = p.z + p.vz * dt; if (clear(p.x, nz)) p.z = nz; else p.vz = 0;
  let floor = -9; for (const [a, b] of RING) { const h = height(m, p.x + a * RAD * 0.8, p.z + b * RAD * 0.8); if (h <= p.y + STEP && h > floor) floor = h; }
  p.y += p.vy * dt;
  if (p.y <= floor || (p.ground && p.vy <= 0 && p.y - floor < 0.4)) { if (!p.ground && p.vy < -9) ev = 2; p.y = floor; p.vy = 0; p.ground = true; } else p.ground = false;
  if (p.ground) for (const q of m.pads) if (Math.abs(q.x - p.x) < 0.95 && Math.abs(q.z - p.z) < 0.95 && p.y < 0.2) { p.vy = 15; p.ground = false; ev = 3; }
  return ev;
}

export function cleanOpts(o) {
  return { mode: MODES[o.mode] ? o.mode : 'teams', map: MAPS.includes(o.map) || o.map === 'Any' ? o.map : 'Any', size: [2, 4, 6, 8].includes(o.size) ? o.size : 6, mins: [3, 5, 8].includes(o.mins) ? o.mins : 5, level: [0, 1, 2].includes(o.level) ? o.level : 1 };
}
const near = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const rnd = (a, b) => a + Math.random() * (b - a);

export class Sim {
  constructor(opts = {}) {
    this.opts = cleanOpts(opts); this.map = getMap(this.opts.map === 'Any' ? MAPS[Math.floor(Math.random() * MAPS.length)] : this.opts.map);
    this.t = 0; this.players = []; this.ev = []; this.blobs = []; this.blobId = 1; this.over = false; this.score = [0, 0]; this.left = this.opts.mins * 60; this.items = this.map.items.map(() => 0); this.wait = 3; this.winner = 0;
  }
  get teams() { return this.opts.mode === 'teams'; }
  get(id) { return this.players.find((p) => p.id === id); }
  add(id, name, team, { bot = false, look = 0 } = {}) {
    const p = { id, name, team, bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, yaw: 0, pitch: 0, hp: 100, sh: 0, gun: 0, ammo: GUNS.map((g) => g.clip), next: 0, load: 0, dead: 0, safe: 0, hurtAt: -9, splats: 0, outs: 0, run: 0, best: 0, step: 0, hist: [], seenAt: 0, hits: new Map(), dmg: 0, life: 0, push: -9, col: this.freeCol(), look, kit: unpackLook(look).kit, want: null, set: bot, low: false };
    if (bot) { const of = (k) => { const l = GUNS.map((g, i) => i).filter((i) => GUNS[i].kind === k); return l[Math.floor(Math.random() * l.length)]; }; p.kit = ['mid', 'near', 'far', 'lob'].map(of); p.look = packLook(p.kit, Math.floor(Math.random() * HATS)); p.gun = p.kit[0]; } else p.gun = p.kit[0];
    if (this.opts.mode === 'ladder') p.gun = LADDER[0];
    this.players.push(p); this.spawn(p); return p;
  }
  freeCol() { for (let i = 0; i < MAX; i++) if (!this.players.some((p) => p.col === i)) return i; return 0; }
  remove(id) { this.players = this.players.filter((p) => p.id !== id); }
  fillBots(nextId) {
    while (this.players.length < this.opts.size) {
      const used = new Set(this.players.map((p) => p.name)), free = BOTS.filter((b) => !used.has(b)), a = this.players.filter((p) => p.team === 0).length;
      this.add(nextId(), free[Math.floor(Math.random() * free.length)], a * 2 <= this.players.length ? 0 : 1, { bot: true });
    }
  }
  foes(p) { return this.players.filter((q) => q !== p && !q.dead && (!this.teams || q.team !== p.team)); }
  spawn(p) {
    if (p.want !== null) this.wear(p); const s = this.map.starts, list = this.teams ? s[p.team] : [...s[0], ...s[1]], foes = this.foes(p); let best = null, bs = -1;
    for (const [x, z] of list) { let d = 60; for (const q of this.players) if (q !== p && !q.dead) d = Math.min(d, Math.hypot(q.x - x, q.z - z) * (foes.includes(q) ? 1 : 3)); d += Math.random() * 8; if (d > bs) { bs = d; best = [x, z]; } }
    p.x = best[0]; p.z = best[1]; p.y = 0; p.vx = p.vy = p.vz = 0; p.ground = true; p.yaw = this.facing(p); p.pitch = 0; p.hp = 100; p.sh = 0; p.dead = 0; p.safe = this.t + 1.6; p.ammo = GUNS.map((g) => g.clip); p.load = 0; p.next = 0; p.hist = []; p.seenAt = this.t; p.hits.clear(); p.life++; p.brain = null; p.low = false;
    this.ev.push(['spawn', p.id, p.x, p.y, p.z, p.yaw, p.life]);
  }

  // Start facing the clearest way towards the middle.
  facing(p) {
    const mid = Math.atan2(-p.x, p.z); let best = mid, bs = -1;
    for (let i = -3; i <= 3; i++) { const a = mid + i * 0.4, s = Math.min(26, cast(this.map, [p.x, p.y + EYE, p.z], aimDir(a, 0), 26).t) - Math.abs(i) * 2; if (s > bs) { bs = s; best = a; } }
    return best;
  }

  // ---------- messages from people
  // A new loadout is used straight away before the start, and from the next respawn after that.
  kit(id, v) { const p = this.get(id); if (!p || !Number.isInteger(v)) return; p.want = v; if (!p.set || this.wait > 0) { p.set = true; this.wear(p); } }
  wear(p) { p.look = p.want; p.want = null; p.kit = unpackLook(p.look).kit; if (this.opts.mode !== 'ladder' && !p.kit.includes(p.gun)) p.gun = p.kit[0]; this.ev.push(['look', p.id, p.look]); }
  up(id) { const p = this.get(id); if (p && p.dead && !this.over && this.t >= p.dead) this.spawn(p); }
  move(id, m) {
    const p = this.get(id); if (!p || p.dead || m.l !== p.life) return;
    const v = [m.x, m.y, m.z, m.a, m.b]; if (!v.every(Number.isFinite)) return;
    const gap = Math.min(1.5, this.t - p.seenAt + 0.12), far = Math.hypot(m.x - p.x, m.z - p.z), limit = gap * (this.t - p.push < 1.6 ? 26 : 13.5) + 1.2;
    if (far > limit || Math.abs(m.y) > 14 || height(this.map, m.x, m.z) > m.y + 0.75) { this.ev.push(['fix', p.id, p.x, p.y, p.z]); return; }
    p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.a; p.pitch = Math.max(-1.55, Math.min(1.55, m.b)); p.ground = !!m.g; p.low = !!m.c; p.seenAt = this.t;
  }
  swap(id, w) { const p = this.get(id); if (p && !p.dead && p.kit.includes(w) && this.opts.mode !== 'ladder' && w !== p.gun) { p.gun = w; p.load = 0; p.next = Math.max(p.next, this.t + 0.25); } }
  reload(id) { const p = this.get(id); if (p && !p.load && p.ammo[p.gun] < GUNS[p.gun].clip) p.load = this.t + GUNS[p.gun].reload * 0.9; }
  // h lists who the page says was hit: [id, how many drops, how many on the head]. Each is checked here.
  fire(id, m) {
    const p = this.get(id); if (!p || p.dead || this.over || this.wait > 0) return;
    const w = p.gun, g = GUNS[w], o = m.o; if (!Array.isArray(o) || !o.every(Number.isFinite) || !Number.isFinite(m.a) || !Number.isFinite(m.b)) return;
    if (p.load && this.t >= p.load) { p.load = 0; p.ammo[w] = g.clip; }
    if (this.t < p.next - 0.06 || p.ammo[w] <= -2) return;
    if (Math.hypot(o[0] - p.x, o[1] - p.y - EYE, o[2] - p.z) > 2.6) return;
    p.next = Math.max(p.next, this.t - 0.1) + g.rate * 0.93; p.ammo[w]--; p.safe = 0; p.load = 0;
    this.ev.push(['fire', p.id, w, ...o.map(r2), r3(m.a), r3(m.b)]);
    const d = aimDir(m.a, m.b);
    if (g.lob) return this.lob(p, o, d, w);
    let left = g.pellets;
    for (const h of (Array.isArray(m.h) ? m.h.slice(0, 6) : [])) {
      if (!Array.isArray(h)) continue;
      const q = this.get(h[0]), n = Math.min(left, h[1] | 0), heads = Math.max(0, Math.min(n, h[2] | 0)); if (!q || n < 1 || q.dead || q === p || (this.teams && q.team === p.team)) continue;
      // Was that person close to the line of fire at any point in the last half second?
      let at = null; for (const s of [[this.t, q.x, q.y, q.z], ...q.hist]) { if (this.t - s[0] > 0.55) break; const dx = s[1] - o[0], dy = s[2] + 1 - o[1], dz = s[3] - o[2], t = dx * d[0] + dy * d[1] + dz * d[2]; if (t < 0 || t > g.range + 3) continue; const off = Math.hypot(dx - d[0] * t, dy - d[1] * t, dz - d[2] * t); if (off < 1.35 + t * g.spread * 1.6) { at = s; break; } }
      if (!at) continue;
      const to = [at[1] - o[0], at[2] + 1.2 - o[1], at[3] - o[2]], len = Math.hypot(...to) || 1, wall = cast(this.map, o, to.map((v) => v / len), len), top = [to[0], to[1] + 0.35, to[2]], tl = Math.hypot(...top) || 1;
      if (wall.t < len - 0.9 && cast(this.map, o, top.map((v) => v / tl), tl).t < tl - 0.9) continue;
      left -= n; this.hurt(q, p, this.dmgAt(g, len) * (n - heads + heads * g.head), w, heads > 0);
    }
  }
  dmgAt(g, d) { return g.dmg * Math.max(0.35, Math.min(1, 1.25 - d / g.range)); }
  lob(p, o, d, w) { const v = GUNS[w].lob; this.blobs.push({ id: this.blobId++, by: p.id, w, p: [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5 - 0.1, o[2] + d[2] * 0.5], v: [d[0] * v, d[1] * v + GUNS[w].rise, d[2] * v], t: 0 }); const b = this.blobs.at(-1); this.ev.push(['lob', b.id, p.id, ...b.p.map(r2), ...b.v.map(r2), w]); }
  hurt(q, by, n, w, head) {
    if (q.dead || this.over || this.t < q.safe || n <= 0) return;
    if (by?.bot && !q.bot) n *= [0.45, 0.65, 0.9][this.opts.level];
    n = Math.round(n); q.hurtAt = this.t;
    const a = Math.min(q.sh, n); q.sh -= a; q.hp -= n - a;
    if (by && by !== q) { q.hits.set(by.id, this.t); by.dmg += n; }
    if (q.brain && by) { q.brain.alert = by.id; q.brain.alertT = this.t; }
    this.ev.push(['hurt', q.id, by?.id || 0, n, head ? 1 : 0]);
    if (q.hp <= 0) this.splat(q, by, w, head);
  }
  splat(q, by, w, head) {
    q.hp = 0; q.dead = this.t + (q.bot ? 3.5 : OUT - 0.15); q.outs++; q.run = 0;
    this.ev.push(['splat', q.id, by?.id || 0, w, head ? 1 : 0, r2(q.x), r2(q.y), r2(q.z)]);
    if (by && by !== q) {
      by.splats++; by.run++; by.best = Math.max(by.best, by.run); if (by.run === 3 || by.run === 5 || by.run === 8) this.ev.push(['run', by.id, by.run]);
      if (this.teams) this.score[by.team]++;
      if (this.opts.mode === 'ladder') { by.step++; if (by.step < LADDER.length) { const g = LADDER[by.step]; if (g !== by.gun) { by.gun = g; by.load = 0; } by.ammo[g] = GUNS[g].clip; this.ev.push(['rung', by.id, by.step]); } }
    }
    this.check();
  }
  check() {
    const goal = MODES[this.opts.mode].goal;
    if (this.teams) { const t = this.score[0] >= goal ? 0 : this.score[1] >= goal ? 1 : -1; if (t >= 0) this.finish(t); }
    else { const p = this.players.find((x) => (this.opts.mode === 'ladder' ? x.step : x.splats) >= goal); if (p) this.finish(p.id); }
  }
  finish(w) { if (this.over) return; this.over = true; this.winner = w; this.ev.push(['over', w]); }

  step(dt = TICK) {
    this.t += dt;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.ev.push(['go']); for (const p of this.players) p.seenAt = this.t; return; }
    if (this.over) return;
    this.left -= dt;
    if (this.left <= 0) {
      this.left = 0; const top = this.players.slice().sort((a, b) => (b.step - a.step) || (b.splats - a.splats) || (a.outs - b.outs))[0];
      return this.finish(this.teams ? (this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1) : top?.id || 0);
    }
    for (const p of this.players) {
      if (p.dead) { if (p.bot && this.t >= p.dead) this.spawn(p); continue; }
      if (p.bot) this.think(p, dt);
      if (p.y < -5) { this.splat(p, null, 0, false); continue; }
      if (p.load && this.t >= p.load) { p.load = 0; p.ammo[p.gun] = GUNS[p.gun].clip; }
      if (p.hp < 100 && this.t - p.hurtAt > 5) p.hp = Math.min(100, p.hp + 16 * dt);
      p.hist.unshift([this.t, p.x, p.y, p.z]); if (p.hist.length > 20) p.hist.pop();
      for (let i = 0; i < this.items.length; i++) {
        const it = this.map.items[i]; if (this.items[i] > this.t || Math.hypot(it.x - p.x, it.z - p.z) > 1.3 || Math.abs(it.y - p.y) > 1.5) continue;
        if (it.kind === 0 && p.hp < 100) { p.hp = Math.min(100, p.hp + 60); this.items[i] = this.t + 14; } else if (it.kind === 1 && p.sh < 50) { p.sh = 50; this.items[i] = this.t + 22; } else continue;
        this.ev.push(['item', p.id, i]);
      }
    }
    for (let k = this.blobs.length - 1; k >= 0; k--) {
      const b = this.blobs[k], v = b.v; b.t += dt; v[1] -= GUNS[b.w].fall * dt;
      const l = Math.hypot(...v), d = v.map((x) => x / l), go = l * dt, c = cast(this.map, b.p, d, go); let end = c.t < go ? c.t : -1;
      for (const q of this.players) { if (q.dead || q.id === b.by) continue; const by = this.get(b.by); if (this.teams && by && by.team === q.team) continue; const h = hitBody(b.p, d, q.x, q.y, q.z, 0.2, q.low); if (h && h.t < go && (end < 0 || h.t < end)) end = h.t; }
      const s = end >= 0 ? Math.max(0, end - 0.05) : go; for (let i = 0; i < 3; i++) b.p[i] += d[i] * s;
      if (end >= 0 || b.t > 4) { this.blobs.splice(k, 1); this.boom(b); }
    }
  }
  boom(b) {
    const g = GUNS[b.w], by = this.get(b.by); this.ev.push(['boom', b.id, b.by, ...b.p.map(r2), b.w]);
    for (const q of this.players) {
      if (q.dead) continue; const own = q.id === b.by; if (!own && this.teams && by && by.team === q.team) continue;
      const to = [q.x - b.p[0], q.y + 0.9 - b.p[1], q.z - b.p[2]], d = Math.hypot(...to); if (d > g.blast) continue;
      if (d > 0.8 && cast(this.map, b.p, to.map((v) => v / d), d).t < d - 0.6) continue;
      const k = 1 - Math.max(0, d - 0.9) / g.blast; q.push = this.t;
      if (q.bot) { q.vy += 5 * k; q.ground = false; }
      this.hurt(q, own ? null : by, g.dmg * k * (own ? 0.35 : 1), b.w, false);
    }
  }

  // ---------- bots
  field(b, x, z) {
    const goal = cellAt(x, z); if (goal < 0) return; if (b.goal === goal && b.f) return;
    b.goal = goal; const f = (b.f = new Int16Array(N * N).fill(-1)), prev = (this.map.prev ||= (() => { const r = this.map.next.map(() => []); this.map.next.forEach((l, k) => l.forEach((q) => r[q].push(k))); return r; })()), q = [goal]; f[goal] = 0;
    for (let i = 0; i < q.length; i++) for (const k of prev[q[i]]) if (f[k] < 0) { f[k] = f[q[i]] + 1; q.push(k); }
  }
  sees(p, q) { const o = [p.x, p.y + EYE, p.z], d = [q.x - p.x, q.y + (q.low ? 0.8 : 1.3) - o[1], q.z - p.z], l = Math.hypot(...d) || 1; return cast(this.map, o, d.map((v) => v / l), l).t >= l - 0.3; }
  think(p, dt) {
    const lv = this.opts.level, m = this.map, b = (p.brain ||= { at: 0, tgt: 0, react: 0, ex: 0, ey: 0, errT: 0, side: Math.random() < 0.5 ? 1 : -1, sideT: 0, goal: -1, stuck: 0, lx: p.x, lz: p.z, goalT: 0, fireT: 0, alert: 0, alertT: -9, last: null });
    const T = this.t;
    if (T >= b.at) {
      b.at = T + rnd(0.1, 0.17);
      let best = null, bd = 60;
      for (const q of this.foes(p)) {
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), ang = Math.abs(near(Math.atan2(dx, -dz), p.yaw));
        const aware = ang < 1.1 || d < 6 || (b.alert === q.id && T - b.alertT < 2) || q.id === b.tgt;
        const s = d - (q.id === b.tgt ? 5 : 0); if (aware && s < bd && this.sees(p, q)) { bd = s; best = q; }
      }
      if (best) { if (b.tgt !== best.id) { b.tgt = best.id; b.react = T + rnd(...[[0.5, 0.95], [0.28, 0.55], [0.14, 0.3]][lv]); } b.last = [best.x, best.z]; b.seen = T; b.see = true; }
      else { b.see = false; if (b.tgt && T - b.seen > 2.5) b.tgt = 0; }
      if (this.opts.mode !== 'ladder' && T > (b.gunT || 0)) { const w = !best ? (Math.random() < 0.8 ? p.kit[0] : p.gun) : bd < 8 ? p.kit[1] : bd > 24 ? p.kit[2] : Math.random() < 0.25 ? p.kit[3] : p.kit[0]; if (w !== p.gun) { this.swap(p.id, w); b.gunT = T + rnd(2.5, 5); } }
      // Where to go: clean up when hurt, chase what was last seen, or roam towards someone.
      if (T > b.goalT || !b.f || (b.f[cellAt(p.x, p.z)] ?? 9) < 2) {
        b.goalT = T + rnd(3, 6); let g = null;
        if (p.hp < 55) { let n = 40; m.items.forEach((it, i) => { const d = Math.hypot(it.x - p.x, it.z - p.z); if (this.items[i] <= T && d < n) { n = d; g = [it.x, it.z]; } }); }
        if (!g && b.last && !b.see) { g = b.last; b.last = null; }
        if (!g) { const f = this.foes(p), q = f[Math.floor(Math.random() * f.length)]; g = q && Math.random() < 0.75 ? [q.x + rnd(-6, 6), q.z + rnd(-6, 6)] : [rnd(-HALF + 2, HALF - 2), rnd(-HALF + 2, HALF - 2)]; }
        const k = cellAt(...g); if (k >= 0 && m.next[k].length && !m.wall[k]) this.field(b, g[0], g[1]);
      }
      if (Math.hypot(p.x - b.lx, p.z - b.lz) < 0.12) { if (++b.stuck > 5) { b.stuck = 0; b.goalT = 0; b.side = -b.side; b.hop = true; } } else b.stuck = 0; b.lx = p.x; b.lz = p.z;
    }
    const q = b.see ? this.get(b.tgt) : null; let wx = 0, wz = 0, jump = false, yaw = p.yaw, pitch = 0;
    const cell = cellAt(p.x, p.z);
    let way = null; if (b.f && cell >= 0) { let n = b.f[cell] < 0 ? 999 : b.f[cell]; for (const k of m.next[cell]) if (b.f[k] >= 0 && b.f[k] < n) { n = b.f[k]; way = k; } }
    if (way !== null) {
      const i = way % N, j = (way - i) / N, tx = (i + 0.5) * C - HALF, tz = (j + 0.5) * C - HALF, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1; wx = dx / d; wz = dz / d; yaw = Math.atan2(wx, -wz);
      if (height(m, p.x + wx * 0.9, p.z + wz * 0.9) > p.y + STEP) jump = true;
    }
    if (q && !q.dead) {
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, g = GUNS[p.gun], kind = g.kind, want = { mid: 12, near: 5, far: 26, lob: 13 }[kind];
      if (T > b.errT) { const e = [0.095, 0.05, 0.026][lv] * (kind === 'far' ? 0.7 : 1); b.errT = T + rnd(0.25, 0.55); b.ex = rnd(-e, e); b.ey = rnd(-e, e) * 0.7; }
      yaw = Math.atan2(dx, -dz) + b.ex; const rise = q.y + (kind === 'lob' ? 0.4 : q.low ? 0.7 : 1.15) - p.y - EYE; pitch = Math.atan2(rise, d) + b.ey + (p.gun === 3 ? d * 0.011 - 0.05 : 0);
      if (T > b.sideT) { b.sideT = T + rnd(0.4, 1.3); if (Math.random() < 0.65) b.side = -b.side; }
      const fx = dx / d, fz = dz / d, ahead = d > want + 3 ? 0.8 : d < want - 3 ? -0.7 : 0, s = b.side * (lv ? 0.85 : 0.5); let ax = fx * ahead - fz * s, az = fz * ahead + fx * s; const l = Math.hypot(ax, az);
      if (l > 1) { ax /= l; az /= l; } if (d < 30) { if (height(m, p.x + ax * 0.8, p.z + az * 0.8) <= p.y + STEP) { wx = ax; wz = az; jump = false; } else b.side = -b.side; }
      if (lv === 2 && p.ground && d < 14 && Math.random() < 0.008) jump = true;
      const off = Math.hypot(near(yaw, p.yaw), pitch - p.pitch);
      if (T > b.react && off < (kind === 'near' ? 0.12 : 0.07) && T >= p.next && !p.load && d < g.range * (kind === 'near' ? 0.55 : 1) && (kind !== 'lob' || d > 4)) {
        if (g.auto && T > b.fireT + 1.1) b.fireT = T + rnd(0.15, 0.5) * (3 - lv);   // short bursts, with pauses
        if (!g.auto || T > b.fireT) this.botFire(p);
      }
    } else if (b.alert && T - b.alertT < 1.2) { const a = this.get(b.alert); if (a) yaw = Math.atan2(a.x - p.x, -(a.z - p.z)); }
    if (b.hop) { jump = true; b.hop = false; }
    if (p.ammo[p.gun] <= 0 || (!q && p.ammo[p.gun] < GUNS[p.gun].clip * 0.5)) this.reload(p.id);
    const turn = [4.5, 7.5, 12][lv] * dt, dy = near(yaw, p.yaw); p.yaw += Math.max(-turn, Math.min(turn, dy * Math.min(1, dt * 14))); p.pitch += Math.max(-turn, Math.min(turn, (pitch - p.pitch) * Math.min(1, dt * 14)));
    walk(m, p, wx, wz, jump, dt, SPEED * [0.76, 0.9, 1][lv] * GUNS[p.gun].run * (q || lv === 0 ? 1 : 1.2));
  }
  botFire(p) {
    const g = GUNS[p.gun], o = [p.x, p.y + EYE, p.z], hits = new Map();
    for (let i = 0; i < g.pellets; i++) { const h = this.trace(p, o, p.yaw + rnd(-1, 1) * g.spread * (g.zoom ? 0.3 : 1), p.pitch + rnd(-1, 1) * g.spread * (g.zoom ? 0.3 : 1), g.range); if (h.id) { const e = hits.get(h.id) || [h.id, 0, 0]; e[1]++; if (h.head) e[2]++; hits.set(h.id, e); } }
    this.fire(p.id, { o, a: p.yaw, b: p.pitch, h: [...hits.values()] }); if (!g.auto) p.next += rnd(0.1, 0.5) * (2 - this.opts.level);
  }
  // The first thing a shot meets: a person or the map. at(q) gives where each person appears to be.
  trace(p, o, a, b, range, at = (q) => q) {
    const d = aimDir(a, b), w = cast(this.map, o, d, range); let t = w.t, id = 0, head = false;
    for (const q of this.players) { if (q === p || q.dead || (this.teams && q.team === p.team)) continue; const s = at(q); if (!s) continue; const h = hitBody(o, d, s.x, s.y, s.z, 0, s.low); if (h && h.t < t) { t = h.t; id = q.id; head = h.head; } }
    return { t, id, head, n: id ? null : w.n, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] };
  }

  snap() { return { t: r3(this.t), l: Math.ceil(this.left), s: this.score, w: this.wait > 0 ? r2(this.wait) : 0, i: this.items.map((x) => (x > this.t ? 1 : 0)).join(''), p: this.players.map((p) => [p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), Math.ceil(p.hp), p.sh, p.gun, p.dead ? 1 : 0, p.low ? 1 : 0, this.t < p.safe ? 1 : 0, p.step, p.splats]) }; }
  apply(s) {
    this.t = s.t; this.left = s.l; this.score = s.s; this.wait = s.w; this.items = [...s.i].map((x) => (x === '1' ? 1e9 : 0));
    for (const a of s.p) { const p = this.get(a[0]); if (!p) continue; [, p.x, p.y, p.z, p.yaw, p.pitch, p.hp, p.sh, p.gun, p.dead, p.low, p.shield, p.step, p.splats] = a; }
  }
  roster() { return this.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, col: p.col, splats: p.splats, outs: p.outs, best: p.best, dmg: p.dmg, step: p.step, life: p.life, look: p.look })); }
}
const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;
