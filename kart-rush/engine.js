// Kart Rush's rules: driving, drifting, items, bots and race order. The browser and the party server run this same file.
import { TRACKS, GAP, build } from './tracks.js';
export { TRACKS, GAP, build };
export const TPS = 60, DT = 1 / 60, MAX = 8, TOP = 31, FAST = 43;
export const K = { F: 1, B: 2, L: 4, R: 8, D: 16, I: 32, V: 64 };   // V aims an item the other way
export const ITEMS = ['', 'Turbo', 'Triple turbo', 'Oil slick', 'Bouncer', 'Seeker', 'Shield', 'Storm', 'Comet'];
export const KARTS = [{ name: 'Dash', top: 1, acc: 1, turn: 1 }, { name: 'Rhino', top: 1.03, acc: 0.86, turn: 0.95 }, { name: 'Wasp', top: 0.975, acc: 1.18, turn: 1.06 }, { name: 'Vapor', top: 1.02, acc: 0.95, turn: 0.98 }, { name: 'Tubs', top: 0.99, acc: 1.08, turn: 1.02 }];
export const CHARGE = [0.75, 1.6, 2.6], KICK = [0.65, 1.15, 1.8], COUNT = 4 * TPS, POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const NAMES = ['Biscuit', 'Turnip', 'Zigzag', 'Pickle', 'Comet', 'Waffles', 'Dynamo', 'Noodle', 'Marble', 'Sprocket', 'Tango', 'Radish', 'Bumble', 'Jigsaw', 'Pepper', 'Moose'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }, r3 = (v) => Math.round(v * 1000) / 1000;
export function cleanOpts(o) { const n = (v, l, d) => (l.includes(v) ? v : d); return { track: n(o?.track, [-1, 0, 1, 2, 3], 0), laps: n(o?.laps, [2, 3, 5], 3), level: n(o?.level, [0, 1, 2], 1), bots: o?.bots !== false, items: o?.items !== false }; }

// Chance of each item by where you are: the leader gets defence, the back gets help.
const ODDS = { first: [0, 2, 0, 5, 4, 0, 4, 0, 0], mid: [0, 4, 2, 2, 4, 4, 2, 1, 0], last: [0, 2, 5, 0, 1, 4, 1, 3, 4] };
const KEYS = ['x', 'y', 'z', 'vy', 'h', 's', 'kx', 'kz', 'i', 'f', 'd', 'g', 'lap', 'dr', 'ch', 'bo', 'item', 'n', 'roll', 'sh', 'spin', 'slow', 'safe', 'star', 'coins', 'fin', 'air', 'tr', 'inp', 'pi', 'ack', 'st'];

