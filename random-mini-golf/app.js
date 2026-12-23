// Random Mini Golf: 3D mini golf. Nine random holes, a daily course, matches against bots, any hole for practice, or a party of up to six by code.
import { HOLES, THEMES, getHole } from './course.js';
import { simulate, cleanShot, TICK, MAX_STROKES } from './physics.js';
import { planShot } from './bots.js';
import { SKINS, TRAILS, paintBall } from './looks.js';
import { createView, COLOURS } from './view.js';
import { P as prefs, loadPrefs, savePrefs } from './store.js';
import { sfx, unlock, setMuted } from './fx.js';
import { partyUrl, partyAttr, kickHtml, onKick } from '../shared/party.js';

const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), toastEl = $('#toast'), canvas = $('#view');
const NAMES = ['Red', 'Blue', 'Gold', 'Green', 'Purple', 'Orange'];
const ROUND = 9;
const svg = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  ball: '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><defs><radialGradient id="lb" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#e3f4ff"/><stop offset="1" stop-color="#9fd3f2"/></radialGradient></defs><circle cx="32" cy="32" r="27" fill="url(#lb)" stroke="#0d4fb8" stroke-width="5"/><g fill="#a9d5ee"><circle cx="24" cy="24" r="2.4"/><circle cx="33" cy="21" r="2.4"/><circle cx="42" cy="25" r="2.4"/><circle cx="21" cy="33" r="2.4"/><circle cx="30" cy="31" r="2.4"/><circle cx="39" cy="33" r="2.4"/><circle cx="26" cy="41" r="2.4"/><circle cx="35" cy="41" r="2.4"/><circle cx="44" cy="40" r="2.4"/></g></svg>',
  play: svg('<path d="M7 4.5l13 7.5-13 7.5z" fill="currentColor" stroke-width="2"/>', 30),
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>', 24),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>', 24),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 22),
  minus: svg('<path d="M5 12h14"/>', 22),
  enter: svg('<path d="M10 17l5-5-5-5M15 12H3M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/>', 22),
  back: svg('<path d="M15 18l-6-6 6-6"/>', 22),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>', 26),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>', 26),
  gauge: svg('<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>', 26),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 24),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v6h-6"/>', 24),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>', 24),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', 18),
  crown: svg('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" fill="currentColor" stroke-width="1.5"/>', 15),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16),
  flag: svg('<path d="M6 21V4"/><path d="M6.5 4.5l11 4-11 4.5z" fill="currentColor"/>', 22),
  clock: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/>', 22),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0" fill="currentColor"/>', 20),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>', 24),
  mill: svg('<path d="M12 12l-6-6M12 12l6 6M12 12l6-6M12 12l-6 6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>', 14),
  coin: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#e59a00"/><circle cx="12" cy="11" r="9" fill="#ffd447"/><path d="M12 5.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-1.9-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z" fill="#e59a00"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7L12 17.6 5.600 21.200l1.600-7L1.800 9.400 9 8.600z" fill="currentColor"/></svg>',
  bot: svg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13v2M15 13v2"/><circle cx="12" cy="3.500" r="1"/>', 24),
  sun: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', 24),
  brush: svg('<circle cx="12" cy="12" r="9"/><path d="M3.500 14c5-1 8-4 9-10.500M8 20c4-1 10-5 12.500-10"/>', 26),
  eye: svg('<path d="M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 22),
  wave: svg('<path d="M3 15c3-3 5 3 8 0s5 3 8 0M3 10c3-3 5 3 8 0s5 3 8 0"/>', 14)
};

const view = createView(canvas);
const G = { mode: 'home', holes: [], hi: 0, P: null, holeStart: 0, offset: 0, strokes: 0, card: [], balls: new Map(), me: 'me', overlay: false, overlayKind: '', practice: false, done: false, rivals: [], daily: false, coins: [], got: 0, last: null, replay: null, undo: [] };
const BOTS = ['Divot', 'Caddie', 'Wedge', 'Bunker', 'Chip', 'Putter', 'Sandy', 'Tee'], EMOTES = ['👏', '😂', '😱', '🔥', '😭', '😎'];
const starsFor = (i) => { const b = prefs.best[i], par = HOLES[i].par; return !b ? 0 : b === 1 || b < par ? 3 : b <= par ? 2 : 1; };
const today = () => new Date().toISOString().slice(0, 10);
// The same nine holes for everyone all day.
function dailyRound() {
  let n = 7; for (const c of today()) n = (n * 31 + c.charCodeAt(0)) % 2147483647;
  const list = HOLES.map((_, i) => i); for (let i = list.length - 1; i > 0; i--) { n = (n * 16807) % 2147483647; const j = n % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list.slice(0, ROUND);
}
function earn(n) { prefs.coins += n; const el = document.getElementById('coins'); if (el) el.textContent = prefs.coins; }
const aim = { on: false, pow: 0, src: '', t0: 0 };
let party = null, hud = null, lastHud = 0, locked = false, lastDist = -1;

// ---------- helpers
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('on'), 2600);
}
function term(s, par) {
  if (s === 1) return 'Hole in one!';
  const d = s - par;
  return { [-3]: 'Albatross!', [-2]: 'Eagle!', [-1]: 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' }[d] || (d < 0 ? String(d) : '+' + d);
}
const vsPar = (n) => (n === 0 ? 'Even' : n > 0 ? '+' + n : String(n));
const parOf = (list) => list.reduce((a, h) => a + HOLES[h].par, 0);
const clock = () => (Date.now() + G.offset - G.holeStart) / 1000;
const holeTick = () => Math.floor(clock() * TICK);
const myBall = () => G.balls.get(G.me);
const moving = (h) => HOLES[h].map.some((row) => /[xXmM]/.test(row.replace(/[0-9]/g, '')));
const watery = (h) => HOLES[h].map.some((row) => row.includes('~'));
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}
function canShoot() {
  const b = myBall();
  if (!b || b.anim || b.wait || b.gone || b.sinkT || G.replay || G.overlay || G.done || !G.P) return false;
  if (G.mode === 'party') return party?.state?.phase === 'hole' && holeTick() >= 0;
  return G.mode === 'solo';
}
function freeMouse() { if (document.pointerLockElement) document.exitPointerLock?.(); }

