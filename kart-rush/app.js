// Kart Rush: screens, controls, camera and sound. Bot races run here with the shared engine. In a party the server
// runs the race, and this page guesses ahead with the same engine so steering feels instant.
import { $, $$, esc, clamp, lerp, setText, toast, seg, vault, audio, party, partyPanel, wirePartyPanel, codeTiles, wireCode, kickButton, binder, keyCode } from '../shared/kit.js';
import { partyTab } from '../shared/party.js';
import * as G from './engine.js';
import { createView, PAINTS, HATS, packLook, unpackLook, SPARK } from './view.js';

const { K, DT, TRACKS, KARTS, ITEMS } = G, app = $('#app');
const KCOST = [0, 90, 60, 150, 0], HCOST = [0, 20, 30, 40, 100, 60], LV = ['Easy', 'Normal', 'Hard'], TINT = { beach: '#19a7e8', desert: '#e0702e', snow: '#6fa8e6', city: '#a53fd0' }, PRIZE = [12, 9, 7, 5, 4, 3, 2, 1];
const prefs = { name: '', look: packLook(0, 0, 0), track: 0, laps: 3, level: 0, items: true, coins: 0, own: ['k0', 'k4', 'h0'], mute: false, quality: 'auto', far: 1, shake: true, auto: false, binds: {}, played: 0, won: 0, cups: 0, best: {}, ghosts: {}, seen: false };
const store = vault('kart-rush', prefs), save = () => store.save();
const COIN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#e89a00"/><circle cx="12" cy="11.200" r="9.800" fill="#ffd23f"/><circle cx="12" cy="11.200" r="6.200" fill="none" stroke="#e8a400" stroke-width="2"/></svg>';
const IC = ['', '<path d="M36 4 14 36h14l-6 24 28-34H34z" fill="#ffc62e" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>',
  '<g stroke="#fff" stroke-width="2.500" stroke-linejoin="round"><path d="M18 10 6 32h8L10 48l18-22H19z" fill="#ff8a1f"/><path d="M52 10 40 32h8l-4 16 18-22h-9z" fill="#ff8a1f"/><path d="M37 14 22 38h10l-5 18 21-26H36z" fill="#ffc62e"/></g>',
  '<path d="M32 6c9 12 14 18 14 26a14 14 0 0 1-28 0c0-8 5-14 14-26z" fill="#2a2140" stroke="#fff" stroke-width="3"/><path d="M25 32a7 7 0 0 0 6 8" stroke="#b48cff" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="54" rx="24" ry="6" fill="#2a2140" stroke="#fff" stroke-width="2.500"/>',
  '<circle cx="32" cy="32" r="23" fill="#2fd05c" stroke="#fff" stroke-width="3.500"/><path d="M12 26c12 6 28 6 40 0M14 42c11-5 25-5 36 0" stroke="#0f7a34" stroke-width="4" fill="none"/><circle cx="24" cy="20" r="5" fill="#c9ffd8"/>',
  '<g transform="rotate(45 32 32)"><path d="M32 2c8 7 11 15 11 24v18H21V26c0-9 3-17 11-24z" fill="#f0344a" stroke="#fff" stroke-width="3"/><path d="M21 34 11 48h10zM43 34l10 14H43z" fill="#ffd23f" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/><circle cx="32" cy="24" r="5.500" fill="#bfe9ff"/><path d="M26 47h12l-6 14z" fill="#ff9a2e"/></g>',
  '<path d="M32 4 54 12v18c0 15-9 24-22 30C19 54 10 45 10 30V12z" fill="#2f9bff" stroke="#fff" stroke-width="3.500" stroke-linejoin="round"/><path d="M32 12v39c-9-5-15-12-15-22V17z" fill="#7cc8ff"/>',
  '<path d="M18 38a12 12 0 0 1 1-24 15 15 0 0 1 28-1 12.500 12.500 0 0 1 0 25z" fill="#6d7bb5" stroke="#fff" stroke-width="3"/><path d="M33 30 22 47h9l-4 14 16-20H33z" fill="#ffd23f" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>',
  '<path d="M6 54 30 26" stroke="#ff5fa8" stroke-width="9" stroke-linecap="round"/><path d="M14 58 34 34" stroke="#36e0c8" stroke-width="7" stroke-linecap="round"/><path d="M42 5l5 11 12 1-9 8 3 12-11-6-10 6 2-12-9-8 12-1z" fill="#ffd23f" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>'].map((p) => p && `<svg viewBox="0 0 64 64" aria-hidden="true">${p}</svg>`);
const ABOUT = ['', 'A burst of speed.', 'Three bursts, one press each.', 'Drops behind you. Look back to throw it ahead.', 'Flies straight and bounces off walls.', 'Hunts down the kart in front.', 'Blocks one hit.', 'Shrinks and slows everyone ahead.', 'Top speed, and nothing can stop you.'];
const ord = (n) => ['st', 'nd', 'rd'][n - 1] || 'th', time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

let view = null, mode = 'home', sim = null, me = 0, paused = false, acc = 0, seq = 0, history = [], unsent = [], gp = null, stats = null, lapAt = 0, lapBest = 0, rec = [], ghost = null, wrong = 0, won = null, doneAt = 0, earned = 0;
const cam = { x: 0, y: 4, z: 0, h: 0, lx: 0, ly: 0, lz: 0, shake: 0, fov: 68, back: 0, py: 0 }, prev = new Map();