export class Sim {
  constructor(opts = {}) {
    this.opts = cleanOpts(opts); if (this.opts.track < 0) this.opts.track = Math.floor(Math.random() * TRACKS.length); this.solo = !!opts.solo;
    this.T = build(this.opts.track); this.karts = []; this.t = -COUNT; this.shots = []; this.sid = 1; this.boxes = this.T.boxes.map(() => 0); this.coins = this.T.coins.map(() => 0); this.ev = []; this.over = false; this.endAt = 0; this.done = 0;
  }
  add(id, name, more = {}) {
    const k = { id, name, bot: false, look: 0, x: 0, y: 0, z: 0, vy: 0, h: 0, s: 0, kx: 0, kz: 0, i: 0, f: 0, d: 0, g: 0, lap: 0, dr: 0, ch: 0, bo: 0, item: 0, n: 0, roll: 0, sh: 0, spin: 0, slow: 0, safe: 0, star: 0, coins: 0, fin: 0, air: 0, tr: 0, inp: 0, pi: 0, ack: 0, st: 0, q: [], best: 0, lapT: 0, place: this.karts.length + 1, ai: null };
    for (const key of ['bot', 'look', 'best', 'place']) if (more[key] !== undefined) k[key] = more[key];
    this.karts.push(k); return k;
  }
  fillBots(nextId, total = MAX) { const used = new Set(this.karts.map((k) => k.name)), pool = NAMES.filter((n) => !used.has(n)).sort(() => Math.random() - 0.5); while (this.opts.bots && this.karts.length < total) this.add(nextId(), pool.pop() || 'Bot', { bot: true, look: Math.floor(Math.random() * KARTS.length) + 10 * Math.floor(Math.random() * 8) + 100 * Math.floor(Math.random() * 6) }); }
  car(id) { return this.karts.find((k) => k.id === id); }
  remove(id) { this.karts = this.karts.filter((k) => k.id !== id); }
  // Karts line up two by two behind the start. People start at the back when there are bots to pass.
  grid() {
    const T = this.T, order = this.karts.slice().sort((a, b) => b.bot - a.bot || Math.random() - 0.5);
    order.forEach((k, p) => this.spot(k, p)); this.rank();
  }
  spot(k, p) { const T = this.T, i = (T.N - 4 - Math.floor(p / 2) * 3 - (p % 2)) % T.N, d = p % 2 ? 3.2 : -3.2; Object.assign(k, { i, f: i, d, x: T.x[i] - T.tz[i] * d, z: T.z[i] + T.tx[i] * d, y: T.y[i], g: T.y[i], h: Math.atan2(T.tz[i], T.tx[i]), lap: 0, place: p + 1, s: 0 }); }
  prog(k) { return k.fin ? 1e7 - k.fin : k.lap * this.T.N + k.f; }
  rank() { const o = this.karts.slice().sort((a, b) => this.prog(b) - this.prog(a)); o.forEach((k, i) => { k.place = i + 1; }); return o; }