// ---------- balls
function makeBalls(list) {
  G.balls.clear();
  for (const x of list) G.balls.set(x.id, { id: x.id, x: G.P.start.x, z: G.P.start.z, anim: null, sinkT: 0, sink: 0, gone: false, wait: false });
  view.setBalls(list);
}
function startAnim(b, fx, fz, a, p, k, res, ex, ez, startedAt) {
  const sim = simulate(G.P, fx, fz, a, p, k, true);
  b.anim = { path: sim.path, events: sim.events, ei: 0, t0: startedAt, res: res ?? sim.result, ex: ex ?? sim.end.x, ez: ez ?? sim.end.z, key: `${a}|${p}|${k}`, pending: false, onDone: null };
  b.x = fx; b.z = fz; b.sinkT = 0; b.sink = 0; b.gone = false;
  return b.anim;
}
function fxEvent(b, kind, v) {
  const loud = b.id === G.me ? 1 : 0.4;
  if (kind === 'wall') sfx.wall(v * loud);
  else if (kind === 'bar') sfx.bar(v * loud);
  else if (kind === 'land') sfx.land(v * loud);
  else if (kind === 'spring') { sfx.spring(); view.spring(b.x, b.z); }
  else if (kind === 'warp') sfx.warp();
  else if (kind === 'jump') sfx.jump(v * loud);
  else if (kind === 'lip') sfx.lip(v * loud);
  else if (kind === 'bump') {
    sfx.bump(v * loud);
    let best = -1, bd = 9;
    G.P.bumpers.forEach((q, i) => { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; best = i; } });
    view.bump(best);
  }
}
const ballColour = (id) => (G.mode === 'party' ? COLOURS[id] : G.rivals.find((r) => r.id === id)?.color || '#ffffff');
function finishAnim(b) {
  const a = b.anim, now = performance.now();
  b.anim = null;
  if (a.res === 'holed') {
    b.x = a.ex; b.z = a.ez; b.sinkT = now;
    sfx.cup();
    view.burst(G.P.cup.x, G.P.cup.z, b.id === G.me ? ['#ffd447', '#ff6b5a', '#5ad1ff', '#7dff9a', '#ffffff'] : [ballColour(b.id), '#ffffff']);
  } else if (a.res === 'water' || a.res === 'out') {
    const n = a.path.length / 3 - 1;
    // Off the course the ball lands in the sea round an island hole, or thuds onto the ground.
    if (a.res === 'water' || THEMES[G.P.theme].sea) { view.splash(a.path[n * 3], a.path[n * 3 + 1]); sfx.splash(); } else sfx.land(b.id === G.me ? 1 : 0.4);
    b.gone = true; b.wait = true;
    setTimeout(() => { if (b.anim) return; b.x = a.ex; b.z = a.ez; b.gone = false; b.wait = false; }, 800);
  } else { b.x = a.ex; b.z = a.ez; }
  if (a.onDone) a.onDone(a);
}
function updateBalls(now) {
  for (const b of G.balls.values()) {
    const a = b.anim;
    if (a) {
      // The path holds x, z and height above the floor for every 120 Hz step.
      const frames = a.path.length / 3, f = Math.max(0, (now - a.t0) / 1000 * TICK);
      const i = Math.min(frames - 1, Math.floor(f)), j = Math.min(frames - 1, i + 1), fr = Math.min(1, f - i);
      b.x = a.path[i * 3] + (a.path[j * 3] - a.path[i * 3]) * fr;
      b.z = a.path[i * 3 + 1] + (a.path[j * 3 + 1] - a.path[i * 3 + 1]) * fr;
      b.lift = a.path[i * 3 + 2] + (a.path[j * 3 + 2] - a.path[i * 3 + 2]) * fr;
      if (Math.hypot(a.path[j * 3] - a.path[i * 3], a.path[j * 3 + 1] - a.path[i * 3 + 1]) > 0.5) { b.x = a.path[j * 3]; b.z = a.path[j * 3 + 1]; }   // through a portal
      if (b.id === G.me && !G.replay) G.coins.forEach((c, n) => { if (!c[2] && b.lift < 0.3 && Math.hypot(c[0] - b.x, c[1] - b.z) < 0.22) { c[2] = 1; G.got += 2; earn(2); sfx.coin(); view.takeCoin(n); } });
      while (a.events && a.ei < a.events.length && a.events[a.ei] <= f) { fxEvent(b, a.events[a.ei + 1], a.events[a.ei + 2]); a.ei += 3; }
      if (f >= frames - 1) { b.lift = 0; finishAnim(b); }
    } else b.lift = 0;
    if (b.sinkT) { b.sink = Math.min(1, (now - b.sinkT) / 380); if (b.sink >= 1) b.gone = true; }
    view.placeBall(b.id, b.x, b.z, { visible: !b.gone, sink: b.sink, lift: b.lift || 0, ready: b.id === G.me && canShoot() });
  }
}

// ---------- holes
function loadHole(index, balls) {
  G.P = getHole(index);
  view.build(G.P);
  G.coins = placeCoins(G.P); view.setCoins(G.coins); G.got = 0; G.last = null; G.replay = null; G.undo = [];
  makeBalls(balls);
  G.strokes = 0; G.done = false;
  endAim();
  view.overview(false);
  view.face(G.P.start.x, G.P.start.z, G.P.cup.x, G.P.cup.z);
  view.follow(G.P.start.x, G.P.start.z, true);
  view.fly(!G.practice && !matchMedia('(prefers-reduced-motion:reduce)').matches);
  lastDist = -1;
}
// Three coins in fixed places on every hole, away from the start and the cup.
function placeCoins(P) {
  let n = P.index * 7919 + 13; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const list = P.tiles.filter((t) => t && '.:i'.includes(t.k) && Math.hypot(t.c + 0.5 - P.start.x, t.r + 0.5 - P.start.z) > 1.6 && Math.hypot(t.c + 0.5 - P.cup.x, t.r + 0.5 - P.cup.z) > 1.3), out = [];
  for (let i = 0; i < 60 && out.length < 3 && list.length; i++) { const t = list[Math.floor(rnd() * list.length)]; if (out.every((o) => Math.hypot(o[0] - t.c - 0.5, o[1] - t.r - 0.5) > 2)) out.push([t.c + 0.5, t.r + 0.5, 0]); }
  return out;
}