// ---------- controls
const B = binder([['fwd', 'Go', ['KeyW', 'ArrowUp']], ['back', 'Brake and reverse', ['KeyS', 'ArrowDown']], ['left', 'Steer left', ['KeyA', 'ArrowLeft']], ['right', 'Steer right', ['KeyD', 'ArrowRight']], ['drift', 'Drift', ['Space', 'ShiftLeft']], ['item', 'Use item', ['KeyE', 'Mouse0']], ['behind', 'Look back', ['KeyQ', 'Mouse2']]], prefs, () => save());
const BITS = { fwd: K.F, back: K.B, left: K.L, right: K.R, drift: K.D, item: K.I, behind: K.V }, keys = B.held;
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''), playing = () => sim && mode !== 'home' && !paused && !$('.sheet');
addEventListener('keydown', (e) => {
  audio.unlock(); if (typing() || (e.ctrlKey && !B.on('ControlLeft')) || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && mode !== 'home' && sim) { e.preventDefault(); return pause(!$('.sheet')); }
  if (!playing()) return; if (B.on(e.code)) { e.preventDefault(); keys.add(keyCode(e.code)); } else if (e.code === 'KeyM' && !e.repeat) { prefs.mute = !prefs.mute; audio.mute(prefs.mute); save(); }
});
addEventListener('keyup', (e) => { keys.delete(keyCode(e.code)); B.sync(e); });
addEventListener('pointerdown', () => audio.unlock()); addEventListener('mousedown', (e) => { if (playing() && e.target.id === 'view') { e.preventDefault(); keys.add('Mouse' + e.button); } });
for (const t of ['mouseup', 'mousemove', 'mouseenter']) document.addEventListener(t, B.sync); addEventListener('contextmenu', (e) => { if (e.target.id === 'view') e.preventDefault(); });
const letGo = () => { keys.clear(); if (mode === 'party' && sim && !sim.over) { history.push([++seq, 0]); P.send({ t: 'i', n: seq, k: [...unsent, 0] }); unsent = []; } };
addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
function input() {
  let k = 0; for (const c of keys) k |= BITS[B.on(c)] || 0; const p = navigator.getGamepads?.()?.[0];
  if (p) { const b = (i) => p.buttons[i]?.value > 0.3, x = p.axes[0] || 0; if (x < -0.3 || b(14)) k |= K.L; if (x > 0.3 || b(15)) k |= K.R; if (b(0) || b(7)) k |= K.F; if (b(1) || b(6)) k |= K.B; if (b(5)) k |= K.D; if (b(2) || b(4)) k |= K.I; if (b(3)) k |= K.V; }
  if (prefs.auto && sim.t >= 0 && !(k & K.B)) k |= K.F; if ((k & 12) === 12) k &= ~12; return k;
}

// ---------- sound
let hum = null, skid = null, wind = null; const near = (x, z) => clamp(1.2 - Math.hypot(x - cam.x, z - cam.z) / 70, 0, 1), at = (id) => { const k = sim?.car(id); return k ? near(k.x, k.z) : 0; };
const snd = {
  beep(hi) { audio.tone(hi ? 880 : 440, hi ? 0.5 : 0.18, { type: 'square', vol: 0.1 }); }, coin(k) { audio.tone(988, 0.07, { type: 'square', vol: 0.05 * k }); audio.tone(1319, 0.2, { type: 'square', vol: 0.05 * k, at: 0.06 }); },
  box(k) { audio.noise(0.2, { freq: 3000, vol: 0.2 * k }); audio.tone(660, 0.12, { type: 'triangle', to: 1320, vol: 0.2 * k }); }, got() { for (const [i, f] of [523, 784, 1047].entries()) audio.tone(f, 0.12, { type: 'square', vol: 0.06, at: i * 0.06 }); },
  boost(k) { audio.noise(0.7, { type: 'lowpass', freq: 500, to: 3800, vol: 0.34 * k }); audio.tone(150, 0.5, { type: 'sawtooth', to: 420, vol: 0.09 * k }); }, spark(n) { audio.tone([0, 520, 700, 940][n], 0.12, { type: 'triangle', to: [0, 780, 1050, 1400][n], vol: 0.13 }); },
  hurt(k) { audio.tone(420, 0.6, { type: 'sawtooth', to: 70, vol: 0.18 * k }); audio.noise(0.35, { freq: 500, vol: 0.4 * k }); }, bump(k) { audio.noise(0.09, { freq: 320, vol: 0.45 * k }); audio.tone(110, 0.1, { to: 55, vol: 0.3 * k }); },
  use(k, it) { if (it > 2) audio.noise(0.24, { freq: it === 3 ? 300 : 900, to: it === 3 ? 140 : 2400, vol: 0.3 * k }); if (it === 7) { audio.noise(1.1, { type: 'lowpass', freq: 1800, to: 60, vol: 0.7 }); audio.tone(70, 0.9, { to: 35, vol: 0.5 }); } if (it === 6 || it === 8) for (const [i, f] of [392, 523, 659, 784].entries()) audio.tone(f, 0.16, { type: 'triangle', vol: 0.15 * k, at: i * 0.07 }); },
  lap(last) { for (const [i, f] of (last ? [659, 659, 659, 880] : [523, 659, 784]).entries()) audio.tone(f, 0.14, { type: 'square', vol: 0.08, at: i * 0.11 }); }, win(good) { for (const [i, f] of (good ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 392, 330]).entries()) audio.tone(f, 0.22, { type: 'square', vol: 0.09, at: i * 0.14 }); }
};
function motor(k) {
  if (!audio.ctx) return; if (!hum) { hum = audio.hum('sawtooth', 60, 420); skid = audio.hum('noise', 0, 1500); wind = audio.hum('noise', 0, 700); } if (!hum) return;
  const on = k && !paused && sim && !sim.over, v = k ? Math.abs(k.s) : 0, rev = sim?.t < 0 && k?.inp & K.F ? 26 : v; hum.pitch(52 + rev * 3.3 + (k?.air ? 22 : 0) + (k?.bo > 0 ? 24 : 0)); hum.vol(on ? 0.05 + rev * 0.0008 : 0); skid.vol(on && k.dr && !k.air ? 0.11 : 0); wind.vol(on ? clamp((v - 20) / 23, 0, 1) * 0.1 : 0);
}

// ---------- starting a race
function clear() { sim = null; me = 0; paused = false; history = []; unsent = []; acc = 0; prev.clear(); won = null; doneAt = 0; stats = null; rec = []; wrong = 0; motor(null); view.fx.clear(); view.placeShots([], 0); view.placeGhost(null); $$('.sheet').forEach((x) => x.remove()); }
function race(kind) {
  P.leave(); clear(); mode = kind; if (kind !== 'gp') gp = null;
  const track = kind === 'gp' ? gp.round : prefs.track, trial = kind === 'trial';
  sim = new G.Sim({ track, laps: prefs.laps === 5 && kind === 'gp' ? 3 : trial ? 3 : prefs.laps, level: prefs.level, items: trial ? false : prefs.items, bots: !trial, solo: true });
  let id = 1; me = id++; sim.add(me, 'You', { look: prefs.look }); if (kind === 'gp' && gp.bots) for (const b of gp.bots) sim.add(b.id, b.name, { bot: true, look: b.look }); else sim.fillBots(() => id++);
  if (kind === 'gp') { gp.bots ||= sim.karts.filter((k) => k.bot).map((k) => ({ id: k.id, name: k.name, look: k.look })); }
  sim.grid(); if (trial) { const k = sim.car(me); sim.spot(k, 0); k.item = 2; k.n = 3; ghost = prefs.ghosts['t' + sim.opts.track] || null; } else ghost = null; enter();
}
const cup = () => { gp = { round: 0, pts: {}, bots: null }; race('gp'); };
function enter() {
  view.setTrack(sim.opts.track); view.setKarts(sim.karts); for (const k of sim.karts) prev.set(k.id, [k.x, k.y, k.z, k.h]); lapAt = 0; lapBest = 0; earned = 0; hud(); const k = sim.car(me) || sim.karts[0]; cam.h = k.h; cam.back = 0; follow(k, 1, true);
  if (!prefs.seen) { prefs.seen = true; save(); help(mode !== 'party'); }
}

