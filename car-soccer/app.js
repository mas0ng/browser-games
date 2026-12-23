// Car Soccer: screens, driving controls, camera and sound. Bot matches run here with the shared engine. In a party
// the server runs the match, and this page guesses ahead with the same engine so steering feels instant.
import { $, $$, esc, clamp, lerp, setText, toast, seg, vault, audio, party, partyPanel, wirePartyPanel, codeTiles, wireCode, kickButton, binder, keyCode } from '../shared/kit.js';
import { partyTab } from '../shared/party.js';
import * as G from './engine.js';
import { createView, TEAM, PAINTS, BODIES, TRAILS, packLook, unpackLook } from './view.js';

const { K, DT } = G, app = $('#app');
const prefs = { name: '', look: packLook(0, 0, 0), size: 2, mins: 3, level: 1, mute: false, quality: 'auto', ballcam: true, far: 1, fov: 66, shake: true, binds: {}, played: 0, won: 0, goals: 0, saves: 0, seen: false };
const store = vault('car-soccer', prefs), save = () => store.save();
const NAMES = ['Blue', 'Orange'];

let view = null, mode = 'home', sim = null, me = 0, paused = false;
let acc = 0, seq = 0, history = [], unsent = [], rec = [], goalInfo = null;
const cam = { x: 0, y: 6, z: 20, dx: 1, dz: 0, lx: 0, ly: 1, lz: 0, shake: 0, fov: 66, p: 0, ux: 0, uy: 1, uz: 0 };

// ---------- controls
const B = binder([['fwd', 'Drive forwards', ['KeyW', 'ArrowUp']], ['back', 'Reverse', ['KeyS', 'ArrowDown']], ['left', 'Steer left', ['KeyA', 'ArrowLeft']], ['right', 'Steer right', ['KeyD', 'ArrowRight']], ['jump', 'Jump', ['Space', 'Mouse2']], ['boost', 'Boost', ['ShiftLeft', 'Mouse0']], ['rollL', 'Slide, roll left', ['KeyQ']], ['rollR', 'Slide, roll right', ['KeyE']], ['cam', 'Ball camera', ['KeyC']]], prefs, () => save());
const keys = B.held, BITS = { fwd: K.F, back: K.B, left: K.L, right: K.R, jump: K.J, boost: K.N, rollL: K.Q, rollR: K.E };
let padWas = 0;
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
const playing = () => sim && mode !== 'home' && !paused && !$('.sheet');
addEventListener('keydown', (e) => {
  audio.unlock();
  if (typing() || (e.ctrlKey && !B.on('ControlLeft')) || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && mode !== 'home' && sim) { e.preventDefault(); return pause(!$('.sheet')); }
  if (!playing()) return;
  if (B.on(e.code)) { e.preventDefault(); press(e.code, e.repeat); }
  else if (e.repeat) return;
  else if (e.code === 'KeyM') { prefs.mute = !prefs.mute; audio.mute(prefs.mute); save(); }
  else if (mode === 'practice' && ['KeyR', 'KeyT', 'KeyG'].includes(e.code)) placePractice(e.code);
});
function press(code, again) { const id = B.on(code); keys.add(keyCode(code)); if (again) return; if (id === 'cam') flipCam(); else if (id === 'jump' && mode !== 'party' && inReplay()) sim.pt = 1; }
addEventListener('keyup', (e) => { keys.delete(keyCode(e.code)); B.sync(e); });
// Mouse events, not pointer events: those say nothing when a second button goes down or the first of two comes up,
// which left the boost on. Every move also checks what is really held, in case a button came up outside the page.
addEventListener('pointerdown', () => audio.unlock());
addEventListener('mousedown', (e) => { if (playing() && e.target.id === 'view') { e.preventDefault(); press('Mouse' + e.button); } });
for (const t of ['mouseup', 'mousemove', 'mouseenter']) document.addEventListener(t, B.sync);
addEventListener('contextmenu', (e) => { if (e.target.id === 'view') e.preventDefault(); });
const letGo = () => { keys.clear(); if (mode === 'party' && sim && !sim.over) { history.push([++seq, 0]); P.send({ t: 'i', n: seq, k: [...unsent, 0] }); unsent = []; } };
addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
function flipCam() { prefs.ballcam = !prefs.ballcam; save(); note(prefs.ballcam ? 'Ball camera on' : 'Ball camera off'); }
function input() {
  let k = 0;
  for (const c of keys) k |= BITS[B.on(c)] || 0;
  const p = navigator.getGamepads?.()?.[0];
  if (p) {
    const b = (i) => p.buttons[i]?.value > 0.3, x = p.axes[0] || 0, y = p.axes[1] || 0, c = sim?.car(me);
    if (x < -0.3) k |= K.L; if (x > 0.3) k |= K.R; if (b(7)) k |= K.F; if (b(6)) k |= K.B; if (b(0)) k |= K.J; if (b(1)) k |= K.N; if (b(2)) k |= K.D; if (b(4)) k |= K.Q; if (b(5)) k |= K.E;
    if (c && !c.ground) { if (y < -0.35) k |= K.F; if (y > 0.35) k |= K.B; }
    if (b(3) && !padWas) flipCam(); padWas = b(3);
  }
  if ((k & 3) === 3) k &= ~3; if ((k & 12) === 12) k &= ~12;
  return k;
}

