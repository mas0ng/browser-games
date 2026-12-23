// Car Soccer rules and physics, shared by the page and the party server. Fixed 60 steps a second.
// The pitch is a smooth shell: floor, walls and ceiling joined by curves, so cars can drive up and around it.
// Sizes, speeds and gravity keep the proportions of a real car-and-ball arena: a big pitch, floaty air time, fast boost.
export const TPS = 60, DT = 1 / TPS, L = 90, W = 70, H = 36, GW = 17, GH = 12.6, GD = 15, BR = 1.85, FIL = 5.2, RC = 22;
export const MAX_CARS = 6, HALF = [1.22, 0.38, 0.86], LIFT = 0.12, RIDE = 0.42, BOOST_MAX = 100;
// The last two keys roll left and right in the air. On the ground they slide, like D.
export const K = { F: 1, B: 2, L: 4, R: 8, J: 16, N: 32, D: 64, Q: 128, E: 256 };
const SLIDE = K.D | K.Q | K.E;
// After a goal: a moment to celebrate, then a replay of the last few seconds.
export const GOAL_T = 330, REPLAY_T = 230;
const GRAV = 13.2, VDRIVE = 28.6, VMAX = 46.7, FAST = 44, BALL_MAX = 110, PUSH = 20.2;
export const SUPER = FAST;
export const PADS = [];
for (const [x, z] of [[0, 61], [72, 52], [72, -52], [0, -61], [-72, 52], [-72, -52]]) PADS.push({ x, z, big: true });
for (const [x, z] of [[75, 0], [74, 31], [58, 17], [48, 0], [42, 61], [40, 32], [18, 38], [19, 0], [0, 20]]) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!PADS.some((p) => p.x === x * a && p.z === z * b)) PADS.push({ x: x * a || 0, z: z * b || 0, big: false });
const BOTS = ['Turbo', 'Clutch', 'Skidmark', 'Diesel', 'Nitro', 'Sprocket', 'Bumper', 'Gasket', 'Dash', 'Rusty', 'Piston', 'Wheelie'];
const KICK = [[[-46, -36], [-46, 36], [-82, 0]], [[-68, 5], [-68, -5], [-82, 0]], [[-82, 0], [-46, 36], [-46, -36]], [[-46, 36], [-68, -5], [-82, 0]]];
const BACK = [[-78, 40], [-78, -40], [-82, 24]];
// How tightly a car turns at each speed: sharp when slow, wide when fast.
const CURVE = [[0, 0.34], [10, 0.196], [20, 0.116], [30.5, 0.068], [35.5, 0.054], [46.7, 0.043]];
function curve(v) { for (let i = 1; i < CURVE.length; i++) if (v < CURVE[i][0]) { const [a, x] = CURVE[i - 1], [b, y] = CURVE[i]; return x + (y - x) * (v - a) / (b - a); } return 0.043; }

// Distance from a point inside the arena to its nearest surface.
function room(x, y, z) {
  const ax = Math.abs(x) - (L - RC), az = Math.abs(z) - (W - RC);
  const w = RC - (Math.hypot(ax > 0 ? ax : 0, az > 0 ? az : 0) + Math.min(Math.max(ax, az), 0)), h = Math.min(y, H - y);
  return w < FIL && h < FIL ? FIL - Math.hypot(FIL - w, FIL - h) : Math.min(w, h);
}
export function dist(x, y, z) {
  const a = room(x, y, z), ex = Math.abs(x);
  if (ex < L - 7) return a;
  return Math.max(a, Math.min(ex - (L - 7), L + GD - ex, GW - Math.abs(z), y, GH - y));
}
const N = [0, 1, 0];
export function normal(x, y, z) {
  const e = 0.04;
  let a = dist(x + e, y, z) - dist(x - e, y, z), b = dist(x, y + e, z) - dist(x, y - e, z), c = dist(x, y, z + e) - dist(x, y, z - e);
  const n = Math.hypot(a, b, c);
  if (n < 1e-6) { a = 0; b = 1; c = 0; } else { a /= n; b /= n; c /= n; }
  N[0] = a; N[1] = b; N[2] = c;
  return N;
}