// ---------- screens
let tab = ''; const paths = new Map();
function outline(i) { if (!paths.has(i)) { const T = G.build(i); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let j = 0; j < T.N; j++) { a = Math.min(a, T.x[j]); b = Math.max(b, T.x[j]); c = Math.min(c, T.z[j]); d = Math.max(d, T.z[j]); } const p = []; for (let j = 0; j < T.N; j += 4) p.push(`${T.x[j].toFixed(1)} ${T.z[j].toFixed(1)}`); paths.set(i, { d: 'M' + p.join('L') + 'Z', box: `${a - 14} ${c - 14} ${b - a + 28} ${d - c + 28}` }); } return paths.get(i); }
const mini = (i) => `<svg viewBox="${outline(i).box}" aria-hidden="true"><path d="${outline(i).d}"/></svg>`, sum = () => `${TRACKS[prefs.track].name}, ${prefs.laps} laps, ${LV[prefs.level].toLowerCase()} bots`;
const trackPicks = (now, extra = '') => `<div class="picks tracks">${TRACKS.map((t, i) => `<button type="button" data-seg="track" data-v="${i}" class="${now === i ? 'on' : ''}" aria-pressed="${now === i}" style="--c:${TINT[t.skin]}">${mini(i)}${t.name}<small>${t.note}</small></button>`).join('')}${extra}</div>`;
function home(open = '') {
  P.leave(); clear(); mode = 'home'; gp = null; tab = typeof open === 'string' ? open : ''; view.setTrack(prefs.track); const nav = (id, l) => `<button type="button" data-tab="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`;
  app.innerHTML = `<div class="lounge ${tab ? 'open' : ''}"><header><h1>Kart Rush</h1><div class="purse" aria-label="Coins">${COIN}<span id="purse">${prefs.coins}</span></div></header>
    <nav class="stack"><button class="main" id="go" type="button">Race<small id="sum">${sum()}</small></button><div class="duo"><button id="cup" type="button">Grand Prix</button><button id="trial" type="button">Time trial</button></div>${nav('match', 'Track and rules')}${nav('garage', 'Garage')}${partyTab(nav('party', 'Party'))}<div class="duo">${nav('keys', 'Controls')}${nav('set', 'Settings')}</div></nav><div id="drawer" hidden></div>
    <footer>${prefs.played ? `Won ${prefs.won} of ${prefs.played} races. Grand Prix cups: ${prefs.cups}. ` : ''}Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></footer></div>`;
  $('#go').onclick = () => race('race'); $('#cup').onclick = cup; $('#trial').onclick = () => race('trial');
  $$('[data-tab]').forEach((b) => b.onclick = () => { tab = tab === b.dataset.tab ? '' : b.dataset.tab; $$('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab)); drawer(); }); showroom(); drawer();
}
const mark = (b) => $$('button', b.parentElement).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
let trying = null;   // something being looked at in the garage but not owned yet
function drawer() {
  const d = $('#drawer'); d.hidden = !tab; $('.lounge').classList.toggle('open', !!tab); trying = null; showroom(); if (!tab) return; d.className = 'drawer ' + (tab === 'garage' ? 'low' : ''); d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  if (tab === 'match') { const b = prefs.best['t' + prefs.track]; d.innerHTML = `<h2>Track and rules</h2>${trackPicks(prefs.track)}<div class="three"><div class="field"><span>Laps</span>${seg('laps', [[2, 2], [3, 3], [5, 5]], prefs.laps)}</div><div class="field"><span>Bots</span>${seg('level', LV.map((x, i) => [i, x]), prefs.level)}</div><div class="field"><span>Items</span>${seg('items', [[true, 'On'], [false, 'Off']], prefs.items)}</div></div><p class="note" id="bt">${b ? `Your best time trial here is ${time(b)}.` : 'No time trial set here yet.'}</p>`; }
  else if (tab === 'garage') return garage(d);
  else if (tab === 'party') { d.innerHTML = `<h2>Race your friends</h2>${partyPanel(prefs.name)}<p class="note">Up to 8 people. Bots fill the empty places.</p>`; return wirePartyPanel(P, prefs, save); }
  else if (tab === 'keys') { d.innerHTML = `<h2>Controls</h2>${B.html()}<p class="note">Controllers work too. A or right trigger to go, right bumper to drift, X for items.</p>`; return B.wire(d); }
  else { d.innerHTML = `<h2>Settings</h2>${optionRows()}<p class="note">Auto lowers the detail by itself if your device is struggling.</p>`; return wireOptions(d); }
  $$('[data-seg]', d).forEach((b) => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'items' ? v === 'true' : Number(v); save(); mark(b); $('#sum').textContent = sum(); if (k === 'track') { view.setTrack(prefs.track); showroom(); const t = prefs.best['t' + prefs.track]; $('#bt').textContent = t ? `Your best time trial here is ${time(t)}.` : 'No time trial set here yet.'; } });
}
function garage(d) {
  const L = unpackLook(trying ?? prefs.look), own = (k) => prefs.own.includes(k), cost = (c, k) => (own(k) ? '' : `<span class="cost">${COIN}${c}</span>`), S = KARTS[L.kart], bar = (v, a, b) => `<i style="--v:${Math.round(20 + 80 * (v - a) / (b - a))}%"></i>`;
  const need = [own('k' + L.kart) ? 0 : KCOST[L.kart], own('h' + L.hat) ? 0 : HCOST[L.hat]], total = need[0] + need[1];
  d.innerHTML = `<div class="garage"><div class="picks shop">${KARTS.map((k, i) => `<button type="button" data-kart="${i}" class="${L.kart === i ? 'on' : ''} ${own('k' + i) ? '' : 'lock'}"><img src="${view.picture(packLook(i, L.paint, L.hat))}" alt="">${k.name} ${cost(KCOST[i], 'k' + i)}</button>`).join('')}</div>
    <div class="bars" style="margin:0">Top speed${bar(S.top, 0.965, 1.035)}Acceleration${bar(S.acc, 0.82, 1.2)}Handling${bar(S.turn, 0.94, 1.07)}</div>
    <div class="picks shop hats">${HATS.map((h, i) => `<button type="button" data-hat="${i}" class="${L.hat === i ? 'on' : ''} ${own('h' + i) ? '' : 'lock'}"><img src="${view.face(packLook(0, L.paint, i))}" alt="">${h} ${cost(HCOST[i], 'h' + i)}</button>`).join('')}</div>
    <div><div class="dots">${PAINTS.map((c, i) => `<button type="button" data-paint="${i}" class="${i === L.paint ? 'on' : ''}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>${total ? `<button class="btn" id="buy" type="button" style="margin-top:12px;min-height:44px" ${prefs.coins < total ? 'disabled' : ''}>${prefs.coins < total ? `${total - prefs.coins} more coins needed` : `Buy for ${total} coins`}</button>` : ''}</div></div>`;
  const set = (o) => { const l = { ...L, ...o }, n = packLook(l.kart, l.paint, l.hat); if (own('k' + l.kart) && own('h' + l.hat)) { prefs.look = n; trying = null; save(); } else trying = n; showroom(); garage(d); };
  $$('[data-kart]', d).forEach((b) => b.onclick = () => set({ kart: Number(b.dataset.kart) })); $$('[data-hat]', d).forEach((b) => b.onclick = () => set({ hat: Number(b.dataset.hat) })); $$('[data-paint]', d).forEach((b) => b.onclick = () => set({ paint: Number(b.dataset.paint) }));
  if ($('#buy', d)) $('#buy', d).onclick = () => { if (prefs.coins < total) return; prefs.coins -= total; if (need[0]) prefs.own.push('k' + L.kart); if (need[1]) prefs.own.push('h' + L.hat); prefs.look = trying; trying = null; save(); snd.got(); $('#purse').textContent = prefs.coins; garage(d); };
}
let show = null;
function showroom() { const T = view.T, i = T.N - 10; show = { show: true, id: 'show', look: trying ?? prefs.look, x: T.x[i], y: T.y[i], z: T.z[i], g: T.y[i], h: Math.atan2(T.tz[i], T.tx[i]), s: 0, st: 0, i, d: 0 }; view.setKarts([show]); }
function sheet(html, cls = '') { $$('.sheet').forEach((x) => x.remove()); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="panel land ${cls}">${html}</div>`; app.append(s); return s; }
function help(stop) {
  paused = !!stop; const s = sheet(`<h2>How to race</h2><div class="howto"><div><b>Drive</b>${B.one('fwd')} to go, ${B.one('left')} and ${B.one('right')} to steer. Press ${B.one('fwd')} just after the 1 for a flying start.</div><div><b>Drift</b>Hold ${B.one('drift')} while turning. Sparks go blue, orange, then purple. Let go for a boost.</div><div><b>Items</b>Drive through the bright boxes, then press ${B.one('item')}. Hold ${B.one('behind')} to look back and aim behind.</div></div><div class="itemlist">${ITEMS.slice(1).map((n, i) => `<div>${IC[i + 1]}<span><b>${n}</b>${ABOUT[i + 1]}</span></div>`).join('')}</div><button class="btn" id="ok" type="button">Got it</button>`);
  $('#ok', s).onclick = () => { s.remove(); paused = false; }; $('#ok', s).focus({ focusVisible: false });
}
const optionRows = () => `<div class="three"><div class="field"><span>Camera distance</span>${seg('far', [[0, 'Near'], [1, 'Normal'], [2, 'Far']], prefs.far)}</div><div class="field"><span>Camera shake</span>${seg('shake', [[true, 'On'], [false, 'Off']], prefs.shake)}</div><div class="field"><span>Go by itself</span>${seg('auto', [[true, 'On'], [false, 'Off']], prefs.auto)}</div><div class="field"><span>Graphics</span>${seg('quality', [['auto', 'Auto'], ['low', 'Fast'], ['high', 'Best']], prefs.quality)}</div><div class="field"><span>Sound</span>${seg('mute', [[false, 'On'], [true, 'Off']], prefs.mute)}</div></div>`;
function wireOptions(s) { $$('[data-seg]', s).forEach((b) => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'quality' ? v : k === 'far' ? Number(v) : v === 'true'; save(); mark(b); if (k === 'quality') view.S.setQuality(v); if (k === 'mute') audio.mute(prefs.mute); }); }
function pause(on) {
  if (!on) { $$('.sheet').forEach((x) => { if (!x.dataset.stay) x.remove(); }); paused = false; return; } if (sim.over || doneAt) return; keys.clear(); if (mode !== 'party') paused = true;
  const s = sheet(`<div class="halves"><div><h2>${mode === 'party' ? 'Menu' : 'Paused'}</h2><div class="stack"><button class="main" id="ok" type="button">Carry on</button>${mode === 'race' || mode === 'trial' ? '<button id="redo" type="button">Start again</button>' : ''}<button id="tips" type="button">How to race</button><button id="out" type="button">Leave</button></div></div><div>${optionRows()}<h3>Controls</h3>${B.html()}</div></div>`, 'big1');
  B.wire(s); wireOptions(s); $('#ok', s).onclick = () => pause(false); $('#out', s).onclick = () => home(); $('#tips', s).onclick = () => help(mode !== 'party'); if ($('#redo', s)) $('#redo', s).onclick = () => race(mode);
}

// ---------- the display during a race
function hud() {
  const o = outline(sim.opts.track), many = sim.karts.length > 1;
  app.innerHTML = `<div class="hud"><div class="zoom" id="zoom"></div><div class="tags" id="tags"></div><div class="laps"><b id="lap">Lap 1 of ${sim.opts.laps}</b><span id="clock">0:00.00</span>${mode === 'gp' ? `<em>Race ${gp.round + 1} of 4</em>` : mode === 'trial' ? `<em>Best ${prefs.best['t' + sim.opts.track] ? time(prefs.best['t' + sim.opts.track]) : 'not set'}</em>` : ''}</div>
    <div class="order" id="order"></div><svg class="map" viewBox="${o.box}"><path d="${o.d}"/><path d="${o.d}"/>${sim.karts.map((k) => `<circle data-id="${k.id}" r="${k.id === me ? 10 : 7}" fill="${PAINTS[unpackLook(k.look).paint]}"/>`).join('')}</svg>
    <div class="big" id="big"></div><div class="feed" id="feed"></div><div class="warn" id="warn" hidden></div>${many ? '<div class="place" id="place"></div>' : ''}<div class="coins" ${mode === 'trial' ? 'hidden' : ''}>${COIN}<span id="coins">0</span></div>${sim.opts.items || mode === 'trial' ? `<div class="slot" id="slot"></div>` : ''}</div>
    <button class="menu" id="menu" type="button" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>`;
  $('#menu').onclick = () => { $('#menu').blur(); pause(true); }; const m = $('.map [data-id="' + me + '"]'); if (m) { m.setAttribute('stroke', '#fff'); m.style.strokeWidth = 5; m.parentElement.append(m); } people();
}
function people() { const t = $('#tags'), o = $('#order'); if (!t) return; t.innerHTML = sim.karts.filter((k) => k.id !== me).map((k) => `<span data-id="${k.id}">${esc(k.name)}</span>`).join(''); o.innerHTML = sim.karts.length < 2 ? '' : sim.karts.map((k) => `<div data-id="${k.id}" class="${k.id === me ? 'me' : ''}"><b></b><img src="${view.face(k.look)}" alt=""><span>${esc(k.id === me ? 'You' : k.name)}</span></div>`).join(''); }
function big(text, cls = 'pop', sub = '') { const b = $('#big'); if (!b) return; b.className = 'big'; b.innerHTML = text === '' ? '' : `<b>${text}</b>${sub ? `<span>${sub}</span>` : ''}`; void b.offsetWidth; b.className = 'big ' + cls; }
function note(text) { const f = $('#feed'); if (!f) return; const d = document.createElement('div'); d.textContent = text; f.append(d); while (f.children.length > 2) f.firstChild.remove(); setTimeout(() => d.remove(), 2200); }
let counted = 9, rolled = 0, slotKey = '', placed = 0;
function drawHud(k, dt) {
  if (!$('#lap')) return; const n = sim.t < 0 ? Math.ceil(-sim.t / 60) : 0; if (n !== counted) { counted = n; if (n && n < 4) { big(n); snd.beep(false); } }
  setText($('#clock'), time(Math.max(0, k?.time || sim.t / 60))); if (!k) return; setText($('#lap'), k.lap >= sim.opts.laps ? 'Final lap' : `Lap ${clamp(k.lap, 1, sim.opts.laps)} of ${sim.opts.laps}`); setText($('#coins'), k.coins);
  const p = $('#place'); if (p && placed !== k.place) { placed = k.place; p.innerHTML = `${k.place}<small>${ord(k.place)}</small>`; p.className = `place p${k.place}`; void p.offsetWidth; p.classList.add('pop'); }
  const s = $('#slot'); if (s) { rolled += dt; const it = k.roll > 0 ? 1 + Math.floor(rolled * 14) % 8 : k.item, key = it + ':' + k.n + ':' + (k.roll > 0); if (key !== slotKey) { slotKey = key; s.className = `slot ${k.roll > 0 ? 'spin' : k.item ? 'full' : ''}`; s.innerHTML = it ? IC[it] + (k.roll > 0 ? '' : `${k.n > 1 ? `<u>${k.n}</u>` : ''}<kbd>${B.one('item')}</kbd>`) : ''; if (k.roll > 0) audio.tone(700 + it * 40, 0.03, { type: 'square', vol: 0.02 }); } }
  $$('#order div').forEach((el) => { const o = sim.car(Number(el.dataset.id)); if (!o) return; const h = innerHeight <= 680 ? 36 : 40; if (el.p !== o.place) { el.p = o.place; el.style.transform = `translateY(${(o.place - 1) * h}px)`; $('b', el).textContent = o.place; } el.classList.toggle('fin', !!o.fin); });
  $$('.map circle').forEach((c) => { const o = sim.car(Number(c.dataset.id)); if (o) { c.setAttribute('cx', o.x.toFixed(1)); c.setAttribute('cy', o.z.toFixed(1)); } });
  $$('#tags span').forEach((el) => { const o = sim.car(Number(el.dataset.id)); let on = false; if (o) { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < 46) { const q = view.S.toScreen(o.x, o.y + 2.5, o.z); on = q.on && q.y > 50; if (on) { el.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px) translate(-50%,-100%)`; el.style.opacity = clamp(1.6 - d / 40, 0.3, 1); } } } el.style.visibility = on ? '' : 'hidden'; });
  const T = sim.T, along = Math.cos(k.h) * T.tx[k.i] + Math.sin(k.h) * T.tz[k.i]; wrong = along < -0.35 && k.s > 4 && k.spin <= 0 ? wrong + dt : 0; const rocket = sim.shots.some((q) => q.t === 5 && q.to === me && Math.hypot(q.x - k.x, q.z - k.z) < 75), w = $('#warn'), msg = wrong > 0.8 ? 'Wrong way' : rocket ? 'Seeker behind you' : ''; w.hidden = !msg; if (msg) setText(w, msg);
  $('#zoom').classList.toggle('on', k.bo > 0 || k.star > 0);
}