// ---------- sound
let hum = null, jet = null;
const near = (p) => { const d = Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z); return clamp(1.25 - d / 90, 0.06, 1); };
const where = (id) => { const c = sim?.car(id); return c ? near(c.p) : 0.3; };
const snd = {
  hit(v, k) { audio.tone(170 + v * 3, 0.16, { type: 'triangle', to: 60, vol: clamp(v / 40, 0.08, 0.55) * k }); audio.noise(0.07, { freq: 900, vol: clamp(v / 60, 0.05, 0.4) * k }); },
  wall(v, k) { audio.tone(120, 0.14, { to: 50, vol: clamp(v / 60, 0.03, 0.3) * k }); },
  jump(k) { audio.noise(0.13, { freq: 500, to: 1300, vol: 0.22 * k }); },
  flip(k) { audio.noise(0.24, { freq: 400, to: 2200, vol: 0.28 * k }); },
  pad(big) { audio.tone(520, 0.09, { type: 'square', vol: 0.06 }); audio.tone(big ? 1040 : 780, 0.16, { type: 'square', vol: 0.07, at: 0.06 }); },
  goal() { audio.noise(1.1, { type: 'lowpass', freq: 700, to: 60, vol: 0.8 }); audio.tone(80, 0.8, { to: 30, vol: 0.6 }); for (const [f, a] of [[392, 0.15], [523, 0.3], [659, 0.45], [784, 0.6]]) audio.tone(f, 0.5, { type: 'square', vol: 0.08, at: a }); audio.noise(2.4, { freq: 1100, q: 0.4, vol: 0.18, at: 0.1 }); },
  wreck(k) { audio.noise(0.6, { type: 'lowpass', freq: 1400, to: 80, vol: 0.6 * k }); },
  beep(hi) { audio.tone(hi ? 880 : 440, hi ? 0.4 : 0.16, { type: 'square', vol: 0.1 }); },
  cheer() { audio.noise(1.2, { freq: 1300, q: 0.5, vol: 0.12 }); }
};
function motor(c) {
  if (!audio.ctx) return;
  if (!hum) { hum = audio.hum('sawtooth', 60, 340); jet = audio.hum('noise', 0, 900); }
  if (!hum) return;
  const on = c && !c.dead && !paused && sim.phase !== 'over', s = c ? Math.hypot(...c.v) : 0;
  hum.pitch(46 + s * 3 + (c?.ground ? 0 : 24)); hum.vol(on ? 0.05 + s * 0.0012 : 0); jet.vol(on && c.burn ? 0.16 : 0);
}

// ---------- starting and stopping
function clear() { sim = null; me = 0; paused = false; history = []; unsent = []; rec = []; goalInfo = null; acc = 0; motor(null); view.fx.clear(); $$('.sheet').forEach((x) => x.remove()); }
function start(practice) {
  P.leave(); clear();
  mode = practice ? 'practice' : 'bots';
  sim = new G.Sim({ size: prefs.size, mins: prefs.mins, level: prefs.level, bots: !practice, practice });
  let id = 1; me = id++;
  sim.add(me, 'You', 0, { look: prefs.look });
  if (!practice) sim.fillBots(() => id++);
  sim.kickoff(); enter();
}
function enter() {
  view.setCars(sim.cars); hud(); snapCam();
  if (!prefs.seen) { prefs.seen = true; save(); if (mode !== 'party') help(); }
}
function placePractice(k) {
  const c = sim.car(me), b = sim.ball, f = Math.hypot(c.f[0], c.f[2]) || 1, fx = c.f[0] / f, fz = c.f[2] / f;
  const x = clamp(c.p[0] + fx * 16, -76, 76), z = clamp(c.p[2] + fz * 16, -56, 56);
  b.p = [x, k === 'KeyR' ? G.BR : 6, z]; b.v = k === 'KeyR' ? [0, 0, 0] : k === 'KeyT' ? [fx * 15, 13, fz * 15] : [-fx * 6, 11, -fz * 6]; b.w = [0, 0, 0];
  sim.phase = 'play';
}