  // Where something is on the road: nearest sample near the last one, how far along it, and how far to the side.
  locate(o, from = 5, to = 7) {
    const T = this.T, N = T.N; let bd = 1e9, bi = o.i;
    for (let j = -from; j <= to; j++) { const a = (o.i + j + N) % N, dx = o.x - T.x[a], dz = o.z - T.z[a], q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = a; } }
    let u = ((o.x - T.x[bi]) * T.tx[bi] + (o.z - T.z[bi]) * T.tz[bi]) / GAP, a = bi; if (u < 0) { a = (bi + N - 1) % N; u += 1; } u = clamp(u, 0, 1);
    const b = (a + 1) % N, mix = (p) => p[a] + (p[b] - p[a]) * u, tx = mix(T.tx), tz = mix(T.tz), l = Math.hypot(tx, tz);
    o.i = bi; o.f = a + u; o.d = (-(o.x - mix(T.x)) * tz + (o.z - mix(T.z)) * tx) / l;
    return { g: mix(T.y), w: mix(T.w), tx: tx / l, tz: tz / l, slope: (T.y[b] - T.y[a]) / GAP };
  }
  hurt(k, why, by = 0, hard = 1) {
    if (k.star > 0 || k.safe > 0 || k.fin) return false;
    if (k.sh > 0) { k.sh = 0; k.safe = 0.6; this.ev.push(['block', k.id]); return false; }
    k.spin = 1.05 * hard; k.safe = k.spin + 1.4; k.dr = 0; k.ch = 0; k.bo = 0; k.s *= 0.35; const lost = Math.min(3, k.coins); k.coins -= lost; this.ev.push(['hurt', k.id, why, by, lost]); return true;
  }
  boost(k, time, why) { k.bo = Math.max(k.bo, time); if (why) this.ev.push(['boost', k.id, why]); }

  drive(k, go) {
    const T = this.T, C = KARTS[k.look % 10 % KARTS.length], inp = k.spin > 0 ? 0 : k.inp, tap = inp & ~k.pi, dt = DT; k.pi = k.inp;
    for (const t of ['bo', 'sh', 'spin', 'slow', 'safe', 'star']) if (k[t] > 0) k[t] = Math.max(0, k[t] - dt);
    let steer = (inp & K.R ? 1 : 0) - (inp & K.L ? 1 : 0); k.st += clamp(steer - k.st, -dt * 9, dt * 9);
    const off = Math.abs(k.d) > T.w[k.i] + 0.4 && !k.air, free = k.bo > 0 || k.star > 0;
    let top = TOP * C.top * (1 + Math.min(10, k.coins) * 0.004) * (k.ai ? k.ai.pace : 1); if (k.slow > 0) top *= 0.62; if (off && !free) top *= 0.56; const cruise = top; if (k.star > 0) top = FAST + 1; else if (k.bo > 0) top = Math.max(top, FAST);
    if (go) {
      const gas = inp & K.F, brake = inp & K.B;
      if (free) k.s += (top - k.s) * Math.min(1, dt * 5);
      else if (k.s > top) k.s -= (k.s - top) * dt * (off ? 3.2 : 1.5) + dt * 2;
      else if (gas) k.s = Math.min(top, k.s + (4 + 25 * C.acc * (1 - k.s / top)) * dt);
      else if (!brake) k.s -= Math.sign(k.s) * Math.min(Math.abs(k.s), 9 * dt);
      if (brake && !free && !(gas && k.dr)) k.s = k.s > 0 ? Math.max(gas ? 9 : 0, k.s - 42 * dt) : Math.max(-9, k.s - 16 * dt);
      if (k.spin > 0) k.s -= k.s * dt * 1.6;
      // Drifting: hop, lock into the turn, and let go for a boost that grows the longer you held it.
      if (inp & K.D && !k.dr && steer && k.s > 13 && !k.air && k.spin <= 0) { k.dr = steer; k.ch = 0; this.ev.push(['drift', k.id]); }
      if (tap & K.D && k.air && k.tr === 1) { k.tr = 2; this.ev.push(['trick', k.id]); }
      if (k.dr) {
        const lvl = this.charge(k);
        if (!(inp & K.D) || k.s < 11 || k.spin > 0) { if (lvl && k.spin <= 0 && !(inp & K.D)) this.boost(k, KICK[lvl - 1], 'drift' + lvl); k.dr = 0; k.ch = 0; }
        else if (!k.air) { k.ch += dt * (steer === k.dr ? 1.12 : steer ? 0.6 : 0.85); if (this.charge(k) > lvl) this.ev.push(['spark', k.id, lvl + 1]); }
      }
      const v = Math.abs(k.s), rate = (1.95 - 0.55 * clamp(v / TOP, 0, 1)) * clamp(v / 7, 0, 1) * C.turn * Math.sign(k.s || 1);
      k.h += (k.dr ? k.dr * (1.12 + 0.72 * k.st * k.dr) : k.st * rate) * dt * (k.air ? 0.35 : 1);
    }
    // The kart moves the way it points, plus whatever knocks and slides are pushing it.
    const grip = T.D.grip, slide = k.dr && !k.air ? -k.dr * k.s * (0.13 + (1 - grip) * 0.14) : grip < 1 && !k.air ? -k.st * k.s * (1 - grip) * 0.22 : 0, cx = Math.cos(k.h), cz = Math.sin(k.h), fade = Math.exp(-dt * (2.2 + 2.4 * grip));
    k.kx *= fade; k.kz *= fade; k.x += (cx * k.s - cz * slide + k.kx) * dt; k.z += (cz * k.s + cx * slide + k.kz) * dt;
    const was = k.i, L = this.locate(k), step = k.i - was; if (step < -T.N / 2) { k.lap++; this.ev.push(['line', k.id, k.lap]); } else if (step > T.N / 2) k.lap--;
    // Walls: keep the kart in, slow it by how square on it hit, and turn it along the wall.
    const lim = L.w + T.edge - 1.1;
    if (Math.abs(k.d) > lim) {
      const sd = Math.sign(k.d), nx = L.tz * sd, nz = -L.tx * sd, over = Math.abs(k.d) - lim; k.x += nx * over; k.z += nz * over; k.d = sd * lim;
      const into = -(cx * nx + cz * nz) * Math.sign(k.s || 1); if (into > 0.02) { const hit = into * Math.abs(k.s); k.s *= 1 - Math.min(0.5, into * 0.7) * (hit > 8 ? 1 : 0.12); k.kx += nx * Math.min(9, hit * 0.45); k.kz += nz * Math.min(9, hit * 0.45); const along = Math.atan2(L.tz, L.tx), dir = Math.cos(k.h - along) >= 0 ? along : along + Math.PI; k.h += clamp(wrap(dir - k.h), -1, 1) * 0.1; if (hit > 8) { this.ev.push(['wall', k.id, Math.round(hit)]); if (hit > 16) { k.dr = 0; k.ch = 0; } } }
    }
    // Height: follow the road, but fly when it drops away faster than the kart falls.
    const climb = clamp((L.g - k.g) / dt, -60, 20); k.g = L.g;
    if (!k.air) { if (climb < k.vy - 1.6 && k.vy > 2.2) { k.air = 1; k.tr = k.vy > 4 ? 1 : 0; k.y += k.vy * dt; } else { k.y = L.g; k.vy = clamp(climb, -14, 14); if (go) k.s -= L.slope * 7 * dt; } }
    if (k.air) { k.vy -= 30 * dt; k.y += k.vy * dt; if (k.y <= L.g) { k.y = L.g; k.air = 0; k.vy = 0; this.ev.push(['land', k.id]); if (k.tr === 2) this.boost(k, 0.7, 'trick'); k.tr = 0; } }
    return { tap, cruise, along: Math.cos(k.h - Math.atan2(L.tz, L.tx)) };
  }
  charge(k) { return k.ch >= CHARGE[2] ? 3 : k.ch >= CHARGE[1] ? 2 : k.ch >= CHARGE[0] ? 1 : 0; }

  // full is false when a party page is only guessing ahead: it drives, but leaves boxes, hits and order to the server.
  step(full = true) {
    if (this.over) return; this.t++; const go = this.t >= 0, T = this.T; if (this.t === 0) this.ev.push(['go']);
    for (const k of this.karts) {
      if (full && (k.bot || k.fin)) this.think(k);
      // Holding forwards in the right part of the countdown gives a flying start; too early and the wheels spin.
      if (this.t < 0) { k.pi = k.inp; k.st += clamp((k.inp & K.R ? 1 : 0) - (k.inp & K.L ? 1 : 0) - k.st, -0.15, 0.15); if (k.inp & K.F) k.ch += DT; else k.ch = 0; continue; }
      if (this.t === 0) { const c = k.ch; k.ch = 0; k.lapT = 0; if (c > 0.25 && c < 1.15) { k.bo = c < 0.75 ? 1.3 : 0.8; k.s = 14; this.ev.push(['boost', k.id, 'start']); } else if (c > 2.4) { k.slow = 0.9; this.ev.push(['stall', k.id]); } }
      const { tap } = this.drive(k, go);
      for (const b of T.boosts) if (!k.air && Math.abs(k.i - b.i) < 3 && (k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 8.5) { if (k.bo < 0.95) this.ev.push(['boost', k.id, 'pad']); k.bo = Math.max(k.bo, 1.05); }
      if (full && go) this.pickups(k, tap);
      if (full && k.lap > this.opts.laps && !k.fin) this.finish(k);
    }
    this.bumps(full); this.fly(full);
    if (!full) return;
    for (const a of [this.boxes, this.coins]) for (let i = 0; i < a.length; i++) if (a[i] > 0) a[i]--;
    if (this.t % 6 === 0) this.rank();
    if (go) { const left = this.karts.filter((k) => !k.fin), people = left.filter((k) => !k.bot); if (!left.length || (this.done && !people.length && !this.endAt)) this.endAt ||= this.t + 90; if (this.done && !this.endAt && !this.solo) this.endAt = this.t + 40 * TPS; if (this.endAt && (this.t >= this.endAt || (!people.length && this.t >= this.endAt - 38 * TPS && this.endAt - this.t > 90))) this.stop(); if (this.t > 12 * 60 * TPS) this.stop(); }
  }
  finish(k) { k.fin = ++this.done + this.t * 10; k.time = this.t / TPS; k.item = 0; k.n = 0; k.roll = 0; k.ai ||= this.mind(k); this.ev.push(['finish', k.id, this.done, Math.round(k.time * 1000) / 1000]); }
  // Anyone still driving is given a time from how far they have left at the speed they were going.
  stop() { const o = this.rank(); for (const k of o) if (!k.time) { const p = Math.max(20, k.lap * this.T.N - this.T.N + k.f), all = this.opts.laps * this.T.N; k.time = this.t / TPS * Math.max(1.004, all / p); k.guess = true; } let last = 0; for (const k of o) { if (k.guess && k.time <= last) k.time = last + 0.2 + Math.random() * 0.8; last = k.time; } this.over = true; this.ev.push(['over']); }

  pickups(k, tap) {
    const T = this.T;
    if (!k.fin) {
      if (this.opts.items) T.boxes.forEach((b, i) => { if (!this.boxes[i] && Math.abs(k.i - b.i) < 4 && (k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 4.6 && k.y < b.y + 2) { this.boxes[i] = 4 * TPS; this.ev.push(['box', k.id, i]); if (!k.item && !k.roll) k.roll = 1.1; } });
      T.coins.forEach((c, i) => { if (!this.coins[i] && Math.abs(k.i - c.i) < 4 && (k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 3.6 && k.y < c.y + 2) { this.coins[i] = 9 * TPS; k.coins++; this.ev.push(['coin', k.id, i]); } });
    }
    if (k.roll > 0 && (k.roll -= DT) <= 0) { k.roll = 0; k.item = this.deal(k); k.n = k.item === 2 ? 3 : 1; this.ev.push(['got', k.id, k.item]); }
    if (tap & K.I && k.item && k.spin <= 0) this.use(k);
  }
  deal(k) {
    const n = this.karts.length, p = n < 2 ? 0.5 : (k.place - 1) / (n - 1), odds = n < 2 ? [0, 5, 3, 0, 0, 0, 0, 0, 1] : p < 0.01 ? ODDS.first : p > 0.68 ? ODDS.last : ODDS.mid; let r = Math.random() * odds.reduce((a, b) => a + b, 0);
    for (let i = 1; i < odds.length; i++) if ((r -= odds[i]) < 0) return i; return 1;
  }
  use(k) {
    const it = k.item, back = k.inp & K.V, cx = Math.cos(k.h), cz = Math.sin(k.h); this.ev.push(['use', k.id, it]); if (--k.n <= 0) { k.item = 0; k.n = 0; }
    if (it === 1 || it === 2) this.boost(k, 1.25);
    else if (it === 3) { const s = back ? 14 : -2.6; this.shoot(3, k, k.x + cx * s, k.z + cz * s, 0, 45); }
    else if (it === 4) this.shoot(4, k, k.x + cx * (back ? -2.4 : 2.4), k.z + cz * (back ? -2.4 : 2.4), k.h + (back ? Math.PI : 0), 7);
    else if (it === 5) { const ahead = this.karts.filter((o) => o !== k && !o.fin && this.prog(o) > this.prog(k)).sort((a, b) => this.prog(a) - this.prog(b))[0]; this.shoot(5, k, k.x + cx * 2.4, k.z + cz * 2.4, k.h, 9, ahead?.id || 0); }
    else if (it === 6) k.sh = 9;
    else if (it === 7) { for (const o of this.karts) if (o !== k && !o.fin && this.prog(o) > this.prog(k) && o.star <= 0) { if (o.sh > 0) { o.sh = 0; this.ev.push(['block', o.id]); } else { o.slow = 2.4; o.bo = 0; this.ev.push(['zap', o.id, k.id]); } } }
    else if (it === 8) { k.star = 5.5; k.slow = 0; k.spin = 0; }
  }
  shoot(t, k, x, z, h, life, to = 0) { const s = { id: this.sid++, t, by: k.id, x, z, y: k.g, h, i: k.i, f: k.f, d: 0, life, to, age: 0 }; this.locate(s, 8, 10); const lim = this.T.w[s.i] + this.T.edge - 0.9; if (Math.abs(s.d) > lim) { s.x = this.T.x[s.i] - this.T.tz[s.i] * lim * Math.sign(s.d); s.z = this.T.z[s.i] + this.T.tx[s.i] * lim * Math.sign(s.d); } this.shots.push(s); if (this.shots.length > 40) this.shots.shift(); }
  fly(full) {
    const T = this.T;
    for (const s of this.shots) {
      s.life -= DT; s.age += DT;
      if (s.t !== 3) {
        const v = s.t === 4 ? 56 : 50;
        if (s.t === 5) { const o = this.car(s.to), dd = o ? Math.hypot(o.x - s.x, o.z - s.z) : 99; let ax, az; if (o && dd < 15) { ax = o.x; az = o.z; } else { const j = (s.i + 5) % T.N, d = o ? clamp(o.d, -5, 5) * 0.5 : 0; ax = T.x[j] - T.tz[j] * d; az = T.z[j] + T.tx[j] * d; } s.h += clamp(wrap(Math.atan2(az - s.z, ax - s.x) - s.h), -DT * 5.5, DT * 5.5); }
        s.x += Math.cos(s.h) * v * DT; s.z += Math.sin(s.h) * v * DT; const L = this.locate(s), lim = L.w + T.edge - 0.7; s.y = L.g;
        if (Math.abs(s.d) > lim) { const sd = Math.sign(s.d), over = Math.abs(s.d) - lim; s.x += L.tz * sd * over; s.z -= L.tx * sd * over; s.h = 2 * Math.atan2(L.tz, L.tx) - s.h; this.ev.push(['ping', s.id]); if (s.t === 5) s.life -= 0.5; }
      }
      if (full) for (const k of this.karts) { if (k.fin || (k.id === s.by && s.age < 0.6) || k.y > s.y + 1.6 || Math.abs(k.y - s.y) > 3) continue; if ((k.x - s.x) ** 2 + (k.z - s.z) ** 2 < (s.t === 3 ? 3.2 : 4)) { s.life = 0; this.ev.push(['pop', s.id, r3(s.x), r3(s.z), r3(s.y), s.t]); this.hurt(k, s.t, s.by); break; } }
    }
    // Two shots that meet cancel each other out, so an oil slick behind you is a real defence.
    if (full) for (const a of this.shots) if (a.t !== 3 && a.life > 0) for (const b of this.shots) if (a !== b && b.life > 0 && a.age > 0.15 && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 2.6 && Math.abs(a.y - b.y) < 3) { a.life = b.life = 0; this.ev.push(['pop', a.id, r3(a.x), r3(a.z), r3(a.y), a.t]); break; }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  bumps(full) {
    const A = this.karts;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz; if (q > 5.3 || Math.abs(a.y - b.y) > 1.7 || this.t < 0) continue;
      const d = Math.sqrt(q) || 0.01, nx = dx / d, nz = dz / d, over = (2.3 - d) / 2; a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over;
      const rel = (Math.cos(a.h) * a.s + a.kx - Math.cos(b.h) * b.s - b.kx) * nx + (Math.sin(a.h) * a.s + a.kz - Math.sin(b.h) * b.s - b.kz) * nz;
      if (full && a.star > 0 !== b.star > 0) { const v = a.star > 0 ? b : a; this.hurt(v, 8, a.star > 0 ? a.id : b.id); }
      if (rel > 0) { const p = Math.min(9, 1.2 + rel * 0.55); a.kx -= nx * p; a.kz -= nz * p; b.kx += nx * p; b.kz += nz * p; if (rel > 3) this.ev.push(['bump', a.id, b.id, Math.round(rel)]); }
    }
  }

  // ---------- bots
  mind(k) { const L = k.bot ? this.opts.level : 1; return { pace: 1, base: [0.905, 0.955, 1.0][L] + (Math.random() - 0.5) * 0.045, skill: [0.35, 0.7, 1][L], lane: (Math.random() - 0.5) * 0.8, drift: 0, wait: 0, slip: 0, stuck: 0, sway: Math.random() * 9, ready: 0.3 + Math.random() * (L === 2 ? 0.7 : 1.6) }; }
  think(k) {
    const T = this.T, N = T.N, m = k.ai ||= this.mind(k);
    if (this.t < 0) { k.inp = -this.t / TPS < m.ready ? K.F : 0; return; }
    let inp = K.F;
    // Close to the people racing: ease off a little when well ahead, push a little when well behind.
    const near = this.karts.filter((o) => !o.bot && !o.fin); let gap = 0; if (near.length && k.bot) { let best = 1e9; for (const o of near) { const g = this.prog(k) - this.prog(o); if (Math.abs(g) < Math.abs(best)) best = g; } gap = best; }
    m.pace = k.fin ? 0.8 : m.base * (1 - clamp(gap / 60, -0.9, 1) * [0.09, 0.07, 0.045][this.opts.level]);
    const look = 4 + k.s * 0.2, j = (Math.round(k.f) + Math.round(look)) % N; let turn = 0; for (let a = 2; a < 15; a++) turn += T.bend[(k.i + a) % N]; turn /= 13;
    const w = T.w[j] - 1.8; let want = clamp(turn * 80, -0.6, 0.6) * w * (0.35 + m.skill * 0.5) + m.lane * w * 0.5 + Math.sin(this.t / 130 + m.sway) * 0.9;
    if (k.dr) want += k.dr * 1.2;
    // Head for a box when empty handed, for coins when close, and round anything nasty on the road.
    if (!k.item && !k.roll && this.opts.items && !k.fin) { let b = null, bd = 99; T.boxes.forEach((o, i) => { const a = (o.i - k.i + N) % N; if (!this.boxes[i] && a > 2 && a < 22 && Math.abs(o.d - k.d) < bd) { bd = Math.abs(o.d - k.d); b = o; } }); if (b) want = b.d; }
    for (const s of this.shots) { const a = (s.i - k.i + N) % N; if (s.t === 3 && a > 0 && a < 16 && Math.abs(s.d - want) < 2.4 && Math.random() < 0.2 + m.skill) want = s.d + (s.d > 0 ? -3.4 : 3.4); }
    for (const o of this.karts) if (o !== k) { const a = o.f - k.f; if (a > 0.3 && a < 5 && Math.abs(o.d - k.d) < 1.9 && o.s < k.s + 1) want += o.d > k.d ? -2.2 : 2.2; }
    if (m.slip > 0) { m.slip--; want += m.off; } else if (Math.random() < (1.15 - m.skill) * 0.0024) { m.slip = 40; m.off = (Math.random() < 0.5 ? -1 : 1) * 6; }   // everyone gets one wrong now and then
    if (Math.abs(k.d) > T.w[k.i] - 1.6 && k.d * turn > 0) want = k.d * 0.25; want = clamp(want, -w, w);
    const ax = T.x[j] - T.tz[j] * want, az = T.z[j] + T.tx[j] * want, err = wrap(Math.atan2(az - k.z, ax - k.x) - (k.h + (k.dr ? k.dr * -0.14 : 0)));
    const tight = Math.abs(turn);
    if (!k.dr && tight > 0.021 && Math.abs(k.d) < T.w[k.i] - 2 && k.s > 22 && !k.air && m.skill > 0.3 && Math.sign(err) === Math.sign(turn) && Math.abs(err) > 0.1 && (m.drift ||= Math.random() < m.skill ? 1 : -1) > 0) inp |= K.D | (turn > 0 ? K.R : K.L);
    else if (k.dr) { const keep = k.dr * turn > 0.009 && k.dr * err > -0.3 && k.d * k.dr < T.w[k.i] - 0.6 && k.d * k.dr > 0.8 - T.w[k.i]; if (keep) inp |= K.D; if (k.dr * err > 0.05) inp |= k.dr > 0 ? K.R : K.L; else if (k.dr * err < -0.02) inp |= k.dr > 0 ? K.L : K.R; }
    else { if (err > 0.045) inp |= K.R; else if (err < -0.045) inp |= K.L; if (Math.abs(err) > 0.75 && k.s > 20) inp = inp & ~K.F | K.B; }
    if (tight < 0.012) m.drift = 0;
    if (k.air && k.tr === 1 && Math.random() < 0.03 * m.skill) inp |= K.D;
    // Items: hold on for a moment, then use them when they would do some good.
    if (k.item && !k.fin) {
      if (m.wait <= 0) m.wait = (0.7 + Math.random() * 3.5) * TPS; else if (--m.wait <= 1) {
        const ahead = this.karts.some((o) => o !== k && !o.fin && this.prog(o) > this.prog(k) && this.prog(o) - this.prog(k) < 30), behind = this.karts.some((o) => o !== k && this.prog(o) < this.prog(k) && this.prog(k) - this.prog(o) < 14), it = k.item;
        const good = it <= 2 ? tight < 0.02 : it === 3 ? behind : it === 4 ? ahead && tight < 0.02 : it === 5 ? k.place > 1 : it === 6 ? behind || k.place < 3 : true;
        if (good) { inp |= K.I; m.wait = 0; } else m.wait = 20;
      }
    }
    // Stuck against something: back out and try again.
    if (k.s < 4 && k.spin <= 0 && this.t > 90) m.stuck++; else if (m.stuck > 0) m.stuck--; if (m.stuck > 50) { inp = K.B | (err > 0 ? K.L : K.R); if (m.stuck > 95) m.stuck = 0; }
    if (Math.abs(err) > 1.9 && k.spin <= 0) inp = (inp & ~(K.D | K.L | K.R)) | (err > 0 ? K.R : K.L);
    k.inp = inp;
  }

  // ---------- sending a race to other people
  snap() { return { t: this.t, k: this.karts.map((k) => [k.id, k.place, ...KEYS.map((q) => r3(k[q]))]), s: this.shots.map((s) => [s.id, s.t, s.by, r3(s.x), r3(s.z), r3(s.y), r3(s.h), s.i, r3(s.life), s.to, r3(s.age)]), b: this.boxes.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), c: this.coins.map((v, i) => (v ? i : -1)).filter((i) => i >= 0) }; }
  load(m) {
    this.t = m.t; for (const r of m.k) { const k = this.car(r[0]); if (!k) continue; k.place = r[1]; KEYS.forEach((q, i) => { k[q] = r[i + 2]; }); }
    this.shots = m.s.map((r) => ({ id: r[0], t: r[1], by: r[2], x: r[3], z: r[4], y: r[5], h: r[6], i: r[7], f: r[7], d: 0, life: r[8], to: r[9], age: r[10] })); this.boxes.fill(0); for (const i of m.b) this.boxes[i] = 1; this.coins.fill(0); for (const i of m.c) this.coins[i] = 1;
  }
  roster() { return this.karts.map((k) => ({ id: k.id, name: k.name, bot: k.bot, look: k.look, place: k.place, time: k.time || 0, guess: !!k.guess })); }
}