// ---------- what happened in the last step
const LOCAL = new Set(['drift', 'spark', 'land', 'trick', 'wall', 'bump']), nameOf = (id) => (id === me ? 'you' : sim.car(id)?.name || 'someone');
function events(list, local) {
  for (const e of list) {
    const [t, a, b, c, d] = e, mine = a === me, ownBoost = t === 'boost' && ['pad', 'drift1', 'drift2', 'drift3', 'trick', 'start'].includes(b); if (mode === 'party' && local !== (mine && (LOCAL.has(t) || ownBoost))) continue; const o = view.karts.get(a), k = sim.car(a), vol = mine ? 1 : at(a) * 0.6;
    if (t === 'go') { big('Go!'); snd.beep(true); } else if (t === 'drift') { if (o) o.hop = 1; if (mine) audio.tone(260, 0.08, { type: 'triangle', to: 420, vol: 0.12 }); }
    else if (t === 'spark') { if (mine) snd.spark(b); if (k) view.fx.burst(k.x - Math.cos(k.h), k.y + 0.3, k.z - Math.sin(k.h), 8, 6, { col: [SPARK[b], '#fff'], size: 0.22, life: 0.35, up: 2 }); }
    else if (t === 'boost') { snd.boost(vol); if (mine) { cam.shake = Math.max(cam.shake, 0.22); if (b === 'start') note('Flying start!'); } } else if (t === 'stall') { if (mine) note('Too early! The wheels spun'); }
    else if (t === 'land') { if (o) o.sq = 1; if (mine) { cam.shake = Math.max(cam.shake, 0.18); audio.tone(90, 0.1, { to: 50, vol: 0.3 }); } } else if (t === 'trick') { if (mine) { note('Trick! Boost when you land'); snd.spark(2); } }
    else if (t === 'wall') { snd.bump(vol); if (mine) cam.shake = Math.max(cam.shake, clamp(b / 60, 0.1, 0.5)); if (k) view.fx.burst(k.x, k.y + 0.5, k.z, 7, 6, { col: ['#ffe27a', '#fff'], size: 0.18, life: 0.3 }); } else if (t === 'bump') { const v = Math.max(at(a), at(b)); snd.bump(v * 0.8); if (mine || b === me) cam.shake = Math.max(cam.shake, 0.2); }
    else if (t === 'coin') { if (mine) snd.coin(1); if (k) view.fx.burst(k.x, k.y + 1, k.z, 4, 4, { col: '#ffd84a', size: 0.2, life: 0.35, up: 2 }); } else if (t === 'box') { snd.box(vol); const q = sim.T.boxes[b]; view.fx.burst(q.x, q.y + 0.4, q.z, 12, 8, { col: PAINTS, size: 0.32, life: 0.5, grav: 9 }); }
    else if (t === 'got') { if (mine) snd.got(); } else if (t === 'use') { snd.use(b === 7 ? 1 : vol, b); if (b === 7) { flash = 1; note(mine ? 'Storm! Everyone ahead shrinks' : `${nameOf(a)} called a storm`); } }
    else if (t === 'zap') { if (mine) { cam.shake = 0.5; } } else if (t === 'block') { if (k) view.fx.burst(k.x, k.y + 0.8, k.z, 18, 9, { col: ['#7cdcff', '#fff'], size: 0.26, life: 0.4 }); audio.tone(1200, 0.2, { type: 'triangle', to: 500, vol: 0.2 * vol }); if (mine) note('Shield blocked it'); }
    else if (t === 'pop') { view.fx.burst(b, d + 0.7, c, 22, 11, { col: e[5] === 3 ? ['#2a2140', '#b48cff'] : e[5] === 4 ? ['#2fd05c', '#fff'] : ['#ffb02e', '#ff4d2e', '#fff'], size: 0.4, life: 0.5, grav: 8 }); audio.noise(0.25, { type: 'lowpass', freq: 1800, to: 120, vol: 0.5 * near(b, c) }); }
    else if (t === 'hurt') { snd.hurt(vol); if (mine) { cam.shake = 0.7; if (c) note(`Hit by ${nameOf(c)}`); } else if (c === me) note(`You hit ${nameOf(a)}`); if (d && k) view.fx.burst(k.x, k.y + 1, k.z, d * 4, 7, { col: '#ffd84a', size: 0.26, life: 0.7, grav: 14, up: 4 }); }
    else if (t === 'line' && mine && b > 1 && b <= sim.opts.laps) { const now = sim.t / 60, lap = now - lapAt; lapAt = now; if (lap > 5 && (!lapBest || lap < lapBest)) lapBest = lap; big(b === sim.opts.laps ? 'Final lap' : time(lap), 'pop small'); snd.lap(b === sim.opts.laps); }
    else if (t === 'finish') { if (mine) { if (k) k.time = c; doneAt = performance.now(); const lap = c - lapAt; if (lap > 5 && (!lapBest || lap < lapBest)) lapBest = lap; big(sim.karts.length > 1 ? 'Finish!' : time(c), 'stay'); snd.win(b < 4); view.fx.burst(k.x, k.y + 3, k.z, 60, 14, { col: PAINTS, size: 0.35, life: 1.6, grav: 9, up: 6 }); if (mode !== 'party') setTimeout(() => { if (sim && doneAt && !sim.over) { sim.rank(); sim.stop(); events(sim.ev.splice(0), true); } }, 3200); } else if (mode === 'party') note(`${nameOf(a)} finished ${b}${ord(b)}`); }
    else if (t === 'over') { const now = sim; setTimeout(() => { if (sim === now) results(); }, mode === 'party' ? 900 : 100); }
  }
}
let flash = 0;
function results() {
  if (!sim || $('.sheet[data-stay]')) return; motor(null); const rows = (mode === 'party' ? stats || sim.roster() : sim.roster()).slice().sort((a, b) => a.time - b.time), mine = rows.findIndex((r) => r.id === me) + 1, k = sim.car(me);
  if (mode === 'trial') return trialDone(k);
  if (!earned && mine) { earned = (k?.coins || 0) + PRIZE[mine - 1]; prefs.coins += earned; prefs.played++; if (mine === 1) prefs.won++; save(); }
  let last = false; if (mode === 'gp') { rows.forEach((r, i) => { r.p = G.POINTS[i]; gp.pts[r.id] = (gp.pts[r.id] || 0) + r.p; }); last = gp.round === 3; }
  const list = rows.map((r, i) => `<div class="${r.id === me ? 'me' : ''}" style="animation-delay:${i * 50}ms"><b>${i + 1}</b><img src="${view.face(r.look)}" alt=""><span>${esc(r.id === me ? 'You' : r.name)}</span><i>${time(r.time)}</i>${mode === 'gp' ? `<em>+${r.p}</em><u>${gp.pts[r.id]}</u>` : ''}</div>`).join('');
  const next = mode === 'gp' ? (last ? 'See the podium' : `Next: ${TRACKS[gp.round + 1].name}`) : mode === 'party' ? (P.boss ? 'Back to the lobby' : '') : 'Race again';
  const s = sheet(`<div class="res"><div><h2>${TRACKS[sim.opts.track].name}</h2><div class="rows ${mode === 'gp' ? 'gp' : ''}">${list}</div></div><div class="prize"><div class="place p${mine}">${mine}<small>${ord(mine)}</small></div><p>${lapBest ? `Best lap ${time(lapBest)}` : ''}</p><div class="purse" style="justify-self:center">${COIN}<span>+${earned}</span></div>${next ? `<button class="btn" id="again" type="button">${next}</button>` : '<p>Waiting for the host</p>'}<button class="btn quiet" id="out" type="button">Leave</button></div></div>`);
  s.dataset.stay = 1; $('#out', s).onclick = () => home(); const a = $('#again', s); if (a) { a.onclick = () => { if (mode === 'party') P.send({ t: 'lobby' }); else if (mode === 'gp') { if (last) podium(); else { gp.round++; race('gp'); } } else race('race'); }; a.focus({ focusVisible: false }); }
}
function podium() {
  const all = [{ id: me, name: 'You', look: prefs.look }, ...gp.bots].sort((a, b) => gp.pts[b.id] - gp.pts[a.id] || (a.id === me ? -1 : 1)), mine = all.findIndex((x) => x.id === me) + 1, bonus = [40, 25, 15][mine - 1] || 5; prefs.coins += bonus; if (mine === 1) prefs.cups++; save(); snd.win(mine < 4); const card = (i, c) => `<div style="--c:${c}"><img src="${view.picture(all[i].look)}" alt=""><b>${i + 1}</b>${esc(all[i].name)}<small>${gp.pts[all[i].id]} points</small></div>`;
  const s = sheet(`<h2>${mine === 1 ? 'You won the Grand Prix!' : `You came ${mine}${ord(mine)} in the Grand Prix`}</h2><div class="podium">${card(1, '#b9c6de')}${card(0, '#ffc62e')}${card(2, '#e08a4a')}</div><div class="duo"><button class="btn quiet" id="out" type="button">Leave</button><button class="btn" id="again" type="button">New Grand Prix</button></div><p class="note">You earned ${bonus} bonus coins. ${LV[prefs.level]} bots.</p>`); s.dataset.stay = 1; $('#out', s).onclick = () => home(); $('#again', s).onclick = cup;
}
function trialDone(k) {
  const key = 't' + sim.opts.track, was = prefs.best[key], t = Math.round(k.time * 1000) / 1000, best = !was || t < was; if (best) { prefs.best[key] = t; prefs.ghosts[key] = { look: prefs.look, p: rec.slice(0, 4000) }; } save();
  const s = sheet(`<div class="res"><div><h2>${TRACKS[sim.opts.track].name} time trial</h2><p style="font-size:64px;font-weight:900;line-height:1.1">${time(t)}</p><p class="note" style="font-size:16px">${best ? (was ? `New best, ${(was - t).toFixed(2)} seconds quicker.` : 'First time set.') : `${(t - was).toFixed(2)} seconds off your best of ${time(was)}.`} Best lap ${time(lapBest)}. Your best run comes back as a ghost to race against.</p></div><div class="prize"><button class="btn" id="again" type="button">Try again</button><button class="btn quiet" id="out" type="button">Leave</button></div></div>`); s.dataset.stay = 1; $('#out', s).onclick = () => home('match'); $('#again', s).onclick = () => race('trial'); $('#again', s).focus({ focusVisible: false });
}