// ---------- screens
let tab = '';
const LV = ['Easy', 'Normal', 'Hard'];
function home(open = '') {
  P.leave(); clear(); mode = 'home'; tab = typeof open === 'string' ? open : '';
  const nav = (id, label) => `<button type="button" data-tab="${id}" class="${tab === id ? 'on' : ''}">${label}</button>`;
  app.innerHTML = `<div class="lounge ${tab ? 'open' : ''}"><header><h1>Car Soccer</h1></header>
    <nav class="stack"><button class="main" id="go" type="button">Kick off<small id="sum">${prefs.size} v ${prefs.size}, ${LV[prefs.level]} bots, ${prefs.mins} minutes</small></button>
      ${nav('match', 'Match setup')}${nav('garage', 'Garage')}${partyTab(nav('party', 'Party'))}<button id="free" type="button">Free practice</button><div class="duo">${nav('keys', 'Controls')}${nav('set', 'Settings')}</div></nav>
    <div id="drawer" hidden></div>
    <footer>${prefs.played ? `Won ${prefs.won} of ${prefs.played}. Goals ${prefs.goals}. Saves ${prefs.saves}. ` : ''}Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></footer></div>`;
  $('#go').onclick = () => start(false); $('#free').onclick = () => start(true);
  $$('[data-tab]').forEach((b) => b.onclick = () => { tab = tab === b.dataset.tab ? '' : b.dataset.tab; $$('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab)); drawer(); });
  showroom(); drawer();
}
const KEYS = () => `<div class="keys"><b>${B.one('fwd')} ${B.one('back')}</b><span>Drive and reverse. In the air, tip the nose</span><b>${B.one('jump')}</b><span>Jump. Hold to go higher, press again to jump twice</span>
    <b>${B.one('left')} ${B.one('right')}</b><span>Steer. In the air, turn</span><b>${B.one('jump')} + steer</b><span>In the air, flip that way for speed and hard hits</span>
    <b>${B.name('boost')}</b><span>Boost. Aim the nose up in the air to fly</span><b>${B.one('cam')}</b><span>Ball camera on or off</span>
    <b>${B.one('rollL')} ${B.one('rollR')}</b><span>Slide round tight corners. In the air, roll</span><b>Esc</b><span>Pause</span></div>
    <p class="note">Controllers work too. Hit someone at top speed to wreck them. Glowing orbs fill your boost, small plates add a little.</p>`;
function drawer() {
  const d = $('#drawer'), L = unpackLook(prefs.look); d.hidden = !tab; $('.lounge').classList.toggle('open', !!tab); if (!tab) return;
  d.className = 'drawer ' + (tab === 'garage' ? 'low' : ''); d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  if (tab === 'match') d.innerHTML = `<h2>Match setup</h2><div class="picks">${[[1, 'Just you and one bot'], [2, 'One team mate each'], [3, 'Full teams, more chaos']].map(([n, t]) => `<button type="button" data-seg="size" data-v="${n}" class="${prefs.size === n ? 'on' : ''}">${n} v ${n}<small>${t}</small></button>`).join('')}</div>
    <div class="duo"><div class="field"><span>Bots</span>${seg('level', LV.map((x, i) => [i, x]), prefs.level)}</div><div class="field"><span>Minutes</span>${seg('mins', [[2, 2], [3, 3], [5, 5]], prefs.mins)}</div></div>`;
  else if (tab === 'garage') d.innerHTML = `<div class="garage"><div class="picks cars">${BODIES.map((b, i) => `<button type="button" data-seg="body" data-v="${i}" class="${L.body === i ? 'on' : ''}"><img src="${view.picture(0, packLook(i, L.paint, 0))}" alt=""><span>${b}</span></button>`).join('')}</div>
    <div><div class="field"><span>Boost trail</span>${seg('trail', TRAILS.map((b, i) => [i, b]), L.trail)}</div><div class="field"><span>Trim</span><div class="dots">${PAINTS.map((c, i) => `<button type="button" data-paint="${i}" class="${i === L.paint ? 'on' : ''}" style="background:${c}" aria-label="Trim colour ${i + 1}"></button>`).join('')}</div></div></div></div>`;
  else if (tab === 'party') { d.innerHTML = `<h2>Play with friends</h2>${partyPanel(prefs.name)}<p class="note">Up to 6 people. Bots fill the empty places.</p>`; wirePartyPanel(P, prefs, save); return; }
  else if (tab === 'keys') { d.innerHTML = `<h2>Controls</h2>${B.html()}<p class="note">Jump and steer together in the air to flip. Slide keys roll the car in the air. Controllers work too.</p>`; B.wire(d); return; }
  else { d.innerHTML = `<h2>Settings</h2>${optionRows()}<p class="note">Auto lowers the detail by itself if your device is struggling.</p>`; wireOptions(d); return; }
  $$('[data-seg]', d).forEach((b) => b.onclick = () => {
    const v = Number(b.dataset.v), k = b.dataset.seg;
    if (k === 'body' || k === 'trail') { const l = unpackLook(prefs.look); l[k] = v; prefs.look = packLook(l.body, l.paint, l.trail); showroom(); } else { prefs[k] = v; $('#sum').textContent = `${prefs.size} v ${prefs.size}, ${LV[prefs.level]} bots, ${prefs.mins} minutes`; }
    save(); mark(b);
  });
  $$('[data-paint]', d).forEach((b) => b.onclick = () => { const l = unpackLook(prefs.look); prefs.look = packLook(l.body, Number(b.dataset.paint), l.trail); save(); showroom(); drawer(); });
}
const mark = (b) => $$('button', b.parentElement).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
let show = null;
function showroom() { show = { id: 'show', team: 0, look: prefs.look, p: [0, G.RIDE, 0], v: [0, 0, 0], f: [1, 0, 0], u: [0, 1, 0], inp: 0 }; view.setCars([show]); }
function sheet(html) { $$('.sheet').forEach((x) => x.remove()); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="panel">${html}</div>`; app.append(s); return s; }
function help() {
  const s = sheet(`<h2>Controls</h2>${KEYS()}<button class="btn" id="ok" type="button">Got it</button>`); s.firstChild.classList.add('land'); paused = true;
  $('#ok', s).onclick = () => { s.remove(); paused = false; }; $('#ok', s).focus({ focusVisible: false });
}
const optionRows = () => `<div class="three"><div class="field"><span>Camera</span>${seg('ballcam', [[true, 'Ball'], [false, 'Car']], prefs.ballcam)}</div><div class="field"><span>Camera distance</span>${seg('far', [[0, 'Near'], [1, 'Normal'], [2, 'Far']], prefs.far)}</div><div class="field"><span>View width</span>${seg('fov', [[58, 'Narrow'], [66, 'Normal'], [74, 'Wide']], prefs.fov)}</div>
  <div class="field"><span>Camera shake</span>${seg('shake', [[true, 'On'], [false, 'Off']], prefs.shake)}</div><div class="field"><span>Graphics</span>${seg('quality', [['auto', 'Auto'], ['low', 'Fast'], ['high', 'Best']], prefs.quality)}</div><div class="field"><span>Sound</span>${seg('mute', [[false, 'On'], [true, 'Off']], prefs.mute)}</div></div>`;
function wireOptions(s) {
  $$('[data-seg]', s).forEach((b) => b.onclick = () => {
    const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'quality' ? v : k === 'far' || k === 'fov' ? Number(v) : v === 'true'; save(); mark(b);
    if (k === 'quality') view.S.setQuality(v); if (k === 'mute') audio.mute(prefs.mute);
  });
}
function pause(on) {
  if (!on) { $$('.sheet').forEach((x) => { if (!x.dataset.stay) x.remove(); }); paused = false; return; }
  if (sim.over) return;
  keys.clear(); if (mode !== 'party') paused = true;
  const s = sheet(`<div class="halves"><div><h2>${mode === 'party' ? 'Menu' : 'Paused'}</h2><div class="stack"><button class="main" id="ok" type="button">Carry on</button>${mode === 'bots' ? '<button id="redo" type="button">Start again</button>' : ''}<button id="out" type="button">Leave</button></div></div><div>${optionRows()}<h3>Controls</h3>${B.html()}</div></div>`);
  s.firstChild.classList.add('land', 'big1'); B.wire(s); if ($('#redo', s)) $('#redo', s).onclick = () => start(false);
  wireOptions(s); $('#ok', s).onclick = () => pause(false); $('#out', s).onclick = () => home();
}

// ---------- the display during a match
function hud() {
  const right = '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" pathLength="100" class="bg"/><circle cx="60" cy="60" r="50" pathLength="100" class="fg" id="arc"/></svg>';
  app.innerHTML = `<div class="hud">
    ${mode === 'practice' ? '<div class="tip">R puts the ball in front of you. T lobs it away. G throws it at you.</div>' : `<div class="score"><b class="t0" id="s0">0</b><span id="clock">0:00</span><b class="t1" id="s1">0</b></div>`}
    <div class="feed" id="feed"></div><div class="big" id="big"></div><div class="replay" id="rep" hidden>Replay${mode === 'party' ? '' : '<i>Space to skip</i>'}</div>
    <div class="boost">${right}<b id="boost">0</b></div><div class="tags" id="tags"></div><div class="point" id="point" hidden></div></div>
    <button class="menu" id="menu" type="button" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>`;
  $('#menu').onclick = () => { $('#menu').blur(); pause(true); };
  tags();
}
function tags() { const t = $('#tags'); if (t) t.innerHTML = sim.cars.filter((c) => c.id !== me).map((c) => `<span class="t${c.team}" data-id="${c.id}">${esc(c.name)}</span>`).join(''); }
function note(text, team = -1) { const f = $('#feed'); if (!f) return; const d = document.createElement('div'); if (team >= 0) d.className = 't' + team; d.textContent = text; f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => d.remove(), 3200); }
function big(text, cls = '', sub = '') { const b = $('#big'); if (!b) return; b.className = 'big ' + cls; b.innerHTML = text === '' ? '' : `<b>${text}</b>${sub ? `<span>${sub}</span>` : ''}`; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
const nameOf = (id) => { const c = sim.car(id); return c ? (c.id === me ? 'You' : c.name) : ''; };
let counted = 0;
function drawHud(c) {
  setText($('#s0'), sim.score[0]); setText($('#s1'), sim.score[1]);
  const t = Math.ceil(sim.time / G.TPS), ck = $('#clock');
  if (ck) { setText(ck, sim.extra ? 'Extra time' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); ck.classList.toggle('low', !sim.extra && t <= 10); }
  if (c) { setText($('#boost'), Math.round(c.boost)); const a = $('#arc'), v = Math.round(c.boost); if (a && a.v !== v) { a.v = v; a.style.strokeDasharray = `${v * 0.75} 100`; } }
  const n = sim.phase === 'count' && !sim.practice ? Math.ceil(sim.pt / 60) : 0;
  if (n !== counted) { counted = n; if (n) { big(n, 'count'); snd.beep(false); } }
  const rep = inReplay(); $('#rep').hidden = !rep;
  $$('#tags span').forEach((el) => {
    const o = sim.car(Number(el.dataset.id)); let on = o && !o.dead && !rep;
    if (on) { const s = view.S.toScreen(o.p[0], o.p[1] + 1.7, o.p[2]), d = Math.hypot(o.p[0] - cam.x, o.p[2] - cam.z); on = s.on && d < 130; if (on) { el.style.transform = `translate(${Math.round(s.x)}px,${Math.round(s.y)}px) translate(-50%,-100%)`; el.style.opacity = clamp(1.3 - d / 120, 0.25, 0.95); } }
    el.style.visibility = on ? '' : 'hidden';
  });
  // An arrow round the edge when the ball is out of view.
  const pt = $('#point'), b = sim.ball.p; let out = false;
  if (!rep && b[1] > -5) {
    const s = view.S.toScreen(...b); out = !s.on;
    if (out) { const d = cam.dir || [1, 0], rx = -d[1], rz = d[0], dx = b[0] - cam.x, dz = b[2] - cam.z, a = Math.atan2(dx * rx + dz * rz, dx * d[0] + dz * d[1]); pt.style.transform = `translate(${innerWidth / 2 + Math.sin(a) * innerWidth * 0.4}px,${innerHeight / 2 - Math.cos(a) * innerHeight * 0.36}px) rotate(${a}rad)`; }
  }
  pt.hidden = !out;
}

// ---------- what happened in the last step
function events(list, local) {
  for (const e of list) {
    const [t, a, b] = e, mine = a === me;
    if (mode === 'party' && local !== (mine && (t === 'jump' || t === 'flip' || t === 'hit' || t === 'pad'))) continue;
    if (t === 'hit') { const v = b; snd.hit(v, where(a)); if (mine) cam.shake = Math.max(cam.shake, clamp(v / 90, 0, 0.35)); const p = sim.ball.p; if (v > 9) view.fx.burst(p[0], p[1], p[2], Math.min(14, 4 + v / 4), 8 + v * 0.2, { col: ['#fff', TEAM[sim.car(a)?.team || 0]], size: 0.35, life: 0.4 }); }
    else if (t === 'wall') snd.wall(a, near(sim.ball.p));
    else if (t === 'jump') snd.jump(where(a)); else if (t === 'flip') snd.flip(where(a));
    else if (t === 'pad') { if (mine) snd.pad(G.PADS[b].big); const p = G.PADS[b]; view.fx.burst(p.x, 1, p.z, 6, 6, { col: '#ffd84a', size: 0.3, life: 0.4 }); }
    else if (t === 'bump') audio.noise(0.09, { freq: 300, vol: 0.3 * where(a) });
    else if (t === 'go') { big('Go!', 'go'); snd.beep(true); }
    else if (t === 'save') { note(mine ? 'Great save!' : `Save by ${nameOf(a)}`, sim.car(a)?.team); if (mine) { snd.cheer(); if (mode !== 'practice') { prefs.saves++; save(); } } }
    else if (t === 'shot') { if (mine) note('Shot on goal', (sim.car(a)?.team || 0)); }
    else if (t === 'extra') { big('Extra time', 'extra', 'Next goal wins'); snd.beep(true); }
    else if (t === 'wreck') { snd.wreck(near([e[3], e[4], e[5]])); view.fx.burst(e[3], e[4], e[5], 40, 18, { col: ['#ffb02e', '#ff5b2e', '#3a3f55'], size: 0.6, life: 0.8, grav: 12 }); note(b === me ? `You wrecked ${nameOf(a)}` : mine ? `Wrecked by ${nameOf(b)}` : `${nameOf(b)} wrecked ${nameOf(a)}`, sim.car(b)?.team); }
    else if (t === 'goal') {
      snd.goal(); cam.shake = 0.9; const last = rec.at(-1)?.b || [a ? -G.L : G.L, 2, 0];
      view.goal(a, last[0], last[1], last[2]); goalInfo = { team: a, frames: rec.slice(-G.REPLAY_T + 10), at: last };
      big('Goal!', 'goal t' + a, b ? `${esc(nameOf(b))}${e[3] ? `, ${e[3]} km/h` : ''}` : `${NAMES[a]} team`);
      if (b === me && mode !== 'practice') { prefs.goals++; save(); }
    } else if (t === 'over') setTimeout(results, 500);
  }
}
const inReplay = () => !!(sim && sim.phase === 'goal' && !sim.practice && goalInfo && sim.pt < G.REPLAY_T);
let stats = null;
function results() {
  if (!sim || $('.sheet[data-stay]')) return;
  const mine = sim.car(me)?.team ?? 0, won = sim.score[mine] > sim.score[1 - mine], rows = (stats || sim.roster()).slice();
  const pts = (r) => r.g * 100 + r.a * 50 + r.s * 60 + r.h * 20, top = rows.slice().sort((a, b) => pts(b) - pts(a))[0];
  prefs.played++; if (won) prefs.won++; save();
  motor(null); if (won) { snd.cheer(); for (let i = 0; i < 4; i++) setTimeout(() => sim && view.fx.burst(cam.x + (Math.random() - 0.5) * 14, cam.y + 3, cam.z + (Math.random() - 0.5) * 14, 30, 12, { col: ['#ffd23f', '#2f8cff', '#ff7a1f', '#fff'], size: 0.4, life: 1.6, grav: 9 }), i * 350); }
  const team = (t) => `<table class="t${t}"><tr><th>${NAMES[t]}</th><th>Goals</th><th>Assists</th><th>Saves</th><th>Shots</th></tr>${rows.filter((r) => r.team === t).sort((a, b) => pts(b) - pts(a)).map((r) => `<tr class="${r.id === me ? 'me' : ''}"><td>${esc(r.id === me ? 'You' : r.name)}${r === top && pts(r) ? '<em>Star player</em>' : ''}</td><td>${r.g}</td><td>${r.a}</td><td>${r.s}</td><td>${r.h}</td></tr>`).join('')}</table>`;
  const s = sheet(`<h2>${won ? 'You win!' : 'You lose'}</h2><div class="tally">${team(mine)}<div class="final"><b class="t${mine}">${sim.score[mine]}</b><b class="t${1 - mine}">${sim.score[1 - mine]}</b></div>${team(1 - mine)}</div>
    <div class="two"><button class="btn quiet" id="out" type="button">Leave</button>${mode !== 'party' ? '<button class="btn" id="again" type="button">Play again</button>' : P.boss ? '<button class="btn" id="again" type="button">Back to the lobby</button>' : '<p class="note">Waiting for the host</p>'}</div>`);
  s.dataset.stay = 1; s.firstChild.classList.add('land', 'ends', won ? 'won' : 'lost');
  $('#out', s).onclick = () => home(); const a = $('#again', s); if (a) { a.onclick = () => (mode === 'party' ? P.send({ t: 'lobby' }) : start(false)); a.focus({ focusVisible: false }); }
}

// ---------- parties
const P = party('cars', {
  wait(h) { clear(); mode = 'party'; showroom(); app.innerHTML = `<div class="home mid"><section class="panel"><h2>${h}</h2><p class="note">One moment.</p></section></div>`; },
  hello() { P.send({ t: 'look', v: prefs.look }); },
  lobby(m) { if (!m.started) { clear(); mode = 'party'; lobby(m); } },
  message(m) {
    if (m.t === 'roster') {
      const fresh = !sim; sim = new G.Sim(m.opts); me = P.me;
      for (const c of m.cars) Object.assign(sim.add(c.id, c.name, c.team, c), { goals: c.g, saves: c.s, shots: c.h, assists: c.a });
      sim.load(m.s); if (fresh) { history = []; unsent = []; seq = Math.max(seq, sim.car(me)?.ack || 0); stats = null; enter(); } else { view.setCars(sim.cars); tags(); }
    } else if (m.t === 's' && sim) sync(m);
    else if (m.t === 'stats') stats = m.cars;
  },
  closed(why) { clear(); mode = 'home'; showroom(); app.innerHTML = `<div class="home mid"><section class="panel"><h2>Left the party</h2><p class="note">${why}</p><button class="btn" id="back" type="button">Back</button></section></div>`; $('#back').onclick = () => home('party'); }
});
// The server's version arrives a moment old. Take it, then replay the inputs it hasn't seen yet.
function sync(m) {
  const before = new Map(sim.cars.map((c) => [c.id, c.dead ? null : c.p.slice()])), ball = sim.ball.p.slice(), phase = sim.phase;
  sim.load(m.s);
  const c = sim.car(me); history = history.filter((h) => h[0] > (c ? c.ack : 0)); if (history.length > 90) history.splice(0, history.length - 90);
  for (const h of history) { if (c) c.inp = h[1]; sim.step(false); }
  sim.ev.length = 0;
  for (const o of sim.cars) { const b = before.get(o.id); if (b && !o.dead) view.nudge(o.id, b, o.p); }
  if (phase === sim.phase) view.nudgeBall(ball, sim.ball.p);
  events(m.e, false);
}
function lobby(L) {
  const boss = P.boss, o = L.opts, n = Math.max(o.size, ...[0, 1].map((t) => L.players.filter((p) => p.team === t).length));
  const camp = (t) => { const mine = L.players.filter((p) => p.team === t); return `<section class="camp t${t}"><h3>${NAMES[t]}<span>${mine.length} of ${n}</span></h3><div class="seats">${Array.from({ length: n }, (_, i) => { const p = mine[i]; return p ? `<div class="seat ${p.id === P.me ? 'me' : ''}"><img src="${view.picture(t, p.look || 0)}" alt=""><b>${esc(p.name)}</b><em>${p.id === L.host ? 'Host' : ''}${p.id === P.me ? ' You' : ''}</em>${kickButton(P, p)}</div>` : `<div class="seat free"><b>${o.bots ? 'A bot plays here' : 'Open place'}</b></div>`; }).join('')}</div></section>`; };
  app.innerHTML = `<div class="room"><header><div><h1>Car Soccer party</h1><p>${boss ? 'Share the code, pick the rules, then kick off.' : 'The host picks the rules and starts the match.'}</p></div>${codeTiles(P.code)}</header>
    <div class="camps">${camp(0)}<div class="versus">vs</div>${camp(1)}</div>
    <div class="optbar"><div class="field"><span>Teams</span>${seg('size', [[1, '1 v 1'], [2, '2 v 2'], [3, '3 v 3']], o.size)}</div><div class="field"><span>Minutes</span>${seg('mins', [[2, 2], [3, 3], [5, 5]], o.mins)}</div><div class="field"><span>Fill with bots</span>${seg('bots', [[true, 'Yes'], [false, 'No']], o.bots)}</div><div class="field"><span>Bot skill</span>${seg('level', LV.map((x, i) => [i, x]), o.level)}</div></div>
    <footer><button class="btn quiet" id="leave" type="button">Leave</button><button class="btn quiet" id="swap" type="button">Switch side</button>${boss ? '<button class="btn start" id="go" type="button">Kick off</button>' : '<p class="note">Waiting for the host</p>'}</footer></div>`;
  $$('[data-seg]').forEach((b) => { b.disabled = !boss; b.onclick = () => P.send({ t: 'opts', opts: { ...o, [b.dataset.seg]: b.dataset.seg === 'bots' ? b.dataset.v === 'true' : Number(b.dataset.v) } }); });
  $('#swap').onclick = () => P.send({ t: 'team' }); $('#leave').onclick = () => home(); if (boss) $('#go').onclick = () => P.send({ t: 'start' }); wireCode(P.code);
}

// ---------- camera
function snapCam() { const c = sim.car(me) || sim.cars[0]; if (!c) return; const h = Math.hypot(c.f[0], c.f[2]) || 1; cam.dx = c.f[0] / h; cam.dz = c.f[2] / h; cam.p = 0; cam.ux = 0; cam.uy = 1; cam.uz = 0; follow(c, 1); cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; look.x = cam.lx; look.y = cam.ly; look.z = cam.lz; }
// The camera hangs behind and just above the car, swinging round to keep the ball ahead (or the way you are driving).
function follow(c, dt) {
  const b = sim.ball.p, byBall = prefs.ballcam && b[1] > -5 && sim.phase !== 'over', s = Math.hypot(...c.v); let dx, dz, dy, k = 9;
  if (byBall) { dx = b[0] - c.p[0]; dz = b[2] - c.p[2]; dy = b[1] - c.p[1] - 0.6; const d = Math.hypot(dx, dz); if (d < 4) k = 9 * Math.max(0.12, d / 4) ** 2; dy = clamp(Math.atan2(dy, Math.max(d, 2.5)), -0.35, 0.95); }
  else if (c.ground || s < 6) { const back = c.v[0] * c.f[0] + c.v[2] * c.f[2] < -3 && c.inp & K.B; dx = c.f[0]; dz = c.f[2]; dy = c.ground ? Math.asin(clamp(c.f[1], -1, 1)) * 0.8 : 0; k = back ? 5 : 9; } else { dx = c.v[0]; dz = c.v[2]; dy = Math.atan2(c.v[1], Math.hypot(dx, dz) + 6) * 0.6; }
  const n = Math.hypot(dx, dz); if (n > 0.2) { const e = 1 - Math.exp(-k * dt); cam.dx = lerp(cam.dx, dx / n, e); cam.dz = lerp(cam.dz, dz / n, e); const m = Math.hypot(cam.dx, cam.dz); if (m > 0.05) { cam.dx /= m; cam.dz /= m; } }
  cam.p = lerp(cam.p, dy, 1 - Math.exp(-8 * dt));
  // On a wall, "above the car" means away from the wall.
  const g = c.ground && c.p[1] > 2 ? 0.75 : 0, q = 1 - Math.exp(-5 * dt); cam.ux = lerp(cam.ux, c.u[0] * g, q); cam.uy = lerp(cam.uy, 1 - g + c.u[1] * g, q); cam.uz = lerp(cam.uz, c.u[2] * g, q);
  const back = [5.2, 6.4, 8][prefs.far] + s * 0.02, up = [1.85, 2.2, 2.7][prefs.far], cp = Math.cos(cam.p), sp = Math.sin(cam.p);
  cam.tx = clamp(c.p[0] - cam.dx * cp * back + cam.ux * up, -G.L - 6, G.L + 6); cam.tz = clamp(c.p[2] - cam.dz * cp * back + cam.uz * up, -G.W - 3, G.W + 3); cam.ty = clamp(c.p[1] - sp * back + cam.uy * up, 0.75, G.H - 0.5);
  const t = cam.p * (byBall ? 0.9 : 1) - 0.1, far = 30; cam.lx = cam.tx + cam.dx * Math.cos(t) * far; cam.ly = cam.ty + Math.sin(t) * far; cam.lz = cam.tz + cam.dz * Math.cos(t) * far;
}
const look = { x: 0, y: 1, z: 0 };
function aim(dt, stiff = 26) {
  const e = 1 - Math.exp(-stiff * dt), C = view.camera;
  cam.x = lerp(cam.x, cam.tx, e); cam.y = lerp(cam.y, cam.ty, e); cam.z = lerp(cam.z, cam.tz, e);
  const g = 1 - Math.exp(-24 * dt); look.x = lerp(look.x, cam.lx, g); look.y = lerp(look.y, cam.ly, g); look.z = lerp(look.z, cam.lz, g);
  cam.shake *= Math.exp(-dt * 5); const s = prefs.shake ? cam.shake : 0, r = () => (Math.random() - 0.5) * s;
  C.position.set(cam.x + r(), cam.y + r(), cam.z + r()); C.lookAt(look.x, look.y, look.z);
  const d = Math.hypot(look.x - cam.x, look.z - cam.z) || 1; cam.dir = [(look.x - cam.x) / d, (look.z - cam.z) / d];
}

// ---------- every frame
function step() {
  const c = sim.car(me);
  if (mode === 'party') {
    if (sim.over) return;
    const k = playing() ? input() : 0; history.push([++seq, k]); unsent.push(k); if (c) c.inp = k;
    if (unsent.length >= 3) { P.send({ t: 'i', n: seq, k: unsent }); unsent = []; }
    sim.step(false);
  } else { if (c) c.inp = playing() ? input() : 0; sim.step(true); }
  if (sim.phase !== 'goal') { rec.push({ b: [...sim.ball.p, ...sim.ball.w], c: sim.cars.map((o) => [o.id, o.p.slice(), o.f.slice(), o.u.slice(), o.v.slice(), o.inp, o.burn, o.dead]) }); if (rec.length > 300) rec.splice(0, 60); }
  events(sim.ev.splice(0), true);
  if (sim?.phase === 'count' && goalInfo) { goalInfo = null; rec = []; snapCam(); }
}
let lastT = 0, spinT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const ms = Math.min(400, now - lastT), dt = Math.min(0.1, ms / 1000); lastT = now;
  if (sim) {
    if (!paused) {
      acc += Math.min(dt, 0.09); let n = Math.max(0, Math.round(acc / DT)); acc -= n * DT;
      while (n-- > 0 && sim) step();
    }
    if (!sim) return;
    const c = sim.car(me), rep = inReplay();
    if (rep) {
      const F = goalInfo.frames, i = clamp(Math.floor((1 - sim.pt / G.REPLAY_T) * (F.length + 14)), 0, F.length - 1), f = F[i];
      if (f) {
        for (const o of f.c) view.placeCar(o[0], { p: o[1], f: o[2], u: o[3], v: o[4], inp: o[5], burn: o[6], dead: o[7], ground: false }, dt);
        view.placeBall({ p: f.b.slice(0, 3), v: [0, 0, 0], w: f.b.slice(3) }, dt);
        const s = goalInfo.team ? -1 : 1; cam.tx = lerp(f.b[0], s * (G.L - 26), 0.55); cam.ty = 8; cam.tz = lerp(f.b[2], goalInfo.at[2] > 0 ? -20 : 20, 0.7); cam.lx = f.b[0]; cam.ly = f.b[1]; cam.lz = f.b[2];
        if (!goalInfo.cut) { goalInfo.cut = true; cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; look.x = cam.lx; look.y = cam.ly; look.z = cam.lz; big(''); }
        aim(dt, 5);
      }
    } else {
      const ex = paused || sim.phase === 'count' ? 0 : acc, at = (o) => ({ ...o, p: [o.p[0] + o.v[0] * ex, o.p[1] + o.v[1] * ex, o.p[2] + o.v[2] * ex] });
      for (const o of sim.cars) view.placeCar(o.id, o.dead ? o : at(o), dt);
      const b = at(sim.ball); view.placeBall(b, paused ? 0 : dt);
      if (sim.phase === 'goal' && goalInfo) { cam.lx = goalInfo.at[0]; cam.ly = 3; cam.lz = goalInfo.at[2]; aim(dt, 3); }
      else if (c && !c.dead) { follow(at(c), dt); aim(dt); } else aim(dt);
    }
    const want = prefs.fov + (c?.burn ? 6 : 0) + (c && Math.hypot(...c.v) > G.SUPER - 1 ? 7 : 0); cam.fov = lerp(cam.fov, want, 1 - Math.exp(-5 * dt));
    if (Math.abs(view.camera.fov - cam.fov) > 0.05) { view.camera.fov = cam.fov; view.camera.updateProjectionMatrix(); }
    motor(rep ? null : c); drawHud(c); view.frame(dt, ms, sim.pads);
  } else {
    spinT += dt * 0.35; const C = view.camera, a = spinT, wide = innerWidth > 1000;
    if (show) { view.placeCar('show', show, dt); view.placeBall({ p: [0, -40, 0], v: [0, 0, 0], w: [0, 0, 0] }, dt); }
    // The camera circles the car, aimed to one side so the car sits in the open part of the screen.
    const low = tab === 'garage', open = wide && !$('.room') ? 1 : 0, x = Math.cos(a) * 4.6, z = Math.sin(a) * 4.6, off = open * 1.15; C.fov = 46; C.updateProjectionMatrix();
    cam.x = x; C.position.set(x, 1.35, z); C.lookAt(-Math.sin(a) * off, low ? -0.75 : 0.05, Math.cos(a) * off); view.frame(dt, ms, null);
  }
}

await store.load(); B.check();
prefs.look = packLook(...Object.values(unpackLook(Math.abs(Math.floor(prefs.look)) || 0)));
for (const [k, l] of [['size', [1, 2, 3]], ['mins', [2, 3, 5]], ['level', [0, 1, 2]], ['far', [0, 1, 2]], ['fov', [58, 66, 74]]]) if (!l.includes(prefs[k])) prefs[k] = l[1];
if (!['auto', 'low', 'high'].includes(prefs.quality)) prefs.quality = 'auto';
audio.muted = prefs.mute;
const ready = () => document.body.classList.add('ready');
try {
  view = createView($('#view')); view.S.setQuality(prefs.quality); home(); requestAnimationFrame(frame);
} catch { app.innerHTML = '<div class="home mid"><section class="panel"><h2>3D graphics are off</h2><p class="note">This needs WebGL. Turn on hardware acceleration in your browser settings, then open this again.</p></section></div>'; }
Promise.race([document.fonts.load('16px Inter'), new Promise((r) => setTimeout(r, 4000))]).then(ready, ready);