// ---------- solo
function startSolo(list, practice, { rivals = 0, daily = false } = {}) {
  leaveParty(true);
  const names = shuffle(BOTS.slice());
  G.rivals = Array.from({ length: rivals }, (_, i) => ({ id: 'b' + i, name: names[i], color: COLOURS[i], skin: Math.floor(Math.random() * 10), card: [], strokes: 0, done: false, at: 0, plan: null }));
  G.mode = 'solo'; G.holes = list; G.card = []; G.practice = practice; G.offset = 0; G.daily = daily;
  playSoloHole(0);
}
function playSoloHole(i) {
  G.hi = i; G.me = 'me'; G.overlay = false;
  loadHole(G.holes[i], [{ id: 'me', color: '#ffffff', mark: '#ffd447', skin: prefs.skin, trail: prefs.trail }, ...G.rivals.map((r) => ({ id: r.id, color: r.color, skin: r.skin }))]);
  for (const r of G.rivals) { r.strokes = 0; r.done = false; r.plan = null; r.at = performance.now() + 2600 + Math.random() * 3500; }
  G.holeStart = Date.now();
  renderHud();
  banner(G.practice ? 'Practice' : `Hole ${i + 1} of ${G.holes.length}`, `${G.P.name}  ·  Par ${G.P.par}`);
}
// ---------- bots: one of them thinks at a time, a few tries per frame
function rivalTurn(now) {
  if (G.mode !== 'solo' || !G.rivals.length || G.replay || G.overlay) return;
  for (const r of G.rivals) {
    const b = G.balls.get(r.id);
    if (r.done || !b || b.anim || b.wait || b.sinkT || now < r.at) continue;
    if (!r.plan) r.plan = planShot(G.P, b.x, b.z, holeTick, prefs.level);
    const until = performance.now() + 3; let s;
    do { s = r.plan.next(); } while (!s.done && performance.now() < until);
    if (s.done) rivalShot(r, b, s.value);
    return;
  }
}
function rivalScored(r, res) {
  if (res === 'water' || res === 'out') r.strokes += 1;
  if (res === 'holed' || r.strokes >= MAX_STROKES) { r.strokes = Math.min(MAX_STROKES, r.strokes); r.done = true; r.card[G.hi] = r.strokes; }
}
function rivalShot(r, b, shot) {
  r.plan = null; r.strokes += 1; sfx.putt(shot[1] * 0.35);
  const hole = G.P;
  startAnim(b, b.x, b.z, shot[0], shot[1], holeTick(), null, null, null, performance.now()).onDone = (a) => {
    if (G.P !== hole) return;
    rivalScored(r, a.res); r.at = performance.now() + 700 + Math.random() * 2200; if (r.done && !b.sinkT) b.gone = true;
    updateHud(); if (G.waiting && G.rivals.every((x) => x.done)) G.waiting();
  };
  updateHud();
}
// Anyone still going a few seconds after you finish has the rest of their hole worked out at once.
function settleRivals() {
  for (const r of G.rivals) {
    const b = G.balls.get(r.id);
    if (r.done || !b) continue;
    let x = b.anim ? b.anim.ex : b.x, z = b.anim ? b.anim.ez : b.z, k = holeTick();
    if (b.anim) { rivalScored(r, b.anim.res); b.anim = null; }
    while (!r.done) { const p = planShot(G.P, x, z, () => k, 0); let s; do { s = p.next(); } while (!s.done); const o = simulate(G.P, x, z, s.value[0], s.value[1], k + 20, false); r.strokes += 1; x = o.end.x; z = o.end.z; k += o.ticks + 120; rivalScored(r, o.result); }
    b.gone = true;
  }
}
function soloShot(a, p) {
  if (!canShoot()) return;
  const b = myBall(), k = holeTick();
  G.last = { x: b.x, z: b.z, a, p, k }; if (G.practice) G.undo.push([b.x, b.z, G.strokes]);
  G.strokes += 1;
  sfx.putt(p);
  const anim = startAnim(b, b.x, b.z, a, p, k, null, null, null, performance.now());
  anim.onDone = (res) => {
    if (G.replay) return;
    if (res.res === 'water') { G.strokes += 1; toast('Splash! One stroke penalty.'); }
    if (res.res === 'out') { G.strokes += 1; toast('Out of bounds! One stroke penalty.'); }
    if (res.res === 'holed') { G.done = true; return setTimeout(() => soloHoleOver(Math.min(G.strokes, MAX_STROKES), true), 700); }
    if (G.strokes >= MAX_STROKES) { G.done = true; return setTimeout(() => soloHoleOver(MAX_STROKES, false), 600); }
    updateHud();
  };
  updateHud();
}
function undoShot() {
  const b = myBall(), u = G.undo.at(-1);
  if (!G.practice || !u || !b || G.overlay || b.sinkT || b.wait) return;
  G.undo.pop(); b.anim = null; b.x = u[0]; b.z = u[1]; G.strokes = u[2]; toast('Shot taken back'); updateHud();
}
// Plays your last shot again from beside the cup.
function replayShot(then) {
  const L = G.last, b = myBall();
  if (!L || !b) return;
  closeOverlay(); hud?.classList.add('dim-hud'); G.replay = true;
  for (const o of G.balls.values()) if (o !== b) o.gone = true;
  G.holeStart = Date.now() - L.k * 1000 / TICK; view.follow(L.x, L.z, true); view.cinema(true); banner('Replay', '');
  const end = () => { if (!G.replay) return; G.replay = null; view.cinema(false); hud?.classList.remove('dim-hud'); then(); };
  startAnim(b, L.x, L.z, L.a, L.p, L.k, null, null, null, performance.now()).onDone = () => setTimeout(end, 1100);
}
function soloHoleOver(score, holed) {
  G.done = true; G.card[G.hi] = score;
  if (!G.rivals.length || G.rivals.every((r) => r.done)) return showSoloHole(score, holed);
  // Watch the others for a few seconds first.
  const hole = G.P; let shown = false; updateHud();
  G.waiting = () => { if (shown || G.P !== hole || G.mode !== 'solo') return; shown = true; G.waiting = null; settleRivals(); updateHud(); setTimeout(() => { if (G.P === hole) showSoloHole(score, holed); }, 500); };
  setTimeout(() => G.waiting?.(), 7000);
}
function soloRows() { return [{ name: 'You', me: true, card: G.card, color: '#ffffff' }, ...G.rivals.map((r) => ({ name: r.name, card: r.card, color: r.color }))].map((r) => ({ ...r, total: r.card.reduce((a, b) => a + (b || 0), 0), dot: `<i class="dot" style="background:${r.color}"></i>` })).sort((a, b) => a.total - b.total || (b.me ? 1 : 0) - (a.me ? 1 : 0)); }
const standing = (rows, what) => `<div class="standings">${rows.map((r) => `<div class="stand ${r.me ? 'me' : ''}"><b class="pos">${place(rows, r)}</b>${r.dot}<span class="who">${r.name}</span><span class="what">${what(r)}</span><b class="num">${r.total}</b></div>`).join('')}</div>`;
const coinLine = (n) => `<p class="chip coins">${ICON.coin}<span>+${n}</span></p>`;
const showStars = (n) => `<p class="stars">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${ICON.star}</i>`).join('')}</p>`;
function showSoloHole(score, holed, again = false) {
  const idx = G.holes[G.hi], par = G.P.par;
  const stars = score === 1 || score < par ? 3 : score <= par ? 2 : 1;
  let record = showSoloHole.rec && again;
  if (!again) {
    record = holed && (!prefs.best[idx] || score < prefs.best[idx]); showSoloHole.rec = record;
    if (record) prefs.best[idx] = score;
    const won = !holed ? 0 : score === 1 ? 40 : score < par ? 20 : score === par ? 10 : 4, pay = G.practice && !record ? Math.min(2, won) : won;
    earn(pay); showSoloHole.pay = pay + G.got; savePrefs();
    if (holed && score <= par) sfx.cheer();
  }
  const last = G.hi + 1 >= G.holes.length;
  overlay(`<div class="result">
    <p class="kicker">${G.P.name}  ·  Par ${par}</p>
    <h2 class="outline ${score < par ? 'good' : ''}">${holed ? term(score, par) : 'Out of strokes'}</h2>
    ${holed ? showStars(stars) : ''}
    ${G.rivals.length ? standing(soloRows(), (r) => term(r.card[G.hi], par)) : `<p class="big-num">${score} <span>${score === 1 ? 'stroke' : 'strokes'}</span></p>`}
    <div class="chips">${showSoloHole.pay ? coinLine(showSoloHole.pay) : ''}
    ${record ? '<p class="chip gold">New best for this hole</p>' : prefs.best[idx] ? `<p class="dim">Best: ${prefs.best[idx]}</p>` : ''}</div>
    <div class="row">${holed && G.last ? `<button class="btn blue" data-a="watch">${ICON.eye}<span>Watch it</span></button>` : ''}
      ${G.practice ? `<button class="btn blue" data-a="pick">${ICON.grid}<span>Pick a hole</span></button><button class="btn yellow" data-a="retry">${ICON.turn}<span>Play again</span></button>`
        : `${G.rivals.length || G.daily ? '' : `<button class="btn blue" data-a="retry">${ICON.turn}<span>Try again</span></button>`}<button class="btn yellow" data-a="next">${ICON.play}<span>${last ? 'Scorecard' : 'Next hole'}</span></button>`}
    </div></div>`, {
    watch: () => replayShot(() => showSoloHole(score, holed, true)),
    retry: () => { G.card.length = G.hi; playSoloHole(G.hi); },
    next: () => (last ? soloRoundOver() : playSoloHole(G.hi + 1)),
    pick: () => showPick()
  });
}
function soloRoundOver() {
  const total = G.card.reduce((a, b) => a + b, 0), diff = total - parOf(G.holes), rows = soloRows(), versus = G.rivals.length > 0, first = versus && rows.find((r) => r.me).total === rows[0].total;
  prefs.played += 1;
  let record = false, pay = 0;
  if (!versus && !G.daily && (!prefs.rd || diff + 100 < prefs.rd)) { prefs.rd = diff + 100; record = true; }
  if (G.daily) {
    if (prefs.day !== today()) { prefs.day = today(); prefs.dayBest = 0; prefs.dayDone = false; }
    if (!prefs.dayDone) { prefs.dayDone = true; pay = 100; }
    if (!prefs.dayBest || diff + 100 < prefs.dayBest) { prefs.dayBest = diff + 100; record = true; }
  }
  if (first) { prefs.wins += 1; pay = [20, 40, 70][prefs.level] * Math.max(1, G.holes.length / 6); pay = Math.round(pay); }
  if (pay) earn(pay);
  savePrefs();
  sfx.cheer();
  const best = G.daily ? prefs.dayBest : prefs.rd, opts = { rivals: G.rivals.length, daily: G.daily }, n = G.holes.length;
  overlay(`<div class="result wide">
    <p class="kicker">${G.daily ? 'Daily course' : 'Round complete'}</p>
    <h2 class="outline ${first ? 'good' : ''}">${versus ? (first ? 'You won!' : `${rows[0].name} wins!`) : `${vsPar(diff)} <span class="dim">(${total} strokes)</span>`}</h2>
    <div class="chips">${pay ? coinLine(pay) : ''}${record ? `<p class="chip gold">New best ${G.daily ? 'today' : 'round'}</p>` : !versus && best ? `<p class="dim">Best ${G.daily ? 'today' : 'round'}: ${vsPar(best - 100)}</p>` : ''}</div>
    ${versus ? standing(rows, (r) => vsPar(r.total - parOf(G.holes))) : ''}
    ${scorecard(rows, G.holes)}
    <div class="row"><button class="btn blue" data-a="home">${ICON.back}<span>Home</span></button><button class="btn yellow" data-a="again">${ICON.play}<span>${G.daily ? 'Play it again' : 'New round'}</span></button></div>
  </div>`, { home: () => showHome(), again: () => startSolo(opts.daily ? dailyRound() : randomRound(n), false, opts) });
}
const randomRound = (n = ROUND) => shuffle(HOLES.map((_, i) => i)).slice(0, n);
function scorecard(rows, holes) {
  const head = holes.map((h, i) => `<th>${i + 1}</th>`).join('');
  const pars = holes.map((h) => `<td>${HOLES[h].par}</td>`).join('');
  const body = rows.map((r) => {
    const cells = holes.map((h, i) => {
      const s = r.card[i], par = HOLES[h].par;
      return `<td class="${s === undefined ? '' : s === 1 ? 'ace' : s < par ? 'under' : s > par ? 'over' : ''}">${s === undefined ? '-' : s}</td>`;
    }).join('');
    const tot = r.card.reduce((a, b) => a + (b || 0), 0);
    return `<tr class="${r.me ? 'me' : ''}"><th class="name">${r.dot || ''}${r.name}</th>${cells}<td class="tot">${tot}</td></tr>`;
  }).join('');
  return `<div class="card-wrap"><table class="scores"><thead><tr><th class="name">Hole</th>${head}<th class="tot">Total</th></tr><tr class="par"><th class="name">Par</th>${pars}<td class="tot">${parOf(holes)}</td></tr></thead><tbody>${body}</tbody></table></div>`;
}

// ---------- party
function hex() { return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
async function connect(target) {
  unlock();
  leaveParty(true);
  onKick((id) => send({ t: 'kick', c: Number(id) }));
  const ws = new WebSocket(partyUrl('golf', target, { token: hex() }));
  party = { ws, state: null, open: false, closing: false, key: '' };
  menuScreen(`<div class="center"><div class="panel narrow"><div class="spinner"></div><p class="dim">${target === 'NEW' ? 'Creating your party' : 'Joining the party'}</p></div></div>`);
  ws.onopen = () => { if (party?.ws === ws) party.open = true; };
  ws.onmessage = (e) => { if (party?.ws === ws) { let m; try { m = JSON.parse(e.data); } catch { return; } onParty(m); } };
  ws.onclose = () => {
    if (party?.ws !== ws) return;
    const was = party.open, closing = party.closing;
    party = null;
    if (closing) return;
    toast(was ? 'The connection to the party was lost.' : target === 'NEW' ? 'Could not create a party. Try again in a minute.' : 'No party with that code is open. It may have started already.');
    showHome();
  };
}
function send(m) { if (party?.ws.readyState === 1) party.ws.send(JSON.stringify(m)); }
function leaveParty(quiet) {
  if (!party) return;
  party.closing = true;
  send({ t: 'leave' });
  try { party.ws.close(); } catch {}
  party = null;
  if (!quiet) showHome();
}
function onParty(m) {
  if (m.t === 'kicked') { party.closing = true; party = null; toast('The host removed you from the party.'); showHome(); return; }
  if (m.t === 'shot') return partyShot(m);
  if (m.t === 'emote') return showEmote(m.c, m.e);
  if (m.t !== 'state') return;
  const prev = party.state;
  party.state = m;
  if (!party.hi) { party.hi = true; send({ t: 'skin', v: prefs.skin }); }
  G.offset = m.now - Date.now();
  if (m.phase === 'lobby') { G.mode = 'party'; return showLobby(); }
  const key = `${m.round}:${m.hi}`;
  if (key !== party.key) {
    party.key = key;
    G.mode = 'party'; G.me = m.you; G.overlay = false; G.holes = m.holes; G.hi = m.hi; G.holeStart = m.holeStart; G.practice = false; G.rivals = []; G.daily = false;
    loadHole(m.holes[m.hi], m.players.map((p) => ({ id: p.col, color: COLOURS[p.col], marker: true, skin: p.skin || 0, trail: p.col === m.you ? prefs.trail : 0 })));
    renderHud();
    banner(`Hole ${m.hi + 1} of ${m.holes.length}`, `${G.P.name}  ·  Par ${G.P.par}`);
  }
  const cols = new Set(m.players.map((p) => p.col));
  if ([...G.balls.keys()].some((c) => !cols.has(c))) {
    for (const c of [...G.balls.keys()]) if (!cols.has(c)) G.balls.delete(c);
    view.setBalls(m.players.map((p) => ({ id: p.col, color: COLOURS[p.col], marker: true, skin: p.skin || 0, trail: p.col === m.you ? prefs.trail : 0 })));
  }
  for (const p of m.players) {
    const b = G.balls.get(p.col);
    if (!b || b.anim || b.wait) continue;
    b.x = p.x; b.z = p.z;
    if (p.done && !b.sinkT) b.gone = true;
  }
  const me = m.players.find((p) => p.col === m.you);
  if (me) { G.strokes = me.strokes; G.done = me.done; }
  if (m.phase === 'hole') { if (G.overlay && G.overlayKind === 'results') closeOverlay(); updateHud(); }
  else if (m.phase === 'break' && prev?.phase !== 'break') { updateHud(); afterShots(() => party?.state?.phase === 'break' && `${party.state.round}:${party.state.hi}` === key, () => showBreak(party.state)); }
  else if (m.phase === 'over' && prev?.phase !== 'over') afterShots(() => party?.state?.phase === 'over', () => showOver(party.state));
  else if (m.phase === 'over' && G.overlayKind === 'results' && G.overlay) showOver(m);
}
// Let every ball finish its last shot (and drop into the cup) before the results cover the hole.
function afterShots(still, show) {
  const t0 = Date.now();
  const settled = () => [...G.balls.values()].every((b) => !b.anim && !b.wait && (!b.sinkT || b.sink >= 1));
  const tick = () => {
    if (!party || !still()) return;
    if (settled() || Date.now() - t0 > 12000) return setTimeout(() => { if (party && still()) show(); }, 900);
    setTimeout(tick, 100);
  };
  tick();
}
function partyShot(m) {
  if (!G.P || m.h !== G.hi) return;
  const b = G.balls.get(m.c);
  if (!b) return;
  const key = `${m.a}|${m.p}|${m.k}`;
  if (m.c === G.me && b.anim && b.anim.key === key) { b.anim.pending = false; b.anim.res = m.res; b.anim.ex = m.ex; b.anim.ez = m.ez; return; }
  if (m.c === G.me && b.wait && b.waitKey === key) { b.wait = false; b.x = m.ex; b.z = m.ez; if (m.res === 'holed') b.gone = true; return; }
  // Play it from the moment it was struck, so it lines up with the moving obstacles.
  const late = Math.min(0.6, Math.max(0, (holeTick() - m.k) / TICK));
  if (m.c !== G.me) sfx.putt(m.p * 0.4);
  startAnim(b, m.fx, m.fz, m.a, m.p, m.k, m.res, m.ex, m.ez, performance.now() - late * 1000);
}
function partyShoot(a, p) {
  if (!canShoot()) return;
  const b = myBall(), k = Math.max(0, holeTick());
  send({ t: 'shot', h: G.hi, a, p, k });
  sfx.putt(p);
  G.strokes += 1;
  const anim = startAnim(b, b.x, b.z, a, p, k, null, null, null, performance.now());
  anim.pending = true;
  anim.onDone = (res) => {
    if (!res.pending) return;
    // The server has not confirmed this shot yet: hold the ball until it does, or put it back.
    b.wait = true; b.waitKey = res.key;
    setTimeout(() => {
      if (!b.wait || b.waitKey !== res.key) return;
      b.wait = false;
      const me = party?.state?.players.find((q) => q.col === G.me);
      if (me) { b.x = me.x; b.z = me.z; b.gone = me.done; G.strokes = me.strokes; updateHud(); }
    }, 1500);
  };
  updateHud();
}
// Reactions in a party: number keys 1 to 6. They float over the ball for a moment.
let lastEmote = 0;
function emote(i) { if (G.mode !== 'party' || !hud || Date.now() - lastEmote < 900) return; lastEmote = Date.now(); send({ t: 'emote', e: i }); }
const bubbles = [];
function showEmote(c, e) {
  if (!hud || !EMOTES[e]) return;
  const el = document.createElement('div'); el.className = 'bubble'; el.style.setProperty('--c', COLOURS[c]); el.innerHTML = `<span data-plain>${EMOTES[e]}</span>`; hud.append(el);
  bubbles.push({ el, c, t: performance.now() }); sfx.tick();
}
function moveBubbles(now) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const q = bubbles[i], b = G.balls.get(q.c); if (now - q.t > 2200 || !b || !q.el.isConnected) { q.el.remove(); bubbles.splice(i, 1); continue; }
    const p = view.project(b.x, (G.P.cup.y || 0) + 0.45, b.z); q.el.style.display = p.ok ? '' : 'none'; q.el.style.transform = `translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px) translate(-50%,-100%)`;
  }
}
const place = (rows, r) => 1 + rows.filter((x) => x.total < r.total).length;
function partyRows(m) {
  return m.players.map((p) => ({ col: p.col, name: NAMES[p.col] + (p.col === m.you ? ' (you)' : ''), me: p.col === m.you, card: p.card, total: p.card.reduce((a, b) => a + (b || 0), 0), host: p.host }));
}
const dot = (c) => `<i class="dot" style="background:${COLOURS[c]}"></i>`;
function showBreak(m) {
  const par = HOLES[m.holes[m.hi]].par, rows = partyRows(m).sort((a, b) => a.total - b.total || a.col - b.col), last = m.hi + 1 >= m.holes.length;
  overlay(`<div class="result wide">
    <p class="kicker">Hole ${m.hi + 1} of ${m.holes.length}  ·  Par ${par}</p>
    <h2 class="outline">Hole results</h2>
    <div class="standings">${rows.map((r) => `<div class="stand ${r.me ? 'me' : ''}"><b class="pos">${place(rows, r)}</b>${dot(r.col)}<span class="who">${r.name}</span><span class="what">${term(r.card[m.hi], par)}</span><b class="num">${r.total}</b></div>`).join('')}</div>
    <p class="dim">${last ? 'Final results soon' : 'Next hole soon'}</p></div>`, {}, true, 'results');
}
function showOver(m) {
  const rows = partyRows(m).sort((a, b) => a.total - b.total || a.col - b.col), par = parOf(m.holes);
  const medal = ['#ffd447', '#d9e2ef', '#e0a36a'], tied = rows.length > 1 && rows[1].total === rows[0].total;
  const iWon = rows.some((r) => r.me && r.total === rows[0].total);
  overlay(`<div class="result wide">
    <p class="kicker">Round complete</p>
    <h2 class="outline good">${tied ? (iWon ? 'You tied for first!' : 'A tie for first!') : iWon ? 'You won!' : NAMES[rows[0].col] + ' wins!'}</h2>
    <div class="standings">${rows.map((r) => { const at = place(rows, r); return `<div class="stand ${r.me ? 'me' : ''}"><b class="pos" style="${at <= 3 ? `background:${medal[at - 1]};color:#1a2333` : ''}">${at}</b>${dot(r.col)}<span class="who">${r.name}</span><span class="what">${vsPar(r.total - par)}</span><b class="num">${r.total}</b></div>`; }).join('')}</div>
    ${scorecard(rows.map((r) => ({ name: NAMES[r.col], card: r.card, me: r.me, dot: dot(r.col) })), m.holes)}
    <div class="row"><button class="btn blue" data-a="leave">${ICON.back}<span>Leave party</span></button>${m.host ? `<button class="btn yellow" data-a="lobby">${ICON.people}<span>Back to the lobby</span></button>` : '<p class="dim">Waiting for the host</p>'}</div>
  </div>`, { leave: () => leaveParty(), lobby: () => send({ t: 'lobby' }) }, true, 'results');
  if (iWon) sfx.cheer();
}
function showLobby() {
  const m = party.state, n = showLobby.n || 9;
  menuScreen(`<div class="center"><div class="panel lobby">
    <div class="head"><button class="icon-btn" data-a="leave">${ICON.back}</button><div><p class="kicker">Party code</p><div class="code">${m.code.split('').map((c) => `<span>${c}</span>`).join('')}</div></div>
    <button class="btn blue small" data-a="copy">${ICON.copy}<span>Copy</span></button></div>
    <p class="dim">Share the code with friends you know. Up to six can play. Everyone plays each hole at the same time.</p>
    <div class="players">${m.players.map((p) => `<div class="player">${dot(p.col)}<span>${NAMES[p.col]}${p.col === m.you ? ' (you)' : ''}</span>${p.host ? `<em class="host">${ICON.crown}Host</em>` : ''}${m.host && p.col !== m.you ? kickHtml(p.col, NAMES[p.col]) : ''}</div>`).join('')}
      ${Array.from({ length: Math.max(0, 6 - m.players.length) }, () => '<div class="player empty"><i class="dot"></i><span>Open seat</span></div>').join('')}</div>
    ${m.host ? `<div class="seg" role="group">${[3, 6, 9, 18].map((k) => `<button class="${k === n ? 'on' : ''}" data-n="${k}">${k} holes</button>`).join('')}</div>
      <button class="btn yellow wide" data-a="start" ${m.players.length < 2 ? 'disabled' : ''}>${ICON.play}<span>${m.players.length < 2 ? 'Waiting for players' : 'Start round'}</span></button>`
      : '<p class="waiting"><span class="spinner small"></span>Waiting for the host to start</p>'}
  </div></div>`, {
    leave: () => leaveParty(),
    copy: () => navigator.clipboard?.writeText(m.code).then(() => toast('Code copied'), () => toast('Could not copy the code')),
    start: () => send({ t: 'start', n: showLobby.n || 9 })
  });
  app.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { showLobby.n = Number(b.dataset.n); sfx.click(); showLobby(); }));
}

// ---------- menu screens (no 3D drawn behind them, which saves the graphics chip)
let actions = {};
function menuScreen(html, acts = {}) {
  freeMouse();
  endAim();
  G.overlay = false; G.P = null; G.balls.clear();
  hud = null;
  document.body.classList.remove('playing');
  app.className = 'menu';
  app.innerHTML = html;
  actions = acts;
}
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const f = (b.closest('.overlay') ? overlayActs : actions)[b.dataset.a];
  if (f) { unlock(); sfx.click(); f(); }
});
function showHome() {
  leaveParty(true);
  G.mode = 'home'; G.waiting = null; G.replay = null; G.rivals = [];
  const best = prefs.rd ? vsPar(prefs.rd - 100) : '-';
  const aces = prefs.best.filter((b) => b === 1).length, tried = prefs.best.filter(Boolean).length;
  const stars = HOLES.reduce((a, _, i) => a + starsFor(i), 0), dayDone = prefs.day === today() && prefs.dayBest;
  menuScreen(`<div class="home">
    <div class="side">
      <div class="stat"><span class="ic">${ICON.coin}</span><div><em>Coins</em><b>${prefs.coins}</b></div></div>
      <div class="stat"><span class="ic">${ICON.star}</span><div><em>Stars</em><b>${stars} / ${HOLES.length * 3}</b></div></div>
      <div class="stat"><span class="ic">${ICON.trophy}</span><div><em>Best round</em><b>${best}</b></div></div>
      <div class="stat"><span class="ic">${ICON.flag}</span><div><em>Holes played</em><b>${tried} / ${HOLES.length}</b></div></div>
      <div class="stat"><span class="ic">${ICON.check}</span><div><em>Holes in one</em><b>${aces}</b></div></div>
      <div class="stat"><span class="ic">${ICON.bot}</span><div><em>Wins against bots</em><b>${prefs.wins}</b></div></div>
    </div>
    <div class="mid">
      <div class="logo"><span class="w1 outline">Random</span><span class="lb">${ICON.ball}</span><span class="w2 outline">Mini Golf</span><small class="outline">${HOLES.length} holes in seven worlds</small></div>
      <button class="big-btn yellow" data-a="course"><span class="t">${ICON.play}<b class="outline">Play 9 holes</b></span><small class="outline">New random holes every round</small></button>
      <div class="pair">
        <button class="big-btn blue" data-a="bots"><span class="t">${ICON.bot}<b class="outline">Beat the bots</b></span><small class="outline">Up to five rivals</small></button>
        <button class="big-btn blue" data-a="party"${partyAttr}><span class="t">${ICON.people}<b class="outline">Party</b></span><small class="outline">Play with friends</small></button>
        <button class="big-btn blue" data-a="daily"><span class="t">${ICON.sun}<b class="outline">Daily course</b></span><small class="outline">${dayDone ? `Today: ${vsPar(prefs.dayBest - 100)}` : 'Finish it for 100 coins'}</small></button>
        <button class="big-btn blue" data-a="pick"><span class="t">${ICON.grid}<b class="outline">Practice</b></span><small class="outline">Pick any hole</small></button>
      </div>
    </div>
    <div class="corner"><button class="tile" data-a="style">${ICON.brush}<span class="outline">Ball style</span></button>${toggles()}</div><p class="made">Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></p>
  </div>`, {
    course: () => startSolo(randomRound(), false),
    bots: () => showBots(), daily: () => startSolo(dailyRound(), false, { daily: true }), style: () => showStyle(),
    pick: () => showPick(),
    party: () => showParty(),
    ...toggleActs(() => showHome())
  });
}
function showBots() {
  const row = (label, key, list) => `<div class="pickrow"><span>${label}</span><div class="seg" role="group">${list.map(([v, l]) => `<button class="${prefs[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  menuScreen(`<div class="center"><div class="panel narrow">
    <div class="head"><button class="icon-btn" data-a="home">${ICON.back}</button><h2 class="outline">Beat the bots</h2></div>
    <p class="dim">Everyone plays at the same time. Lowest score wins, and winning pays coins.</p>
    ${row('Rivals', 'rivals', [[1, '1'], [3, '3'], [5, '5']])}${row('Skill', 'level', [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']])}${row('Holes', 'len', [[3, '3'], [6, '6'], [9, '9']])}
    <button class="btn yellow wide" data-a="go">${ICON.play}<span>Start</span></button>
  </div></div>`, { home: () => showHome(), go: () => startSolo(randomRound(prefs.len), false, { rivals: prefs.rivals }) });
  app.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { prefs[b.dataset.k] = Number(b.dataset.v); savePrefs(); sfx.click(); showBots(); }));
}
// ---------- ball patterns and trails, bought with coins
function drawBall(c, id) {
  const g = c.getContext('2d'), s = c.width, r = s * 0.44, map = paintBall(id), src = map.getContext('2d').getImageData(0, 0, map.width, map.height).data, out = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const nx = (x + 0.5 - s / 2) / r, ny = (y + 0.5 - s / 2) / r, d = nx * nx + ny * ny; if (d > 1) continue;
    const nz = Math.sqrt(1 - d), u = ((Math.atan2(nx, nz) / 6.283 + 1.25) % 1), v = Math.acos(-ny) / Math.PI, k = (Math.floor((1 - v) * (map.height - 1)) * map.width + Math.floor(u * (map.width - 1))) * 4, o = (y * s + x) * 4, l = 0.62 + 0.45 * Math.max(0, -nx * 0.4 - ny * 0.6 + nz * 0.68), hi = Math.pow(Math.max(0, -nx * 0.42 - ny * 0.56 + nz * 0.71), 40) * 150;
    out.data[o] = src[k] * l + hi; out.data[o + 1] = src[k + 1] * l + hi; out.data[o + 2] = src[k + 2] * l + hi; out.data[o + 3] = Math.min(1, (1 - Math.sqrt(d)) * r) * 255;
  }
  g.putImageData(out, 0, 0);
}
function showStyle() {
  const card = (kind, list, own, now) => list.map((x, i) => { const has = own.includes(i); return `<button class="look ${now === i ? 'on' : ''}" data-kind="${kind}" data-i="${i}">${kind === 'skin' ? '<canvas width="88" height="88"></canvas>' : `<span class="tr">${(x.cols || ['#ffffff40']).concat(x.cols || [], x.cols || []).slice(0, 6).map((c, j) => `<i style="background:${c};--s:${24 - j * 3}px"></i>`).join('')}</span>`}<b>${x.n}</b><em>${now === i ? 'In use' : has ? 'Use' : `${ICON.coin}${x.c}`}</em></button>`; }).join('');
  menuScreen(`<div class="center"><div class="panel pick">
    <div class="head"><button class="icon-btn" data-a="home">${ICON.back}</button><h2 class="outline">Ball style</h2><p class="chip coins">${ICON.coin}<span id="coins">${prefs.coins}</span></p></div>
    <div class="looks"><h3>Patterns</h3><div class="lk">${card('skin', SKINS, prefs.skins, prefs.skin)}</div><h3>Trails</h3><div class="lk">${card('trail', TRAILS, prefs.trails, prefs.trail)}</div></div>
    <p class="dim">Earn coins by finishing holes, collecting them on the course, winning against bots and playing the daily course.</p>
  </div></div>`, { home: () => showHome() });
  app.querySelectorAll('.look').forEach((b) => {
    const kind = b.dataset.kind, i = Number(b.dataset.i), own = kind === 'skin' ? prefs.skins : prefs.trails, item = (kind === 'skin' ? SKINS : TRAILS)[i];
    if (kind === 'skin') drawBall(b.querySelector('canvas'), i);
    b.addEventListener('click', () => {
      unlock();
      if (!own.includes(i)) { if (prefs.coins < item.c) { toast(`You need ${item.c - prefs.coins} more coins.`); sfx.lip(0.5); return; } prefs.coins -= item.c; own.push(i); sfx.buy(); } else sfx.click();
      prefs[kind] = i; savePrefs(); const top = $('.looks').scrollTop; showStyle(); $('.looks').scrollTop = top;
    });
  });
}
function toggles() {
  return `<button class="tile" data-a="sound">${prefs.mute ? ICON.mute : ICON.sound}<span class="outline">${prefs.mute ? 'Sound off' : 'Sound on'}</span></button>
    <button class="tile" data-a="quality">${ICON.gauge}<span class="outline">${prefs.low ? 'Fast look' : 'Best look'}</span></button>`;
}
function toggleActs(redraw) {
  return {
    sound: () => { prefs.mute = !prefs.mute; setMuted(prefs.mute); savePrefs(); redraw(); },
    quality: () => { prefs.low = !prefs.low; view.setLow(prefs.low); savePrefs(); redraw(); }
  };
}
function showParty() {
  menuScreen(`<div class="center"><div class="panel narrow">
    <div class="head"><button class="icon-btn" data-a="home">${ICON.back}</button><h2 class="outline">Party</h2></div>
    <p class="dim">Play with up to five friends. Everyone plays each hole at the same time.</p>
    <div class="stack"><button class="big-btn yellow" data-a="create"><span class="t">${ICON.plus}<b class="outline">Create a party</b></span><small class="outline">Get a code to share</small></button>
    <button class="big-btn blue" data-a="join"><span class="t">${ICON.enter}<b class="outline">Join a party</b></span><small class="outline">Type a friend’s code</small></button></div>
  </div></div>`, { home: () => showHome(), create: () => connect('NEW'), join: () => showJoin() });
}
function showPick() {
  leaveParty(true);
  G.mode = 'home';
  menuScreen(`<div class="center"><div class="panel pick">
    <div class="head"><button class="icon-btn" data-a="home">${ICON.back}</button><h2 class="outline">Practice a hole</h2></div>
    <div class="holes">${HOLES.map((h, i) => `<button class="hole-card t${h.theme}" data-h="${i}"><canvas class="mini" width="120" height="120"></canvas><b class="num outline">${i + 1}</b><span class="tags">${moving(i) ? `<i>${ICON.mill}Moving</i>` : ''}${watery(i) ? `<i>${ICON.wave}Water</i>` : ''}</span><span class="nm outline">${h.name}</span><span class="meta">Par ${h.par}${prefs.best[i] ? `  ·  Best ${prefs.best[i]}` : ''}</span>${showStars(starsFor(i))}</button>`).join('')}</div>
  </div></div>`, { home: () => showHome() });
  app.querySelectorAll('[data-h]').forEach((b) => {
    drawMini(b.querySelector('canvas'), Number(b.dataset.h));
    b.addEventListener('click', () => { unlock(); sfx.click(); startSolo([Number(b.dataset.h)], true); });
  });
}
const MINI = { '.': 0, S: 0, H: 0, o: 0, x: 0, X: 0, m: 0, M: 0, ':': '#f1d897', '~': '#3aa9e6', '#': '#0b2556', '>': '#ffd447', '<': '#ffd447', '^': '#ffd447', v: '#ffd447', i: '#b9ecff', u: '#7b5cff', A: '#ff8a1f', B: '#2fd0ff' };
function drawMini(c, i) {
  const P = getHole(i), g = c.getContext('2d'), size = Math.min(c.width / P.w, c.height / P.h), ox = (c.width - P.w * size) / 2, oy = (c.height - P.h * size) / 2;
  const gr = THEMES[P.theme].grass, ramp = '#ffffff90';
  g.clearRect(0, 0, c.width, c.height);
  for (const t of P.tiles) {
    if (!t) continue;
    if ('nesw'.includes(t.k)) { g.fillStyle = gr[0]; g.fillRect(ox + t.c * size, oy + t.r * size, size + 0.5, size + 0.5); }
    g.fillStyle = MINI[t.k] || ('nesw'.includes(t.k) ? ramp : gr[(t.c + t.r) % 2]);
    g.fillRect(ox + t.c * size, oy + t.r * size, size + 0.5, size + 0.5);
  }
  g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath();
  for (const w of P.walls) { g.moveTo(ox + w.x1 * size, oy + w.z1 * size); g.lineTo(ox + w.x2 * size, oy + w.z2 * size); }
  g.stroke();
  const dotAt = (x, z, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(ox + x * size, oy + z * size, r, 0, 7); g.fill(); };
  for (const b of P.bumpers) dotAt(b.x, b.z, size * 0.18, '#ff5a6e');
  for (const s of [...P.spinners, ...P.sliders]) dotAt(s.x, s.z, size * 0.24, '#ff8c2e');
  dotAt(P.cup.x, P.cup.z, Math.max(2.5, size * 0.2), '#0b2556');
  dotAt(P.start.x, P.start.z, Math.max(2.5, size * 0.17), '#ffffff');
}
function showJoin() {
  menuScreen(`<div class="center"><div class="panel narrow join">
    <div class="head"><button class="icon-btn" data-a="party">${ICON.back}</button><h2 class="outline">Join a party</h2></div>
    <p class="dim">Type the six letter code from the host.</p>
    <label class="boxes">${'<span></span>'.repeat(6)}<input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <button class="btn yellow wide" data-a="go" disabled>${ICON.enter}<span>Join</span></button>
  </div></div>`, { party: () => showParty(), go: () => go() });
  const input = $('#code'), boxes = [...app.querySelectorAll('.boxes span')], btn = app.querySelector('[data-a="go"]');
  const go = () => { if (input.value.length === 6) connect(input.value); };
  const draw = () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
    boxes.forEach((s, i) => { s.textContent = input.value[i] || ''; s.classList.toggle('cur', i === Math.min(5, input.value.length) && document.activeElement === input); });
    btn.disabled = input.value.length !== 6;
  };
  input.addEventListener('input', draw);
  input.addEventListener('focus', draw);
  input.addEventListener('blur', draw);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  input.focus();
  draw();
}

// ---------- overlay on top of the course
let overlayActs = {};
function overlay(html, acts = {}, keepHud = false, kind = '') {
  closeOverlay();
  freeMouse();
  endAim();
  G.overlay = true; G.overlayKind = kind;
  const el = document.createElement('div');
  el.className = 'overlay';
  el.innerHTML = `<div class="panel">${html}</div>`;
  app.appendChild(el);
  overlayActs = acts;
  el.querySelector('.btn.yellow')?.focus();
  if (!keepHud) hud?.classList.add('dim-hud');
}
function closeOverlay() {
  app.querySelector('.overlay')?.remove();
  hud?.classList.remove('dim-hud');
  G.overlay = false; G.overlayKind = '';
}
function showMenu() {
  if (G.overlay) return;
  const solo = G.mode === 'solo';
  overlay(`<div class="result">
    <p class="kicker">${solo ? 'Paused' : 'Party'}</p><h2 class="outline">Menu</h2>
    <div class="stack">
      <button class="btn yellow" data-a="resume">${ICON.play}<span>Back to the hole</span></button>
      ${solo && !G.rivals.length && !G.daily ? `<button class="btn blue" data-a="restart">${ICON.turn}<span>Restart this hole</span></button>` : ''}
      <button class="btn blue" data-a="quit">${ICON.back}<span>${solo ? 'Quit to home' : 'Leave party'}</span></button>
    </div>
    <div class="foot">${toggles()}</div>
    <p class="keys">Mouse: aim  ·  Hold and pull back: power  ·  Space: putt with the keyboard  ·  A D: turn  ·  R: face the flag  ·  C: whole hole  ·  Z: take a shot back in practice  ·  1 to 6: reactions in a party  ·  Esc: free the mouse</p></div>`, {
    resume: () => closeOverlay(),
    restart: () => { closeOverlay(); G.card.length = G.hi; playSoloHole(G.hi); },
    quit: () => (solo ? showHome() : leaveParty()),
    ...toggleActs(() => { closeOverlay(); showMenu(); })
  });
}

// ---------- heads-up display
function renderHud() {
  document.body.classList.add('playing');
  app.className = 'play';
  app.innerHTML = `<div class="hud">
    <div class="who" id="who"></div>
    <div class="tag"><span class="hn outline" id="hn"></span><span class="tx"><b class="outline" id="tn"></b><em id="tsub"></em></span></div>
    <div class="dist" id="dist"><b></b></div>
    <div class="bl">
      <div class="score">
        <div class="st"><span class="badge flag">${ICON.flag}</span><span><em>Par</em><b class="outline" id="par"></b></span></div>
        <div class="st"><span class="badge ball"></span><span><em>Strokes</em><b class="outline" id="strokes"></b></span></div>
        <div class="st" id="timer-line" hidden><span class="badge clock">${ICON.clock}</span><span><em>Time</em><b class="outline" id="timer"></b></span></div>
      </div>
      <div class="pips" id="pips"></div>
      <div class="meter"><div class="bar" id="power"><i></i><s></s><s></s><s></s></div><b class="pct outline" id="pct">0%</b></div>
    </div>
    <div class="purse">${ICON.coin}<b class="outline" id="coins">${prefs.coins}</b></div>
    ${G.mode === 'party' ? `<div class="emotes">${EMOTES.map((e, i) => `<button data-e="${i}"><span data-plain>${e}</span></button>`).join('')}</div>` : ''}
    <div class="br">
      <button class="round" data-a="zin">${ICON.plus}<em class="outline">+</em></button>
      <button class="round" data-a="zout">${ICON.minus}<em class="outline">-</em></button>
      <button class="round" data-a="face">${ICON.turn}<em class="outline">R</em></button>
      <button class="round" data-a="cam">${ICON.camera}<em class="outline">C</em></button>
      <button class="round" data-a="menu">${ICON.gear}<em class="outline">Esc</em></button>
    </div>
    <p class="hint outline" id="hint"></p>
    <div class="banner" id="banner"><b class="outline"></b><span class="outline"></span></div>
  </div>`;
  hud = app.querySelector('.hud');
  hud.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => { emote(Number(b.dataset.e)); b.blur(); }));
  actions = {
    menu: () => showMenu(),
    cam: () => { view.cam.over = !view.cam.over; },
    face: () => faceFlag(),
    zin: () => view.zoom(0.85),
    zout: () => view.zoom(1.18)
  };
  updateHud();
}
function faceFlag() { const b = myBall(); if (b && G.P) { view.cam.over = false; view.face(b.x, b.z, G.P.cup.x, G.P.cup.z); } }
function updateHud() {
  if (!hud || !G.P) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
  set('hn', G.practice ? G.holes[0] + 1 : G.hi + 1);
  set('tn', G.P.name);
  set('tsub', G.practice ? 'Practice' : `Hole ${G.hi + 1} of ${G.holes.length}`);
  set('par', G.P.par);
  const used = Math.min(G.strokes, MAX_STROKES);
  set('strokes', used);
  // One pip per stroke of par: filled as strokes are used, red once over par.
  const pips = document.getElementById('pips'), want = Math.max(G.P.par, used);
  const ph = Array.from({ length: want }, (_, i) => `<i class="${i < used ? (i >= G.P.par ? 'over' : 'used') : ''}"></i>`).join('');
  if (pips.dataset.h !== ph) { pips.dataset.h = ph; pips.innerHTML = ph; }
  let html;
  if (G.mode === 'party' && party?.state) {
    const m = party.state;
    html = m.players.map((p) => `<div class="pill ${p.col === m.you ? 'me' : ''} ${p.done ? 'done' : ''}" style="--c:${COLOURS[p.col]}"><span class="pc">${ICON.user}</span><b class="outline">${NAMES[p.col]}${p.col === m.you ? ' (you)' : ''}</b><em class="outline">${p.strokes}</em>${p.done ? ICON.check : ''}</div>`).join('');
  } else html = `<div class="pill me" style="--c:#ffc531"><span class="pc">${ICON.user}</span><b class="outline">You</b><em class="outline">${Math.min(G.strokes, MAX_STROKES)}</em>${G.done && G.rivals.length ? ICON.check : ''}</div>` + G.rivals.map((r) => `<div class="pill ${r.done ? 'done' : ''}" style="--c:${r.color}"><span class="pc">${ICON.bot}</span><b class="outline">${r.name}</b><em class="outline">${Math.min(r.strokes, MAX_STROKES)}</em>${r.done ? ICON.check : ''}</div>`).join('');
  const who = document.getElementById('who');
  if (who.dataset.h !== html) { who.dataset.h = html; who.innerHTML = html; }
  updateLive();
}
function updateLive() {
  if (!hud || !G.P) return;
  const b = myBall();
  let text = '';
  if (G.mode === 'party' && party?.state?.phase !== 'hole') text = '';
  else if (G.mode === 'party' && holeTick() < 0) text = 'Get ready';
  else if (G.replay) text = '';
  else if (G.done && G.mode === 'solo' && G.rivals.length && !G.overlay) text = 'Waiting for the others to finish';
  else if (G.done && G.mode === 'party') text = 'Waiting for the others to finish';
  else if (canShoot() && !aim.on) text = locked ? 'Hold the left button and pull back' : 'Click to aim with the mouse';
  const hint = document.getElementById('hint');
  if (hint.textContent !== text) hint.textContent = text;
  const line = document.getElementById('timer-line');
  if (G.mode === 'party' && party?.state?.phase === 'hole') {
    const left = Math.min(150, Math.max(0, Math.ceil((party.state.deadline - (Date.now() + G.offset)) / 1000)));
    line.hidden = false;
    line.classList.toggle('low', left <= 20);
    const t = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, el = document.getElementById('timer');
    if (el.textContent !== t) el.textContent = t;
  } else line.hidden = true;
  void b;
}
function setPower(p) {
  const el = document.getElementById('power');
  if (!el) return;
  el.firstElementChild.style.width = `${Math.round(p * 100)}%`;
  el.firstElementChild.style.background = `linear-gradient(90deg,#3ddc84,hsl(${120 - p * 120} 92% 55%))`;
  const pct = document.getElementById('pct'), t = `${Math.round(p * 100)}%`;
  if (pct.textContent !== t) pct.textContent = t;
}
function banner(title, sub) {
  const el = document.getElementById('banner');
  if (!el) return;
  el.firstElementChild.textContent = title;
  el.lastElementChild.textContent = sub;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}
// The yellow diamond over the flag shows how far away the cup is.
function updateMarker() {
  const el = document.getElementById('dist'), b = myBall();
  if (!el || !G.P) return;
  const p = view.project(G.P.cup.x, G.P.cup.y + 1.05, G.P.cup.z);
  const show = p.ok && b && !b.gone && !G.done;
  el.style.display = show ? '' : 'none';
  if (!show) return;
  el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
  const d = Math.max(0, Math.round(Math.hypot(b.x - G.P.cup.x, b.z - G.P.cup.z)));
  if (d !== lastDist) { lastDist = d; el.firstElementChild.textContent = `${d}m`; }
}

// ---------- aiming: the camera sits behind the ball and the ball goes where the camera looks.
// Move the mouse to turn. Hold the left button and pull the mouse back to set the power, then let go.
function beginAim(src) {
  if (!canShoot() || aim.on) return;
  view.fly(false);
  aim.on = true; aim.pow = 0; aim.src = src; aim.t0 = performance.now();
  view.cam.over = false;
  updateLive();
}
function endAim() {
  aim.on = false; aim.pow = 0; aim.src = '';
  setPower(0);
}
function release() {
  if (!aim.on) return;
  const pow = aim.pow;
  endAim();
  if (pow < 0.02 || !canShoot()) { updateLive(); return; }
  const shot = cleanShot(view.cam.yaw, pow);
  if (!shot) return;
  if (G.mode === 'party') partyShoot(shot[0], shot[1]); else soloShot(shot[0], shot[1]);
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && aim.on && aim.src === 'mouse') endAim();
  updateLive();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let rightDrag = false;
canvas.addEventListener('pointerdown', (e) => {
  unlock();
  if (!G.P || G.overlay) return;
  view.fly(false);
  if (e.button === 2) { if (aim.on) endAim(); else rightDrag = true; return; }
  if (e.button !== 0) return;
  if (!locked && canvas.requestPointerLock) {
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch {}
  } else if (!locked) {
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  }
  beginAim('mouse');
});
canvas.addEventListener('pointermove', (e) => {
  if (!G.P || G.overlay) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  if (aim.on && aim.src === 'mouse') {
    // While charging, side to side still steers and back and forth sets the power.
    aim.pow = Math.min(1, Math.max(0, aim.pow + dy / 260));
    setPower(aim.pow);
    view.orbit(dx * 0.0032, 0);
    return;
  }
  if (locked || rightDrag) view.orbit(dx * 0.0032, dy * 0.0022);
});
canvas.addEventListener('pointerup', (e) => {
  if (e.button === 2) { rightDrag = false; return; }
  if (e.button === 0 && aim.src === 'mouse') release();
});
canvas.addEventListener('pointercancel', () => { rightDrag = false; if (aim.src === 'mouse') endAim(); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
const held = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input')) return;
  if (e.key === 'Escape') {
    if (aim.on) { endAim(); return; }
    if (G.overlay && G.mode === 'solo' && overlayActs.resume) { closeOverlay(); return; }
    if (hud && !G.overlay) { showMenu(); return; }
  }
  if (!hud || G.overlay) return;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) { held.add(k); e.preventDefault(); }
  if (k === ' ' && !e.repeat) { e.preventDefault(); unlock(); beginAim('key'); }
  if (k === 'c') view.cam.over = !view.cam.over;
  if (k === 'r') faceFlag();
  if (k === 'z') undoShot();
  if (/^[1-6]$/.test(k) && !e.repeat) emote(Number(k) - 1);
  if (k === '+' || k === '=') view.zoom(0.85);
  if (k === '-') view.zoom(1.18);
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  held.delete(k);
  if (k === ' ' && aim.src === 'key') release();
});
addEventListener('blur', () => { held.clear(); if (aim.on) endAim(); });

// ---------- main loop (only draws while a hole is open)
let lastFrame = 0, guideAt = 0, guideOn = false;
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden || !G.P) { lastFrame = now; return; }
  const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  const turn = (held.has('arrowleft') || held.has('a') ? -1 : 0) + (held.has('arrowright') || held.has('d') ? 1 : 0);
  const tilt = (held.has('arrowup') || held.has('w') ? -1 : 0) + (held.has('arrowdown') || held.has('s') ? 1 : 0);
  if (turn || tilt) view.orbit(turn * dt * 1.6, tilt * dt * 0.8);
  if (aim.on && aim.src === 'key') { aim.pow = Math.min(1, (now - aim.t0) / 1400); setPower(aim.pow); }
  if (aim.on && !canShoot()) endAim();
  rivalTurn(now);
  updateBalls(now);
  const b = myBall();
  if (b && !view.cam.over) view.follow(b.x, b.z);
  view.flagFade(b && !b.gone ? Math.hypot(b.x - G.P.cup.x, b.z - G.P.cup.z) : 9);
  view.setAim(!!b && canShoot(), b?.x, b?.z, view.cam.yaw, aim.pow);
  // While the shot is pulled back, dots show the first second or so of where it would go, bounces and all.
  if (aim.on && aim.pow > 0.03 && b) {
    if (now - guideAt > 45) { guideAt = now; const sh = cleanShot(view.cam.yaw, aim.pow); view.setGuide(simulate(G.P, b.x, b.z, sh[0], sh[1], Math.max(0, holeTick()), true, 132).path); guideOn = true; }
  } else if (guideOn) { guideOn = false; view.setGuide(null); }
  moveBubbles(now);
  if (now - lastHud > 250) { lastHud = now; updateLive(); }
  view.frame(clock(), false);
  updateMarker();
}

// ---------- start
async function boot() {
  await loadPrefs();
  setMuted(prefs.mute);
  if (prefs.low) view.setLow(true);
  try { await Promise.race([document.fonts.load('16px Inter'), new Promise((r) => setTimeout(r, 2500))]); } catch {}
  showHome();
  document.body.classList.add('ready');
  requestAnimationFrame(loop);
}
boot();