// ---------- parties
const P = party('karts', {
  wait(h) { clear(); mode = 'party'; showroom(); app.innerHTML = `<div class="home mid"><section class="panel"><h2>${h}</h2><p class="note">One moment.</p></section></div>`; }, hello() { P.send({ t: 'look', v: prefs.look }); }, lobby(m) { if (!m.started) { clear(); mode = 'party'; lobby(m); } },
  message(m) {
    if (m.t === 'roster') { const fresh = !sim; sim = new G.Sim(m.opts); me = P.me; for (const k of m.karts) sim.add(k.id, k.name, k); sim.load(m.s); if (fresh) { history = []; unsent = []; seq = Math.max(seq, sim.car(me)?.ack || 0); stats = null; gp = null; enter(); } else { view.setKarts(sim.karts); for (const k of sim.karts) prev.set(k.id, [k.x, k.y, k.z, k.h]); hud(); placed = 0; slotKey = ''; } }
    else if (m.t === 's' && sim) sync(m); else if (m.t === 'stats') { stats = m.karts; for (const r of m.karts) { const k = sim?.car(r.id); if (k && r.time) k.time = r.time; } }
  },
  closed(why) { clear(); mode = 'home'; showroom(); app.innerHTML = `<div class="home mid"><section class="panel"><h2>Left the party</h2><p class="note">${why}</p><button class="btn" id="back" type="button">Back</button></section></div>`; $('#back').onclick = () => home('party'); }
});
// The server's version arrives a moment old. Take it, then replay the inputs it hasn't seen yet.
function sync(m) {
  const was = new Map(sim.karts.map((k) => [k.id, [k.x, k.y, k.z, k.h]])); sim.load(m.s); const k = sim.car(me); history = history.filter((h) => h[0] > (k ? k.ack : 0)); if (history.length > 90) history.splice(0, history.length - 90);
  for (const h of history) { if (k) k.inp = h[1]; sim.step(false); } sim.ev.length = 0;
  for (const o of sim.karts) { const b = was.get(o.id), p = prev.get(o.id); if (!b || !p) continue; const d = [o.x - b[0], o.y - b[1], o.z - b[2]]; view.nudge(o.id, -d[0], -d[1], -d[2]); for (let i = 0; i < 3; i++) p[i] += d[i]; p[3] += o.h - b[3]; } if (m.e.some((e) => e[0] === 'over')) sim.over = true; events(m.e, false);
}
function lobby(L) {
  const boss = P.boss, o = L.opts, seats = Array.from({ length: G.MAX }, (_, i) => { const p = L.players[i]; return p ? `<div class="seat ${p.id === P.me ? 'me' : ''}"><img src="${view.picture(p.look || 0)}" alt=""><b>${esc(p.name)}</b><em>${p.id === L.host ? 'Host' : ''}${p.id === P.me ? ' You' : ''}</em>${kickButton(P, p)}</div>` : `<div class="seat free"><b>${o.bots ? 'A bot races here' : 'Open place'}</b></div>`; }).join('');
  if (o.track >= 0) { view.setTrack(o.track); showroom(); }
  app.innerHTML = `<div class="room"><header><div><h1>Kart Rush party</h1><p>${boss ? 'Share the code, pick a track, then start.' : 'The host picks the track and starts the race.'}</p></div>${codeTiles(P.code)}</header><div class="seats8">${seats}</div>
    <div class="optbar"><div class="field trk"><span>Track</span>${seg('track', [...TRACKS.map((t, i) => [i, t.name]), [-1, 'Surprise']], o.track)}</div><div class="field"><span>Laps</span>${seg('laps', [[2, 2], [3, 3], [5, 5]], o.laps)}</div><div class="field"><span>Items</span>${seg('items', [[true, 'On'], [false, 'Off']], o.items)}</div><div class="field"><span>Bots</span>${seg('bots', [[true, 'On'], [false, 'Off']], o.bots)}</div><div class="field wide2"><span>Bot skill</span>${seg('level', LV.map((x, i) => [i, x]), o.level)}</div></div>
    <footer><button class="btn quiet" id="leave" type="button">Leave</button>${boss ? '<button class="btn start" id="go" type="button">Start the race</button>' : '<p class="note">Waiting for the host</p>'}</footer></div>`;
  $$('[data-seg]').forEach((b) => { b.disabled = !boss; b.onclick = () => P.send({ t: 'opts', opts: { ...o, [b.dataset.seg]: ['bots', 'items'].includes(b.dataset.seg) ? b.dataset.v === 'true' : Number(b.dataset.v) } }); }); $('#leave').onclick = () => home(); if (boss) $('#go').onclick = () => P.send({ t: 'start' }); wireCode(P.code);
}