// ---------- turning: each car holds its forward (f) and up (u) directions; right is f x u
const norm = (v) => { const n = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= n; v[1] /= n; v[2] /= n; return v; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function spin(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v);
  v[0] = v[0] * c + x[0] * s + k[0] * d; v[1] = v[1] * c + x[1] * s + k[1] * d; v[2] = v[2] * c + x[2] * s + k[2] * d;
}
function square(c) { norm(c.f); const d = dot(c.f, c.u); for (let i = 0; i < 3; i++) c.u[i] -= c.f[i] * d; norm(c.u); }
function leanTo(c, n, k) {
  const ax = cross(c.u, n), s = Math.hypot(...ax), d = dot(c.u, n);
  if (s < 1e-4) { if (d < 0) spin(c.u, c.f, 0.2); return; }
  const a = Math.atan2(s, d) * k; norm(ax);
  spin(c.f, ax, a); spin(c.u, ax, a);
}

function moveBall(b, dt) {
  b.v[1] -= GRAV * dt;
  const drag = 1 - 0.03 * dt, sp = Math.hypot(b.v[0], b.v[1], b.v[2]), k = sp > BALL_MAX ? BALL_MAX / sp : drag;
  for (let i = 0; i < 3; i++) { b.v[i] *= k; b.p[i] += b.v[i] * dt; }
  const d = dist(b.p[0], b.p[1], b.p[2]);
  if (d >= BR) return 0;
  const n = normal(b.p[0], b.p[1], b.p[2]), vn = dot(b.v, n);
  for (let i = 0; i < 3; i++) b.p[i] += n[i] * (BR - d);
  if (vn < 0) {
    const e = vn < -1 ? 0.6 : 0;
    for (let i = 0; i < 3; i++) b.v[i] -= n[i] * vn * (1 + e);
    const f = 1 - Math.min(0.05, 0.28 * dt + (vn < -2 ? 0.03 : 0));
    for (let i = 0; i < 3; i++) b.v[i] *= f;
    const w = cross(n, b.v);
    for (let i = 0; i < 3; i++) b.w[i] = w[i] / BR;
  }
  return Math.max(0, -vn);
}

export function cleanOpts(o) {
  return { size: [1, 2, 3].includes(o.size) ? o.size : 2, mins: [2, 3, 5].includes(o.mins) ? o.mins : 3, level: [0, 1, 2].includes(o.level) ? o.level : 1, bots: o.bots !== false };
}