// ---------- camera: behind the kart, swinging out a little in drifts
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function follow(k, dt, snap) {
  const back = k.inp & K.V && playing() && !k.fin, T = sim.T; if (k.fin) { cam.h += dt * 0.7; } else cam.h += wrap(k.h - (k.dr ? k.dr * 0.12 : 0) - cam.h) * (snap ? 1 : 1 - Math.exp(-dt * (k.spin > 0 ? 3 : 8)));
  const h = cam.h + (back ? Math.PI : 0), far = [5.1, 6.3, 7.9][prefs.far], up = [2.3, 2.75, 3.4][prefs.far]; cam.py = snap ? k.y : lerp(cam.py, k.y, 1 - Math.exp(-dt * (k.air ? 5 : 13))); let x = k.x - Math.cos(h) * far, z = k.z - Math.sin(h) * far;
  const o = { x, z, i: k.i }; sim.locate(o, 10, 10); const slope = T.y[o.i];
  cam.x = x; cam.z = z; cam.y = Math.max(cam.py + up, slope + 1.2); cam.lx = k.x + Math.cos(h) * 7; cam.lz = k.z + Math.sin(h) * 7; const ahead = { x: cam.lx, z: cam.lz, i: k.i }; const g = sim.locate(ahead, 8, 8).g; cam.ly = lerp(cam.ly, lerp(cam.py + 1, g + 1, 0.55), snap ? 1 : 1 - Math.exp(-dt * 7));
  cam.shake *= Math.exp(-dt * 5.5); const s = prefs.shake ? cam.shake : 0, r = () => (Math.random() - 0.5) * s, C = view.camera; C.position.set(cam.x + r(), cam.y + r(), cam.z + r()); C.lookAt(cam.lx, cam.ly, cam.lz);
  const want = 66 + clamp((k.s - 20) / 23, 0, 1) * 13 + (k.bo > 0 || k.star > 0 ? 5 : 0); cam.fov = lerp(cam.fov, want, 1 - Math.exp(-dt * 5)); if (Math.abs(C.fov - cam.fov) > 0.05) { C.fov = cam.fov; C.updateProjectionMatrix(); }
}

// ---------- every frame
function step() {
  const k = sim.car(me); for (const o of sim.karts) { const p = prev.get(o.id); if (p) { p[0] = o.x; p[1] = o.y; p[2] = o.z; p[3] = o.h; } else prev.set(o.id, [o.x, o.y, o.z, o.h]); }
  if (mode === 'party') { if (sim.over) return; const v = playing() && !k?.fin ? input() : 0; history.push([++seq, v]); unsent.push(v); if (k) k.inp = v; if (unsent.length >= 3) { P.send({ t: 'i', n: seq, k: unsent }); unsent = []; } sim.step(false); }
  else { if (k && !k.fin) k.inp = playing() ? input() : 0; sim.step(true); if (mode === 'trial' && k && !k.fin && sim.t >= 0 && sim.t % 6 === 0) rec.push(Math.round(k.x * 10), Math.round(k.y * 10), Math.round(k.z * 10), Math.round(k.h * 100)); }
  events(sim.ev.splice(0), true);
}
let lastT = 0, turn = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(400, now - lastT), dt = Math.min(0.1, ms / 1000); lastT = now; if (flash > 0) flash -= dt * 2.5; $('#view').style.filter = flash > 0 ? `brightness(${1 + flash * 1.6})` : '';
  if (sim) {
    if (!paused) { acc += Math.min(dt, 0.09); while (acc >= DT && sim) { acc -= DT; step(); } } if (!sim) return;
    const f = clamp(acc / DT, 0, 1), k = sim.car(me) || sim.karts[0], see = (o) => { const p = prev.get(o.id); return p && !sim.over ? { ...o, x: lerp(p[0], o.x, f), y: lerp(p[1], o.y, f), z: lerp(p[2], o.z, f), h: p[3] + wrap(o.h - p[3]) * f } : o; }; let mine = null;
    for (const o of sim.karts) { const s = see(o); if (o === k) mine = s; view.placeKart(s, paused ? 0 : dt, o === k); } view.placeShots(sim.shots, paused ? 0 : dt);
    if (ghost && mode === 'trial') { const g = ghost.p, j = Math.max(0, sim.t + f) / 6, a = Math.floor(j) * 4, u = j % 1; view.placeGhost(sim.t > 0 && a + 7 < g.length ? [lerp(g[a], g[a + 4], u) / 10, lerp(g[a + 1], g[a + 5], u) / 10, lerp(g[a + 2], g[a + 6], u) / 10, lerp(g[a + 3], g[a + 7], u) / 100] : null, ghost.look); }
    const o = view.karts.get(k.id); follow(o ? { ...mine, x: mine.x + o.e[0], y: mine.y + o.e[1], z: mine.z + o.e[2] } : mine, dt); motor(k); drawHud(sim.car(me), dt); view.frame(paused ? 0 : dt, ms, sim);
  } else {
    turn += dt * 0.3; const C = view.camera, wide = innerWidth > 1000, a = show.h + 0.75 + Math.sin(turn) * 0.75, low = tab === 'garage', d = low ? 4.3 : 4.9, off = wide && !$('.room') ? 1.35 : 0; view.placeKart(show, dt, true); C.fov = 48; C.updateProjectionMatrix(); const x = Math.cos(a) * d, z = Math.sin(a) * d; cam.x = show.x + x; cam.z = show.z + z; C.position.set(show.x + x, show.y + 1.9, show.z + z); C.lookAt(show.x - Math.sin(a) * off, show.y + (low ? -0.25 : 0.75), show.z + Math.cos(a) * off); view.frame(dt, ms, { boxes: [], coins: [] });
  }
}
await store.load(); B.check(); { const L = unpackLook(Math.abs(Math.floor(prefs.look)) || 0); if (!Array.isArray(prefs.own)) prefs.own = []; for (const k of ['k0', 'k4', 'h0']) if (!prefs.own.includes(k)) prefs.own.push(k); prefs.look = packLook(prefs.own.includes('k' + L.kart) ? L.kart : 0, L.paint, prefs.own.includes('h' + L.hat) ? L.hat : 0); }
for (const [k, l] of [['track', [0, 1, 2, 3]], ['laps', [3, 2, 5]], ['level', [0, 1, 2]], ['far', [1, 0, 2]]]) if (!l.includes(prefs[k])) prefs[k] = l[0]; if (!['auto', 'low', 'high'].includes(prefs.quality)) prefs.quality = 'auto';
audio.muted = prefs.mute; const ready = () => document.body.classList.add('ready');
try { view = createView($('#view')); view.S.setQuality(prefs.quality); home(); requestAnimationFrame(frame); } catch (e) { console.error(e); app.innerHTML = '<div class="home mid"><section class="panel"><h2>3D graphics are off</h2><p class="note">This needs WebGL. Turn on hardware acceleration in your browser settings, then open this again.</p></section></div>'; }
Promise.race([document.fonts.load('16px Inter'), new Promise((r) => setTimeout(r, 4000))]).then(ready, ready);