export class Sim {
  constructor(opts = {}) {
    this.opts = cleanOpts(opts);
    this.practice = !!opts.practice;
    this.cars = []; this.tick = 0; this.score = [0, 0]; this.time = this.opts.mins * 60 * TPS; this.extra = false;
    this.phase = 'count'; this.pt = 180; this.kick = 0; this.over = false; this.ev = []; this.last = 0; this.prev = 0; this.aim = null; this.scorer = 0;
    this.ball = { p: [0, BR, 0], v: [0, 0, 0], w: [0, 0, 0] };
    this.pads = PADS.map(() => 0);
  }
  add(id, name, team, { bot = false, look = 0 } = {}) {
    const c = { id, name, team, bot, look, p: [0, RIDE, 0], v: [0, 0, 0], f: [1, 0, 0], u: [0, 1, 0], w: [0, 0, 0], boost: 33, inp: 0, was: 0, ground: true, jt: 99, jumps: 0, flip: 0, fx: [0, 0, 1], dead: 0, goals: 0, saves: 0, shots: 0, assists: 0, slow: 0, back: 0, q: [], ack: 0 };
    this.cars.push(c);
    return c;
  }
  car(id) { return this.cars.find((c) => c.id === id); }
  remove(id) { this.cars = this.cars.filter((c) => c.id !== id); }
  fillBots(nextId) {
    for (let t = 0; t < 2; t++) {
      const mine = this.cars.filter((c) => c.team === t), want = this.opts.bots ? this.opts.size : 0;
      for (let n = mine.length; n < want; n++) {
        const used = new Set(this.cars.map((c) => c.name)), free = BOTS.filter((b) => !used.has(b));
        this.add(nextId(), free[Math.floor(Math.random() * free.length)] || 'Bot', t, { bot: true, look: Math.floor(Math.random() * 4) + 10 * Math.floor(Math.random() * 6) });
      }
    }
  }
  spot(c, i, set) {
    const [x, z] = set < 0 ? BACK[i % 3] : KICK[set % KICK.length][i % 3], s = c.team ? -1 : 1;
    c.p = [x * s, RIDE, z * s]; c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.f = norm([-x * s, 0, -z * s]); c.u = [0, 1, 0]; c.flip = 0; c.jumps = 0; c.jt = 99; c.dead = 0; c.slow = c.back = 0; c.fly = null; c.dash = 0;
  }
  kickoff() {
    const set = this.kick++, n = [0, 0];
    for (const c of this.cars) { this.spot(c, n[c.team]++, set); c.boost = this.practice ? 100 : 33; }
    this.ball = { p: [0, BR, 0], v: [0, 0, 0], w: [0, 0, 0] };
    this.pads.fill(0); this.phase = 'count'; this.pt = this.practice ? 30 : 180; this.last = this.prev = 0; this.aim = null;
  }
  // One step. Events (hits, goals, boosts picked up) collect in this.ev for sounds and effects.
  step(think = true) {
    this.tick++;
    if (this.phase === 'count') { if (--this.pt <= 0) { this.phase = 'play'; this.ev.push(['go']); } else return; }
    else if (this.phase === 'goal') { if (--this.pt <= 0) { if (this.extra || (this.time <= 0 && this.score[0] !== this.score[1])) return this.finish(); this.kickoff(); return; } }
    else if (this.phase === 'over') return;
    if (think) for (const c of this.cars) if (c.bot && !c.dead) this.think(c);
    for (const c of this.cars) this.moveCar(c);
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) this.bump(this.cars[i], this.cars[j]);
    // The ball moves in two halves, so a fast one can't skip through a car.
    const b = this.ball;
    let hit = 0;
    for (let i = 0; i < 2; i++) {
      hit = Math.max(hit, moveBall(b, DT / 2));
      if (this.phase === 'play' || this.practice) for (const c of this.cars) if (!c.dead) this.touch(c);
    }
    if (hit > 5) this.ev.push(['wall', hit]);
    for (let i = 0; i < PADS.length; i++) {
      if (this.pads[i] > 0) { this.pads[i]--; continue; }
      for (const c of this.cars) {
        if (c.dead || c.p[1] > 2.4 || c.boost >= 100) continue;
        const dx = c.p[0] - PADS[i].x, dz = c.p[2] - PADS[i].z, r = PADS[i].big ? 2.7 : 2;
        if (dx * dx + dz * dz > r * r) continue;
        c.boost = Math.min(100, c.boost + (PADS[i].big ? 100 : 12)); this.pads[i] = (PADS[i].big ? 10 : 4) * TPS;
        this.ev.push(['pad', c.id, i]); break;
      }
    }
    if (this.phase !== 'play') return;
    if (Math.abs(b.p[0]) > L + BR * 0.7) return this.goal(b.p[0] > 0 ? 0 : 1);
    if (this.practice) return;
    if (!this.extra && --this.time <= 0) {
      this.time = 0;
      // The clock running out doesn't stop play until the ball touches the ground.
      if (b.p[1] < BR + 0.3) {
        if (this.score[0] !== this.score[1]) this.finish();
        else { this.extra = true; this.ev.push(['extra']); this.kickoff(); }
      }
    }
  }
  goal(team) {
    const by = this.car(this.last), other = this.car(this.prev);
    this.score[team]++;
    this.scorer = by && by.team === team ? by.id : other && other.team === team ? other.id : 0;
    const s = this.car(this.scorer);
    if (s) s.goals++;
    if (s && other && other !== s && other.team === team) other.assists++;
    this.ev.push(['goal', team, this.scorer, Math.round(Math.hypot(...this.ball.v) * 3.6)]);
    this.phase = 'goal'; this.pt = this.practice ? 60 : GOAL_T;
    const p = this.ball.p;
    for (const c of this.cars) {
      const d = [c.p[0] - p[0], c.p[1] - p[1] + 2, c.p[2] - p[2]], n = Math.hypot(...d);
      if (n < 34) { norm(d); const k = (34 - n) * 0.9; for (let i = 0; i < 3; i++) c.v[i] += d[i] * k; c.jt = 0; c.ground = false; c.fly = null; }
    }
    this.ball = { p: [0, -40, 0], v: [0, 0, 0], w: [0, 0, 0] };
  }
  finish() { this.phase = 'over'; this.over = true; this.ev.push(['over', this.score[0] > this.score[1] ? 0 : 1]); }

  moveCar(c) {
    if (c.dead > 0) { if (--c.dead === 0) { const n = this.cars.filter((o) => o.team === c.team).indexOf(c); this.spot(c, n, -1); c.boost = 33; } return; }
    const inp = c.inp, edge = (inp & K.J) && !(c.was & K.J), fwd = (inp & K.F ? 1 : 0) - (inp & K.B ? 1 : 0), side = (inp & K.R ? 1 : 0) - (inp & K.L ? 1 : 0), slide = inp & SLIDE;
    c.was = inp; c.jt++;
    const p = c.p, v = c.v, d = dist(p[0], p[1], p[2]), n = normal(p[0], p[1], p[2]).slice(), facing = dot(c.u, n), sp0 = Math.hypot(v[0], v[1], v[2]);
    c.ground = c.jt > 7 && !c.flip && d < RIDE + 0.32 && facing > 0.45 && !(n[1] < -0.6 && sp0 < 12);
    c.burn = (inp & K.N) && c.boost > 0 ? 1 : 0;
    v[1] -= GRAV * DT;
    if (c.ground) {
      c.jumps = 0;
      leanTo(c, n, 0.3); square(c);
      const vn = dot(v, n);
      if (d < RIDE) { for (let i = 0; i < 3; i++) p[i] += n[i] * (RIDE - d); }
      const hold = vn < 0 ? vn : Math.min(vn, 0.9);     // stay on the surface through curves
      for (let i = 0; i < 3; i++) v[i] -= n[i] * (hold + (d > RIDE ? 6.6 * DT : 0));
      const r = cross(c.f, c.u), vf = dot(v, c.f), vr = dot(v, r), s = Math.abs(vf), go = c.burn ? 1 : fwd;
      let a = 0;
      if (go) a = vf * go < -0.5 ? 71 * go : s < VDRIVE ? 32.5 * (1 - s / VDRIVE * 0.9) * go : 0;
      else a = -Math.sign(vf) * Math.min(s / DT, 10.6);
      // Tyres stop sideways movement quickly, or let it run when sliding. Some of it turns into speed the new way.
      const grip = (1 - Math.exp(-(slide ? 1.7 : 11) * DT)) * vr, left = vr - grip, keep = s < 2 ? 0 : (vr * vr - left * left) / (2 * s) * (slide ? 0.35 : 0.8) * Math.sign(vf);
      for (let i = 0; i < 3; i++) v[i] += c.f[i] * (a * DT + keep) - r[i] * grip;
      // Turning has a little weight: the car leans into it and out of it.
      const want = -side * Math.sign(vf || 1) * (slide ? Math.min(3.6, 0.6 + s * curve(s) * 1.75) * Math.min(1, s / 6) : s * curve(s)), yr = dot(c.w, c.u), y2 = yr + (want - yr) * (1 - Math.exp(-(slide ? 7 : 15) * DT));
      for (let i = 0; i < 3; i++) c.w[i] = c.u[i] * y2;
      if (Math.abs(y2) > 1e-4) spin(c.f, c.u, y2 * DT);
      if (edge) { for (let i = 0; i < 3; i++) v[i] += c.u[i] * 5.95; c.jt = 0; c.jumps = 1; c.ground = false; c.w = [0, 0, 0]; this.ev.push(['jump', c.id]); }
    } else {
      const r = cross(c.f, c.u);
      // Holding jump goes higher.
      if (c.jumps === 1 && c.jt < 12 && (inp & K.J) && !edge) for (let i = 0; i < 3; i++) v[i] += c.u[i] * 29.6 * DT;
      if (c.flip > 0) {
        const at = 39 - c.flip--;
        // Pulling the other way stops the tumble early (fx[1] remembers which way it started).
        if (!(at > 6 && c.fx[1] && fwd === -c.fx[1])) { const ax = [c.fx[0], 0, c.fx[2]]; spin(c.f, ax, Math.PI * 2 / 39); spin(c.u, ax, Math.PI * 2 / 39); }
        if (at > 8 && at < 14) v[1] *= 0.6;
      } else {
        const roll = (inp & K.E ? 1 : 0) - (inp & K.Q ? 1 : 0) || (inp & K.D ? side : 0), yaw = inp & K.D ? 0 : side;
        let wr = dot(c.w, r), wu = dot(c.w, c.u), wf = dot(c.w, c.f);
        wr += (-fwd * 12.5 - wr * 2.8 * (1 - Math.abs(fwd))) * DT; wu += (-yaw * 9.1 - wu * 2 * (1 - Math.abs(yaw))) * DT; wf += (roll * 26 - wf * 4.5) * DT;
        if (!fwd && !yaw && !roll) { wr *= 1 - 2.5 * DT; wu *= 1 - 2.5 * DT; }
        const m = Math.hypot(wr, wu, wf), k = m > 5.5 ? 5.5 / m : 1;
        for (let i = 0; i < 3; i++) c.w[i] = (r[i] * wr + c.u[i] * wu + c.f[i] * wf) * k;
        const s = Math.hypot(c.w[0], c.w[1], c.w[2]);
        if (s > 1e-3) { const ax = [c.w[0] / s, c.w[1] / s, c.w[2] / s]; spin(c.f, ax, s * DT); spin(c.u, ax, s * DT); }
        if (!fwd && !side && !roll && !c.burn && d < 4.5 && c.jt > 12) leanTo(c, n, 0.05);   // helps the wheels find the ground just before landing
        for (let i = 0; i < 3; i++) v[i] += c.f[i] * fwd * 1.3 * DT;
      }
      if (edge && c.jumps < 2 && c.jt < 87 + (c.jumps ? 0 : 1e9)) {
        c.jumps = 2; c.jt = Math.max(c.jt, 12);
        if (fwd || side) {
          const f = norm([c.f[0], 0, c.f[2]]), q = [-f[2], 0, f[0]], go = norm([f[0] * fwd + q[0] * side, 0, f[2] * fwd + q[2] * side]), k = 10.2 * (1 + (fwd < 0 ? 0.35 : side ? 0.3 : 0.05));
          v[0] += go[0] * k; v[2] += go[2] * k;
          const ax = norm([go[2], 0, -go[0]]); c.fx = [ax[0], fwd, ax[2]]; c.flip = 39; c.w = [0, 0, 0]; this.ev.push(['flip', c.id]);
        } else { for (let i = 0; i < 3; i++) v[i] += c.u[i] * 5.95; this.ev.push(['jump', c.id]); }
      }
      if (d < RIDE) {
        const vn = dot(v, n);
        for (let i = 0; i < 3; i++) p[i] += n[i] * (RIDE - d);
        if (vn < 0) for (let i = 0; i < 3; i++) v[i] -= n[i] * vn * 1.02;
        if (!c.flip || c.flip < 14) { c.flip = 0; leanTo(c, n, 0.16); for (let i = 0; i < 3; i++) c.w[i] *= 0.8; }
      }
      square(c);
    }
    if (c.burn) { for (let i = 0; i < 3; i++) v[i] += c.f[i] * PUSH * DT; if (!this.practice) c.boost = Math.max(0, c.boost - 33.3 * DT); }
    const sp = Math.hypot(v[0], v[1], v[2]);
    if (sp > VMAX) for (let i = 0; i < 3; i++) v[i] *= VMAX / sp;
    for (let i = 0; i < 3; i++) p[i] += v[i] * DT;
  }

  touch(c) {
    const b = this.ball, r = cross(c.f, c.u), o = [0, 1, 2].map((i) => b.p[i] - c.p[i] - c.u[i] * LIFT);
    if (dot(o, o) > 12) return;
    const lx = dot(o, c.f), ly = dot(o, c.u), lz = dot(o, r), cl = (x, h) => (x < -h ? -h : x > h ? h : x);
    const qx = cl(lx, HALF[0]), qy = cl(ly, HALF[1]), qz = cl(lz, HALF[2]), dx = lx - qx, dy = ly - qy, dz = lz - qz, dd = Math.hypot(dx, dy, dz);
    if (dd >= BR) return;
    const n = dd > 1e-4 ? [0, 1, 2].map((i) => (c.f[i] * dx + c.u[i] * dy + r[i] * dz) / dd) : norm(o.slice());
    const rel = [b.v[0] - c.v[0], b.v[1] - c.v[1], b.v[2] - c.v[2]], vn = dot(rel, n), sp = Math.hypot(...rel);
    for (let i = 0; i < 3; i++) b.p[i] += n[i] * (BR - dd);
    if (vn < 0) {
      const j = -1.05 * vn / (1 + 1 / 6);
      for (let i = 0; i < 3; i++) { b.v[i] += n[i] * j; c.v[i] -= n[i] * j / 6; }
      // An extra push away from the car, so hits feel strong and go where the car is pointed.
      const go = [o[0], o[1] * 0.38, o[2]], along = dot(go, c.f) * 0.35;
      for (let i = 0; i < 3; i++) go[i] -= c.f[i] * along;
      norm(go);
      const k = sp * (sp < 10 ? 0.62 : sp < 46 ? 0.62 - (sp - 10) * 0.0028 : 0.5);
      for (let i = 0; i < 3; i++) b.v[i] += go[i] * k;
      if (-vn > 1.5) {
        this.ev.push(['hit', c.id, -vn]);
        const own = c.team ? L : -L, danger = this.aim && this.aim.team !== c.team && this.tick - this.aim.t < 90;
        if (danger && Math.abs(b.p[0] - own) < 34) { c.saves++; this.ev.push(['save', c.id]); this.aim = null; }
        const to = -own, t = (to - b.p[0]) / (b.v[0] || 1e-6);
        if (t > 0 && t < 2.6 && Math.abs(b.p[2] + b.v[2] * t) < GW && b.p[1] + b.v[1] * t - 6.6 * t * t < GH) { if (!this.aim || this.aim.team !== c.team) { c.shots++; this.ev.push(['shot', c.id]); } this.aim = { team: c.team, t: this.tick }; }
      }
    }
    if (this.last !== c.id) { this.prev = this.last; this.last = c.id; }
  }
  bump(a, b) {
    if (a.dead || b.dead) return;
    const d = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], n = Math.hypot(...d);
    if (n > 1.95 || n < 1e-5) return;
    const va = Math.hypot(...a.v), vb = Math.hypot(...b.v);
    norm(d);
    if (a.team !== b.team && this.phase === 'play') {
      if (va > FAST && va > vb && dot(a.f, d) > 0.7) return this.wreck(b, a);
      if (vb > FAST && vb > va && dot(b.f, d) < -0.7) return this.wreck(a, b);
    }
    const vn = (b.v[0] - a.v[0]) * d[0] + (b.v[1] - a.v[1]) * d[1] + (b.v[2] - a.v[2]) * d[2], push = (1.95 - n) / 2;
    for (let i = 0; i < 3; i++) { a.p[i] -= d[i] * push; b.p[i] += d[i] * push; }
    if (vn < 0) { for (let i = 0; i < 3; i++) { a.v[i] += d[i] * vn * 0.75; b.v[i] -= d[i] * vn * 0.95; } if (vn < -4) this.ev.push(['bump', a.id, b.id]); }
  }
  wreck(c, by) { this.ev.push(['wreck', c.id, by.id, ...c.p.map((x) => Math.round(x * 10) / 10)]); c.dead = 150; c.v = [0, 0, 0]; c.p = [c.p[0], -30, c.p[2]]; c.inp = 0; }

  // ---------- bots
  forecast() {
    if (this.fc && this.tick - this.fcAt < 8) return this.fc;
    const b = { p: this.ball.p.slice(), v: this.ball.v.slice(), w: [0, 0, 0] }, out = [];
    for (let i = 0; i < 84; i++) { moveBall(b, 1 / 40); moveBall(b, 1 / 40); if (i % 2 === 1) out.push([b.p[0], b.p[1], b.p[2], (i + 1) / 20]); }
    this.fc = out; this.fcAt = this.tick;
    return out;
  }
  think(c) {
    const lv = this.opts.level, b = this.ball, s = c.team ? -1 : 1, every = [12, 5, 2][lv];
    if (c.fly) { if (this.soar(c)) return; c.fly = null; }
    if ((this.tick + c.id * 3) % every) return;
    let key = 0;
    const speed = Math.hypot(...c.v), dB = Math.hypot(b.p[0] - c.p[0], b.p[2] - c.p[2]), r = cross(c.f, c.u);
    const mates = this.cars.filter((o) => o.team === c.team && !o.dead);
    // The nearest car on the right side of the ball attacks; the others hang back, one of them close to goal.
    const need = (o) => Math.hypot(b.p[0] - o.p[0], b.p[2] - o.p[2]) + ((o.p[0] - b.p[0]) * s > 0 ? 28 : 0);
    const rank = mates.filter((o) => o !== c && need(o) < need(c)).length;
    const kickoff = Math.abs(b.p[0]) < 0.1 && Math.abs(b.p[2]) < 0.1 && b.p[1] < 2;
    let tx, tz, hurry = false, meet = null;
    if (rank === 0 && kickoff) { tx = -1.5 * s; tz = 0; hurry = lv > 0; }
    else if (rank === 0) {
      const top = [21, 28, 36][lv], reach = [3.1, 3.9, 4.6][lv];
      for (const q of this.forecast()) { if (q[1] > reach) continue; if (Math.hypot(q[0] - c.p[0], q[2] - c.p[2]) < 2.5 + q[3] * top) { meet = q; break; } }
      // Good bots go up for a high ball when they are lined up and have the boost.
      if (lv && c.ground && c.p[1] < 1 && c.boost > (lv === 2 ? 30 : 55) && Math.random() < (lv === 2 ? 0.25 : 0.05)) for (const q of this.forecast()) {
        if (q[1] < 5 || q[1] > (lv === 2 ? 17 : 10) || q[3] < 0.5 || q[3] > 2) continue;
        const ox = q[0] - c.p[0], oz = q[2] - c.p[2], n = Math.hypot(ox, oz), v = (c.v[0] * ox + c.v[2] * oz) / (n || 1);
        if ((c.f[0] * ox + c.f[2] * oz) / (n || 1) < 0.93 || (q[0] - c.p[0]) * s < 2 || n > (v + 6) * q[3] || n < (v - 7) * q[3]) continue;
        if (q[1] > 3 + q[3] * 8.5 || (meet && meet[3] < q[3] - 0.2)) continue;
        c.fly = { at: this.tick + Math.round(q[3] * TPS), p: [q[0] - 1.2 * s, q[1] - 0.7, q[2]], t: 0 }; c.inp = K.J; return;
      }
      meet = meet || this.forecast().at(-1);
      let ax = L * s - meet[0], az = -meet[2] * 0.9;
      if ((meet[0] * s) < -L * 0.55) { ax = s; az = Math.sign(meet[2] || 1) * 1.1; }     // near our own goal, just get it out to the side
      const n = Math.hypot(ax, az) || 1; ax /= n; az /= n;
      const err = [0.42, 0.15, 0.04][lv] * Math.sin(this.tick / 190 + c.id * 7);
      [ax, az] = [ax - az * err, az + ax * err];
      const ox = meet[0] - c.p[0], oz = meet[2] - c.p[2], away = Math.hypot(ox, oz), line = (ox * ax + oz * az) / (away || 1);
      const lead = line > 0.8 ? Math.min(1.6, away * 0.15) : Math.min(24, away * 0.55);
      tx = meet[0] - ax * lead; tz = meet[2] - az * lead;
      if (line < -0.1 && away < 26) { const w = oz * ax - ox * az > 0 ? 1 : -1; tx = meet[0] - ax * 14 + az * w * 10; tz = meet[2] - az * 14 - ax * w * 10; }   // go round it, not through it
      hurry = line > 0.7 || away > 34 || (b.p[0] * s < -L * 0.4 && lv > 0);
    } else {
      const back = rank === 1 ? 0.42 : 0.78;
      tx = b.p[0] * (1 - back) - L * s * back * 0.95; tz = b.p[2] * (1 - back) * 0.8 + (rank === 1 ? 0 : 6 * Math.sin(c.id));
      if (c.boost < 50) { let bd = 48; PADS.forEach((q, i) => { if (this.pads[i]) return; const dd = Math.hypot(q.x - c.p[0], q.z - c.p[2]) - (q.big ? 22 : 0); if (dd < bd && (q.x - b.p[0]) * s < 0) { bd = dd; tx = q.x; tz = q.z; } }); }
      if ((b.p[0] * s) < -L * 0.45) { tx = -(L - 3 - rank * 2) * s; tz = b.p[2] * 0.2; }
      hurry = (c.p[0] - tx) * s > 30;
    }
    if (Math.abs(tz) > GW - 2 || Math.abs(c.p[2]) > GW - 2) tx = Math.max(-L + 2, Math.min(L - 2, tx)); else tx = Math.max(-L - 6, Math.min(L + 6, tx));
    tz = Math.max(-W + 3, Math.min(W - 3, tz));
    // Inside a goal, come out through the mouth first.
    if (Math.abs(c.p[0]) > L - 1) { tz = Math.max(-GW + 3, Math.min(GW - 3, tz)); tx = Math.sign(c.p[0]) * (L - 12); }
    const dx = tx - c.p[0], dz = tz - c.p[2], far = Math.hypot(dx, dz), ang = Math.atan2(dx * r[0] + dz * r[2], dx * c.f[0] + dz * c.f[2]), aa = Math.abs(ang);
    if (speed < 2.5) c.slow += every; else c.slow = 0;
    if (c.slow > 60) { c.back = 45; c.slow = 0; }
    if (c.back > 0) { c.back -= every; c.inp = K.B | (ang > 0 ? K.L : K.R); return; }
    if (rank && far < 7) { c.inp = speed > 4 && dot(c.v, c.f) > 0 ? K.B : 0; return; }
    if (!c.ground) {
      // Second press: flip into the ball, or forwards for speed.
      if (c.jumps === 1 && c.jt > (c.dash ? 7 : 9) && lv > 0 && (c.dash || dB < 6.5)) { key |= (c.was & K.J ? 0 : K.J) | K.F | (c.dash ? 0 : ang > 0.4 ? K.R : ang < -0.4 ? K.L : 0); if (key & K.J) c.dash = 0; }
      c.inp = key; return;
    }
    c.dash = 0;
    if (ang > 0.05) key |= K.R; else if (ang < -0.05) key |= K.L;
    // Slide round when facing well away; ease off when the turn is tighter than the speed allows.
    const tight = 2 * Math.sin(Math.min(aa, 1.57)) / Math.max(far, 1), can = curve(speed);
    if (aa > 1.7 && speed > 12) key |= K.D;
    if (aa > 2.5 && far < 14 && speed < 10 && lv > 0) key = K.B | (ang > 0 ? K.L : K.R);
    else if (tight > can * 1.15 && speed > 13) { if (tight > can * 2 && speed > 20) key |= K.B; }
    else if (!(lv === 0 && speed > 20)) key |= K.F;
    if (hurry && aa < 0.25 && speed < 45 && lv > 0 && (lv === 2 || c.boost > 20 || kickoff)) key |= K.N;
    const above = b.p[1] - c.p[1], flat = c.p[1] < 1;
    if (flat && rank === 0 && dB < 6 && above > 2.2 && above < 6.5 && aa < 0.6 && !(c.was & K.J)) key |= K.J;
    else if (flat && rank === 0 && lv > 0 && dB > 3.6 && dB < 4 + speed * 0.13 && above < 2.4 && aa < 0.14 && speed > 14 && Math.random() < (lv === 2 ? 0.35 : 0.12)) key |= K.J;
    else if (flat && lv > 0 && far > 42 && aa < 0.08 && speed > 23 && speed < 36 && c.boost < 30 && Math.random() < 0.12) { key |= K.J; c.dash = 1; }
    c.inp = key;
  }
  // Flying at a point: aim the nose where it needs to push, then boost.
  soar(c) {
    const a = c.fly, t = (a.at - this.tick) / TPS; a.t++;
    if (t < -0.15 || c.boost <= 0 || (a.t > 20 && c.ground)) return false;
    if (a.t < 13) { c.inp = K.J | (a.t > 6 ? K.B : 0); return true; }
    const T = Math.max(t, 0.12), go = [0, 1, 2].map((i) => 2 * (a.p[i] - c.p[i] - c.v[i] * T) / (T * T)); go[1] += GRAV;
    const size = Math.hypot(...go), to = norm(go.slice()), r = cross(c.f, c.u), up = dot(to, c.u) - dot(c.w, r) * 0.28, right = dot(to, r) + dot(c.w, c.u) * 0.28, face = dot(to, c.f);
    c.inp = (up > 0.08 ? K.B : up < -0.08 ? K.F : 0) | (right > 0.08 ? K.R : right < -0.08 ? K.L : 0) | (face > 0.75 && size > 5 ? K.N : 0);
    return true;
  }

  // ---------- sending a match over the network
  snap() {
    const r = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;
    return { k: this.tick, ph: this.phase, pt: this.pt, tm: this.time, sc: this.score, xt: this.extra ? 1 : 0, b: [...this.ball.p.map(r), ...this.ball.v.map(r), ...this.ball.w.map(r)], pd: this.pads.map((x) => (x > 0 ? 1 : 0)).join(''),
      c: this.cars.map((c) => [c.id, ...c.p.map(r), ...c.v.map(r), ...c.f.map(r3), ...c.u.map(r3), ...c.w.map(r), Math.round(c.boost), c.inp, c.was, Math.min(c.jt, 200), c.jumps, c.flip, c.fx.map(r).join(), c.dead, c.ack]) };
  }
  load(s) {
    this.tick = s.k; this.phase = s.ph; this.pt = s.pt; this.time = s.tm; this.score = s.sc; this.extra = !!s.xt; this.over = s.ph === 'over';
    this.ball = { p: s.b.slice(0, 3), v: s.b.slice(3, 6), w: s.b.slice(6, 9) };
    this.pads = [...s.pd].map((x) => (x === '1' ? 999 : 0));
    for (const a of s.c) {
      const c = this.car(a[0]); if (!c) continue;
      c.p = a.slice(1, 4); c.v = a.slice(4, 7); c.f = a.slice(7, 10); c.u = a.slice(10, 13); c.w = a.slice(13, 16); square(c);
      [c.boost, c.inp, c.was, c.jt, c.jumps, c.flip] = a.slice(16, 22); c.fx = a[22].split(',').map(Number); c.dead = a[23]; c.ack = a[24];
    }
  }
  roster() { return this.cars.map((c) => ({ id: c.id, name: c.name, team: c.team, bot: c.bot, look: c.look, g: c.goals, s: c.saves, h: c.shots, a: c.assists })); }
}
