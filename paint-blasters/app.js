// Paint Blasters: screens, controls, your own movement and shots, and the display. Bot matches run the shared rules
// here; in a party the server runs them, and this page only moves its own player and reports its shots.
import { $, $$, esc, clamp, lerp, setText, toast, seg, vault, audio, party, partyPanel, wirePartyPanel, codeTiles, wireCode, kickButton, binder, keyCode } from '../shared/kit.js';
import { partyTab } from '../shared/party.js';
import { createReplay } from './replay.js';
import * as G from './engine.js';
import { createView, TEAM, COLS } from './view.js';

const app = $('#app'), { GUNS, LADDER, MODES } = G;
const prefs = { name: '', mode: 'teams', map: 'Any', size: 6, mins: 5, level: 1, sens: 5, fov: 78, help: true, mute: false, quality: 'auto', vol: 0.5, zoomSens: 5, invert: false, tapZoom: false, tapCrouch: false, shake: true, replay: true, cross: '#ffffff', crossSize: 1, binds: {}, look: 3210, coins: 0, own: [0, 1, 2, 3], hats: [0], played: 0, won: 0, splats: 0, bestRun: 0, seen: false };
const store = vault('paint-blasters', prefs), save = () => store.save();
const TEAMS = ['Blue', 'Orange'], MODE_L = [['teams', 'Teams'], ['solo', 'Solo'], ['ladder', 'Blaster ladder']], MAP_L = [['Any', 'Any'], ...G.MAPS.map((m) => [m, m])];
const MODE_HELP = { teams: 'First team to 40 splats wins.', solo: 'Everyone for themselves. First to 20 splats wins.', ladder: 'Every splat moves you to the next blaster. First to finish all 12 steps wins.' };

const ICON = { teams: '<circle cx="8" cy="8" r="4" fill="#18a8ff"/><path d="M1 21a7 7 0 0 1 14 0z" fill="#18a8ff"/><circle cx="17" cy="9" r="3.6" fill="#ff5a36"/><path d="M11 21a6.2 6.2 0 0 1 12 0z" fill="#ff5a36"/>', solo: '<path d="M4 4h16v5a8 8 0 0 1-16 0z" fill="#ffc21f"/><path d="M4 6H1.5c0 4 1.5 6 4.5 6M20 6h2.5c0 4-1.5 6-4.5 6" fill="none" stroke="#ffc21f" stroke-width="2"/><path d="M10 16h4v3h3v3H7v-3h3z" fill="#e79a10"/>', ladder: '<path d="M2 22v-6h5v-5h5V6h5V2h5v20z" fill="#a348e0"/><path d="M4 9l5-5M9 8V4H5" fill="none" stroke="#37d67a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' };
const icon = (k) => `<svg class="mi" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const modeCards = (now, off) => `<div class="picks modes">${MODE_L.map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${now === k}" class="${now === k ? 'on' : ''}" ${off ? 'disabled' : ''}>${icon(k)}<span>${l}<small>${MODE_HELP[k]}</small></span></button>`).join('')}</div>`;

let view = null, mode = 'home', sim = null, me = 0, menu = false, locked = false;
const my = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, yaw: 0, pitch: 0, life: -1, ammo: [], gun: 0, next: 0, load: 0, zoom: 0, eye: 0, dead: true, turn: 0, by: 0, h: G.EYE, low: false, run: false, slide: 0, slideAt: 0, slideAsk: false, kit: [0, 1, 2, 3], out: 0, how: null, lifeS: 0, lifeD: 0, tapLow: false };
let clock = 0, acc = 0, simAcc = 0, sendAt = 0, snaps = [], base = 0, stats = null, shake = 0, lastGun = 1, earned = 0, upAt = 0;

// ---------- controls
const B = binder([['fwd', 'Forwards', ['KeyW']], ['back', 'Backwards', ['KeyS']], ['left', 'Left', ['KeyA']], ['right', 'Right', ['KeyD']], ['jump', 'Jump', ['Space']], ['sprint', 'Sprint', ['ShiftLeft']], ['crouch', 'Crouch and slide', ['ControlLeft', 'KeyC']], ['fire', 'Fire', ['Mouse0', 'KeyF']], ['zoom', 'Zoom', ['Mouse2', 'KeyE']], ['reload', 'Refill', ['KeyR']], ['last', 'Last blaster', ['KeyQ']], ['s1', 'Blaster 1', ['Digit1']], ['s2', 'Blaster 2', ['Digit2']], ['s3', 'Blaster 3', ['Digit3']], ['s4', 'Blaster 4', ['Digit4']], ['scores', 'Scores', ['Tab']]], prefs, () => save());
const keys = B.held; let trigger = false, fresh = false, aiming = false;
const typing = () => { const e = document.activeElement; return /^(INPUT|TEXTAREA)$/.test(e?.tagName || '') && e.type !== 'range'; };
const live = () => sim && mode !== 'home' && !menu && !sim.over;
const canvas = $('#view');
function grab() { try { const r = canvas.requestPointerLock?.({ unadjustedMovement: true }); r?.catch?.(() => { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} }); } catch {} }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas;
  // The mouse can be captured a moment after a menu has opened. Give it straight back, or the menu cannot be clicked.
  if (locked && !live()) { document.exitPointerLock(); return; }
  if (was && !locked && live() && !document.hidden) openMenu(); if (!locked) { trigger = aiming = false; } });
const zoomSlow = () => (GUNS[my.gun].zoom ? 0.3 : 0.6) * (0.4 + prefs.zoomSens * 0.12);
addEventListener('mousemove', (e) => {
  if (!live() || (!locked && !(e.buttons & 1 && e.target === canvas))) return;
  const s = 0.00042 * (prefs.sens + 1) * (my.zoom > 0.5 ? zoomSlow() : 1) * (slow ? 0.55 : 1), dx = clamp(e.movementX, -300, 300), dy = clamp(e.movementY, -300, 300) * (prefs.invert ? -1 : 1);
  my.yaw += dx * s; my.pitch = clamp(my.pitch - dy * s, -1.5, 1.5); my.turn += dx * s;
});
addEventListener('mousedown', (e) => { audio.unlock(); if (!live() || e.target !== canvas) return; e.preventDefault(); if (!locked) grab(); if (my.dead) return respawn(); press('Mouse' + e.button); });
// A key or button going down. Holding is read from the keys themselves, so a release that is never reported cannot stick.
function press(code) {
  const id = B.on(code); keys.add(keyCode(code)); trigger = B.is('fire'); if (!prefs.tapZoom) aiming = B.is('zoom'); if (id === 'fire') fresh = true;
  if (id === 'zoom' && prefs.tapZoom) aiming = !aiming; else if (id === 'crouch' && prefs.tapCrouch) my.tapLow = !my.tapLow; else if (id === 'last') pick(lastGun); else if (id === 'reload') reload(); else if (/^s[1-4]$/.test(id || '')) pick(my.kit[id[1] - 1]);
}
const lift = (e) => { B.sync(e); if (trigger) trigger = B.is('fire'); if (aiming && !prefs.tapZoom) aiming = B.is('zoom'); };
for (const t of ['mouseup', 'mousemove', 'mouseenter']) document.addEventListener(t, lift);
addEventListener('contextmenu', (e) => { if (e.target === canvas || locked) e.preventDefault(); });
addEventListener('wheel', (e) => { if (live() && !menu) pick(my.kit[(my.kit.indexOf(my.gun) + (e.deltaY > 0 ? 1 : 3)) % 4]); }, { passive: true });
addEventListener('keydown', (e) => {
  audio.unlock(); if (typing() || e.metaKey || e.altKey || (e.ctrlKey && !live()) || !sim || mode === 'home') return;
  if (e.code === 'Escape' && !locked) { e.preventDefault(); if (menu) closeMenu(); else openMenu(); return; }
  const id = B.on(e.code); if (id === 'scores') { e.preventDefault(); board(true); return; }
  if (!live()) return;
  if (id || /^(Arrow|Space|Enter|Tab)/.test(e.code) || (e.ctrlKey && /^(Key|Digit)/.test(e.code))) e.preventDefault();
  if (e.repeat) return; if (my.dead) { if (id === 'jump' && R.on && clock - my.out < G.OUT) R.stop(); respawn(); }
  press(e.code); if (!id && e.code === 'KeyM') { prefs.mute = !prefs.mute; audio.mute(prefs.mute); save(); }
});
addEventListener('keyup', (e) => { keys.delete(keyCode(e.code)); lift(e); if (B.on(e.code) === 'scores') board(false); });
addEventListener('blur', () => { keys.clear(); trigger = aiming = false; board(false); });
// Ctrl and W together close a tab, and a page cannot stop that. While Ctrl is held for crouching, the browser asks first.
addEventListener('beforeunload', (e) => { if (live() && keys.has('ControlLeft')) { keys.clear(); e.preventDefault(); e.returnValue = ''; } });
const down = (c) => keys.has(c) && !B.on(c);

// ---------- sound
const vol = (x, y, z) => clamp(1.15 - Math.hypot(x - my.x, y - my.y, z - my.z) / 40, 0.04, 1);
const snd = {
  fire(n, v) { const w = [0, 1, 2, 3, 0, 1, 0, 2, 3, 0][n]; if (n === 8) audio.noise(0.4, { freq: 700, to: 2600, vol: 0.4 * v }); if (n === 6 || n === 9) v *= 0.7; if (n === 5) v *= 0.6; if (w === 0) { audio.noise(0.07, { freq: 1500, to: 600, vol: 0.32 * v }); audio.tone(420, 0.06, { type: 'triangle', to: 160, vol: 0.2 * v }); } else if (w === 1) { audio.noise(0.2, { freq: 800, to: 200, vol: 0.65 * v, q: 0.6 }); audio.tone(180, 0.14, { type: 'triangle', to: 60, vol: 0.4 * v }); } else if (w === 2) { audio.noise(0.28, { freq: 2600, to: 300, vol: 0.5 * v }); audio.tone(900, 0.2, { type: 'sawtooth', to: 120, vol: 0.14 * v }); } else { audio.tone(240, 0.22, { to: 90, vol: 0.5 * v }); audio.noise(0.1, { freq: 400, vol: 0.3 * v }); } },
  hit(head) { audio.tone(head ? 1500 : 980, 0.06, { type: 'square', vol: 0.09 }); if (head) audio.tone(2100, 0.09, { type: 'square', vol: 0.07, at: 0.05 }); },
  got() { audio.tone(660, 0.09, { type: 'triangle', vol: 0.3 }); audio.tone(990, 0.16, { type: 'triangle', vol: 0.3, at: 0.08 }); },
  hurt() { audio.noise(0.14, { freq: 350, vol: 0.5 }); }, out() { audio.tone(300, 0.5, { type: 'triangle', to: 70, vol: 0.4 }); audio.noise(0.4, { freq: 500, to: 120, vol: 0.4 }); },
  boom(v) { audio.noise(0.45, { type: 'lowpass', freq: 900, to: 90, vol: 0.8 * v }); audio.tone(120, 0.3, { to: 40, vol: 0.5 * v }); },
  click() { audio.tone(300, 0.04, { type: 'square', vol: 0.06 }); }, load() { audio.noise(0.08, { freq: 1200, vol: 0.2 }); audio.noise(0.08, { freq: 1700, vol: 0.2, at: 0.22 }); },
  slide() { audio.noise(0.5, { freq: 900, to: 250, vol: 0.28 }); }, jump() { audio.noise(0.09, { freq: 500, vol: 0.12 }); }, pad() { audio.tone(200, 0.35, { type: 'triangle', to: 900, vol: 0.3 }); }, item() { audio.tone(700, 0.1, { vol: 0.25 }); audio.tone(1050, 0.18, { vol: 0.25, at: 0.08 }); }, beep(hi) { audio.tone(hi ? 880 : 440, hi ? 0.35 : 0.14, { type: 'square', vol: 0.09 }); }, step() { audio.noise(0.05, { freq: 260, vol: 0.09 }); }
};

// ---------- starting and stopping
const colourOf = (p) => (!p ? '#fff' : sim.teams ? TEAM[p.team] : COLS[p.col]);
const paintPeople = () => view.setPeople(sim.players.filter((p) => p.id !== me).map((p) => ({ id: p.id, color: colourOf(p), hat: G.unpackLook(p.look).hat })).concat(sim.get(me) ? { id: 'ghost', color: colourOf(sim.get(me)), hat: G.unpackLook(sim.get(me).look).hat } : [])), hideGhost = () => view.placePerson('ghost', { dead: true }, 0);
let R = null;   // the replay after a splat
function clear() { R?.reset(); sim = null; me = 0; menu = false; snaps = []; stats = null; my.life = -1; my.dead = true; my.zoom = 0; trigger = aiming = fresh = false; keys.clear(); acc = simAcc = 0; shake = 0; my.tapLow = my.low = false; my.h = G.EYE; earned = 0; view.setPeople([]); view.hands(0, { show: false, base: prefs.fov }); $$('.sheet').forEach((x) => x.remove()); if (document.pointerLockElement) document.exitPointerLock(); }
function startBots() {
  P.leave(); clear(); mode = 'bots'; sim = new G.Sim({ mode: prefs.mode, map: prefs.map, size: prefs.size, mins: prefs.mins, level: prefs.level });
  let id = 1; me = id++; sim.add(me, 'You', 0, { look: prefs.look }); sim.fillBots(() => id++); enter();
}
function enter() {
  my.kit = G.unpackLook(prefs.look).kit; my.gun = my.kit[0]; lastGun = my.kit[1]; view.setMap(sim.map); paintPeople(); hud(); base = 0;
  const first = !prefs.seen; if (first) { prefs.seen = true; save(); }
  if (mode === 'bots') events(sim.ev.splice(0)); if (first) help(true); else grab();
}

// ---------- screens
let tab = '', hero = null, shopTab = 'guns', slot = 0, sel = 0;
const LV = ['Easy', 'Normal', 'Hard'], CROSS = ['#ffffff', '#5dff7a', '#ff5fd0', '#ffe14a', '#4ae3ff', '#ff4242'], TIERS = ['#7e8aa3', '#46a832', '#2f8fe6', '#a348e0', '#ea8a1f'];
const HATS = [['No hat', 0], ['Cap', 150], ['Beanie', 200], ['Headphones', 300], ['Cone', 350], ['Party hat', 250], ['Top hat', 500], ['Spikes', 600], ['Crown', 1200]];
const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#e79a10"/><circle cx="12" cy="12" r="8.6" fill="#ffd23f"/><path d="M12 5.5l1.9 4 4.4.6-3.2 3 .8 4.4-3.9-2.1-3.9 2.1.8-4.4-3.2-3 4.4-.6z" fill="#e79a10"/></svg>';
const purse = () => `<span class="purse">${COIN}<b>${prefs.coins}</b></span>`, sum = () => `${MODE_L.find((m) => m[0] === prefs.mode)[1]}, ${prefs.map === 'Any' ? 'any map' : prefs.map}, ${prefs.size} players`;
const nav = (id, label) => `<button type="button" data-tab="${id}" class="${tab === id ? 'on' : ''}">${label}</button>`;
function home(open = '') {
  P.leave(); clear(); mode = 'home'; tab = typeof open === 'string' ? open : ''; stand(G.getMap(prefs.map === 'Any' ? G.MAPS[Math.floor(Math.random() * G.MAPS.length)] : prefs.map));
  app.innerHTML = `<div class="lounge"><header><h1>Paint Blasters</h1>${purse()}</header>
    <nav class="stack"><button class="main" id="go" type="button">Play<small id="sum">${sum()}</small></button><div class="modepick" role="group" aria-label="Mode">${MODE_L.map(([k, l]) => `<button type="button" data-mode="${k}">${icon(k)}<b>${l}</b></button>`).join('')}<p id="mh"></p></div>${nav('match', 'Match setup')}${nav('kit', 'Loadout and shop')}${partyTab(nav('party', 'Party'))}<div class="duo">${nav('keys', 'Controls')}${nav('set', 'Settings')}</div></nav>
    <div id="drawer" hidden></div>
    <footer>${prefs.played ? `Won ${prefs.won} of ${prefs.played}. Splats ${prefs.splats}. Best run ${prefs.bestRun}. ` : ''}Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></footer></div>`;
  $('#go').onclick = startBots; wireTabs(); wireModes();
}
function setMode(k) { prefs.mode = k; save(); snd.click(); wireModes(); }
// Keeps every mode button on the menu showing the same choice.
function wireModes() { $$('[data-mode]').forEach((b) => { const on = b.dataset.mode === prefs.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => setMode(b.dataset.mode); }); setText($('#mh'), MODE_HELP[prefs.mode]); setText($('#sum'), sum()); }
function wireTabs() { $$('[data-tab]').forEach((b) => b.onclick = () => { tab = tab === b.dataset.tab && mode === 'home' ? '' : b.dataset.tab; $$('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab)); drawer(true); }); drawer(true); }
// Stand your painter on the map, facing the camera.
function stand(m) {
  view.setMap(m); let best = null, bs = -1;
  for (const [x, z] of [...m.starts[0], ...m.starts[1]]) { const l = Math.hypot(x, z), d = [-x / l, 0, -z / l], free = G.cast(m, [x, 0.6, z], d, 24).t; if (free > bs) { bs = free; best = { x, z, d }; } }
  hero = { x: best.x + best.d[0] * 3.5, z: best.z + best.d[2] * 3.5, cx: best.x, cz: best.z, d: best.d, yaw: Math.atan2(-best.d[0], best.d[2]) - 0.75 }; dress();
}
function dress() { const l = G.unpackLook(prefs.look); view.setPeople([{ id: 'me', color: TEAM[0], hat: l.hat }]); if (hero) hero.gun = l.kit[slot] ?? l.kit[0]; }
function relook(kit, hat) {
  prefs.look = G.packLook(kit, hat); save(); if (mode === 'home') dress(); else if (sim) { if (mode === 'party') P.send({ t: 'k', v: prefs.look }); else sim.kit(me, prefs.look); if (sim.wait <= 0) toast('Ready when you next respawn'); } snd.click(); drawer();
}
const KEYS = () => `<div class="keys"><b>${['fwd', 'left', 'back', 'right'].map(B.one).join(' ')}</b><span>Move</span><b>Mouse</b><span>Look around</span><b>${B.name('fire')}</b><span>Fire</span><b>${B.name('zoom')}</b><span>Zoom</span><b>${B.one('sprint')}</b><span>Sprint</span><b>${B.name('crouch')}</b><span>Crouch</span><b>Move + ${B.one('crouch')}</b><span>Slide. Sprint first to go further</span><b>${B.one('jump')}</b><span>Jump. Yellow pads launch you higher</span><b>${B.one('s1')} to ${B.one('s4')}</b><span>Change blaster, or scroll. ${B.one('last')} goes back</span><b>${B.one('reload')}</b><span>Refill</span><b>${B.one('scores')}</b><span>Scores</span><b>Esc</b><span>Menu</span></div>
  <p class="note">Red crosses clean you up and blue shields soak up paint. Hits on the head count for more. You can change every key in Controls.</p>`;
function drawer(fresh) {
  const d = $('#drawer'); if (!d) return; d.hidden = !tab; $('.lounge').classList.toggle('open', !!tab); if (!tab) return;
  d.className = 'panel drawer ' + (tab === 'kit' || tab === 'keys' ? 'broad' : ''); if (fresh) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; }
  if (tab === 'match') {
    d.innerHTML = `<h2>Match setup</h2>${modeCards(prefs.mode)}
      <div class="duo"><div class="field"><span>Map</span>${seg('map', MAP_L, prefs.map)}</div><div class="field"><span>Bots</span>${seg('level', LV.map((x, i) => [i, x]), prefs.level)}</div><div class="field"><span>Players</span>${seg('size', [2, 4, 6, 8].map((n) => [n, n]), prefs.size)}</div><div class="field"><span>Minutes</span>${seg('mins', [3, 5, 8].map((n) => [n, n]), prefs.mins)}</div></div>`;
    $$('[data-seg]', d).forEach((b) => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'mode' || k === 'map' ? v : Number(v); save(); mark(b); $('#sum').textContent = sum(); if (k === 'map' && v !== 'Any') stand(G.getMap(v)); }); wireModes();
  } else if (tab === 'party') { d.innerHTML = `<h2>Play with friends</h2>${partyPanel(prefs.name)}<p class="note">Up to 8 people. Bots fill the empty places.</p>`; wirePartyPanel(P, prefs, save); }
  else if (tab === 'keys') { d.innerHTML = `<h2>Controls</h2>${B.html()}<p class="note">Crouch while moving to slide, and sprint first to go further. The arrow keys look around if you have no mouse. Ctrl with W is also how browsers close a tab, so crouch with another key if yours keeps asking.</p>`; B.wire(d); }
  else if (tab === 'score') d.innerHTML = `<h2>Scores</h2><div class="tables">${table(stats || sim.roster())}</div>`;
  else if (tab === 'set') { d.innerHTML = `<h2>Settings</h2>${rows()}`; wireRows(d); }
  else shop(d);
}
const bar = (l, v) => `<span>${l}</span><i><u style="width:${Math.round(clamp(v, 0.06, 1) * 100)}%"></u></i>`;
function shop(d) {
  const { kit, hat } = G.unpackLook(prefs.look), guns = shopTab === 'guns', g = GUNS[sel], has = guns ? prefs.own.includes(sel) : prefs.hats.includes(sel), cost = guns ? g.cost : HATS[sel][1], at = kit.indexOf(sel), using = guns ? at === slot : hat === sel;
  d.innerHTML = `<div class="shoptop"><div class="seg"><button type="button" data-shop="guns" class="${guns ? 'on' : ''}">Blasters</button><button type="button" data-shop="hats" class="${guns ? '' : 'on'}">Hats</button></div>${guns ? `<div class="slots">${kit.map((w, i) => `<button type="button" class="slot ${i === slot ? 'on' : ''}" style="--r:${TIERS[GUNS[w].tier]}" data-slot="${i}" aria-label="Slot ${i + 1}, ${GUNS[w].name}"><u>${i + 1}</u><img src="${view.gunPic(w)}" alt=""></button>`).join('')}</div>` : ''}${mode === 'home' ? '' : purse()}</div>
    <div class="shop"><div class="goods ${guns ? '' : 'hats'}">${(guns ? GUNS.map((x) => [x.name, x.cost, x.tier]) : HATS.map((x) => [...x, [0, 0, 1, 1, 2, 1, 3, 3, 4][HATS.indexOf(x)]])).map(([n, c, t], i) => { const mine = guns ? prefs.own.includes(i) : prefs.hats.includes(i), on = guns ? kit.includes(i) : hat === i; return `<button type="button" class="${sel === i ? 'on' : ''}" style="--r:${TIERS[t]}" data-good="${i}"><img src="${guns ? view.gunPic(i) : view.hatPic(TEAM[0], i)}" alt=""><b>${n}</b><em>${on ? (guns ? `Slot ${kit.indexOf(i) + 1}` : 'Wearing') : mine ? 'Owned' : `${COIN}${c}`}</em></button>`; }).join('')}</div>
    <div class="detail"><div class="shot" style="--r:${TIERS[guns ? g.tier : 2]}"><img src="${guns ? view.gunPic(sel) : view.hatPic(TEAM[0], sel)}" alt=""></div><h3>${guns ? g.name : HATS[sel][0]}</h3><p>${guns ? g.about : 'Everyone in the match can see your hat.'}</p>
      ${guns ? `<div class="bars">${bar('Paint', g.dmg * Math.max(1, g.pellets) / 100)}${bar('Speed', 0.1 / g.rate + 0.05)}${bar('Reach', g.lob ? g.lob / 50 : g.range / 120)}${bar('Tank', g.clip / 60 + 0.05)}</div>` : ''}
      <button class="btn" id="deal" type="button" ${using || (!has && prefs.coins < cost) ? 'disabled' : ''}>${using ? (guns ? `In slot ${slot + 1}` : 'Wearing it') : has ? (guns ? `Put in slot ${slot + 1}` : 'Wear it') : prefs.coins < cost ? `${cost - prefs.coins} more coins needed` : `Buy for ${cost}`}</button><p class="note">Earn 10 coins a splat, 5 more for the head, and a bonus for every match you finish.</p></div></div>`;
  $$('[data-shop]', d).forEach((b) => b.onclick = () => { shopTab = b.dataset.shop; sel = shopTab === 'guns' ? kit[slot] : hat; drawer(); });
  $$('[data-slot]', d).forEach((b) => b.onclick = () => { slot = Number(b.dataset.slot); sel = kit[slot]; if (mode === 'home') dress(); drawer(); });
  $$('[data-good]', d).forEach((b) => b.onclick = () => { sel = Number(b.dataset.good); if (hero && guns) hero.gun = sel; drawer(); });
  $('#deal', d).onclick = () => {
    if (!has) { if (prefs.coins < cost) return; prefs.coins -= cost; (guns ? prefs.own : prefs.hats).push(sel); save(); snd.got(); $$('.purse b').forEach((x) => { x.textContent = prefs.coins; }); toast(`${guns ? g.name : HATS[sel][0]} is yours`); drawer(); return; }
    if (!guns) return relook(kit, sel); const k = kit.slice(); if (at >= 0) k[at] = k[slot]; k[slot] = sel; relook(k, hat);
  };
}
function gain(n) { prefs.coins += n; earned += n; save(); }
const mark = (b) => $$('button', b.parentElement).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
function sheet(html) { $$('.sheet').forEach((x) => x.remove()); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="panel">${html}</div>`; app.append(s); return s; }
function help() {
  menu = true; keys.clear(); trigger = aiming = false; if (document.pointerLockElement) document.exitPointerLock();
  const s = sheet(`<h2>Controls</h2>${KEYS()}<button class="btn" id="ok" type="button">Got it</button>`); s.firstChild.classList.add('land'); $('#ok', s).onclick = closeMenu; $('#ok', s).focus({ focusVisible: false });
}
const slide = (k, label, a, b, unit = '') => `<div class="field"><span>${label}<em data-out="${k}">${prefs[k]}${unit}</em></span><input type="range" data-range="${k}" min="${a}" max="${b}" value="${prefs[k]}" aria-label="${label}"></div>`, YES = [[true, 'On'], [false, 'Off']], HOLD = [[false, 'Hold'], [true, 'Press']];
const rows = () => `<div class="three">${slide('sens', 'Look speed', 1, 16)}${slide('zoomSens', 'Zoomed look speed', 1, 10)}${slide('fov', 'View width', 65, 100)}
  <div class="field"><span>Crosshair</span><div class="dots">${CROSS.map((c) => `<button type="button" data-cross="${c}" class="${prefs.cross === c ? 'on' : ''}" style="background:${c}" aria-label="Crosshair colour"></button>`).join('')}</div></div><div class="field"><span>Crosshair size</span>${seg('crossSize', [[0.75, 'Small'], [1, 'Normal'], [1.4, 'Big']], prefs.crossSize)}</div><div class="field"><span>Aim help</span>${seg('help', YES, prefs.help)}</div>
  <div class="field"><span>Zoom</span>${seg('tapZoom', HOLD, prefs.tapZoom)}</div><div class="field"><span>Crouch</span>${seg('tapCrouch', HOLD, prefs.tapCrouch)}</div><div class="field"><span>Upside down look</span>${seg('invert', YES, prefs.invert)}</div>
  <div class="field"><span>Graphics</span>${seg('quality', [['auto', 'Auto'], ['low', 'Fast'], ['high', 'Best']], prefs.quality)}</div><div class="field"><span>Sound</span>${seg('vol', [[0, 'Off'], [0.25, 'Low'], [0.5, 'Mid'], [0.9, 'Loud']], prefs.mute ? 0 : prefs.vol)}</div><div class="field"><span>Screen shake</span>${seg('shake', YES, prefs.shake)}</div><div class="field"><span>Splat replay</span>${seg('replay', YES, prefs.replay)}</div></div>`;
function wireRows(s) {
  $$('[data-seg]', s).forEach((b) => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'quality' ? v : k === 'vol' || k === 'crossSize' ? Number(v) : v === 'true'; if (k === 'vol') prefs.mute = false; save(); mark(b); if (k === 'quality') view.S.setQuality(v); if (k === 'vol') { audio.muted = false; audio.loud(prefs.vol); snd.click(); } if (k === 'crossSize') crossLook(); });
  $$('[data-range]', s).forEach((r) => { r.oninput = () => { prefs[r.dataset.range] = Number(r.value); $(`[data-out="${r.dataset.range}"]`, s).textContent = r.value; }; r.onchange = save; });
  $$('[data-cross]', s).forEach((b) => b.onclick = () => { prefs.cross = b.dataset.cross; save(); mark(b); crossLook(); });
}
function crossLook() { const c = $('#cross'); if (c) { c.style.setProperty('--x', prefs.cross); c.style.setProperty('--z', prefs.crossSize); $('#scope').style.setProperty('--x', prefs.cross === '#ffffff' ? '#ff3b3b' : prefs.cross); } }
function openMenu() {
  if (!sim || sim.over || menu) return; menu = true; keys.clear(); trigger = aiming = false; if (document.pointerLockElement) document.exitPointerLock(); $$('.sheet').forEach((x) => x.remove());
  tab = 'set'; const p = sim.get(me), s = document.createElement('div'); s.className = 'sheet paused';
  s.innerHTML = `<div class="lounge open"><header><h1>${mode === 'party' ? 'Menu' : 'Paused'}</h1><p>${mode === 'party' ? 'The match carries on without you while this is open.' : `${MODES[sim.opts.mode].name}, ${sim.map.name}. ${p?.splats || 0} splats, ${p?.outs || 0} outs, ${earned} coins so far.`}</p></header>
    <nav class="stack"><button class="main" id="ok" type="button">Carry on</button>${nav('set', 'Settings')}${nav('kit', 'Loadout and shop')}${nav('score', 'Scores')}${nav('keys', 'Controls')}<button id="out" type="button">Leave match</button></nav><div id="drawer"></div></div>`;
  app.append(s); $('#ok', s).onclick = closeMenu; $('#out', s).onclick = () => home(); wireTabs(); $('#ok', s).focus({ focusVisible: false });
}
function closeMenu() { menu = false; $$('.sheet').forEach((x) => { if (!x.dataset.stay) x.remove(); }); if (hotbar) hotbar(); grab(); }

// ---------- display
function hud() {
  app.innerHTML = `<div class="hud"><div class="hurt" id="hurt"></div><div class="scope" id="scope" hidden></div>
    <div class="score" id="score"></div><div class="feed" id="feed"></div><div class="big" id="big"></div><div class="tags" id="tags"></div><div class="dirs" id="dirs"></div>
    <div class="cross" id="cross"><i></i><i></i><i></i><i></i><b></b></div><div class="tick" id="tick"><i></i><i></i><i></i><i></i></div>
    <div class="vitals"><div class="vit sh"><svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/></svg><div><i id="shb"></i></div><b id="shn">0</b></div><div class="vit hp"><svg viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg><div><i id="hpb"></i></div><b id="hp">100</b></div></div>
    <div class="belt"><div class="ammo"><b id="am">0</b><span id="cl"></span></div><div class="slots" id="guns"></div></div><div class="mode" id="mv"></div><div class="brief" id="brief">${icon(sim.opts.mode)}<div><b>${MODE_L.find((m) => m[0] === sim.opts.mode)[1]}</b><span>${MODE_HELP[sim.opts.mode]}</span></div></div>
    <div class="out" id="outc" hidden></div><div class="board" id="board" hidden></div><button class="grab" id="grab" type="button" hidden>Click to look around</button></div>`;
  scoreRow(); tags(); hotbar(); crossLook(); $('#grab').onclick = () => grab();
}
// The bar of blasters, bottom right. On the ladder it shows the one you have and the one after it.
function hotbar() {
  const b = $('#guns'), p = sim?.get(me); if (!b || !p) return; const lad = sim.opts.mode === 'ladder', list = lad ? [LADDER[Math.min(p.step, 11)], LADDER[p.step + 1]].filter((x) => x !== undefined) : my.kit;
  b.innerHTML = list.map((w, i) => `<div class="slot" data-g="${w}" style="--r:${TIERS[GUNS[w].tier]}"><u>${lad ? (i ? 'Next' : p.step + 1) : i + 1}</u><img src="${view.gunPic(w, colourOf(p))}" alt=""><em></em></div>`).join(''); b.v = '';
}
function scoreRow() {
  const s = $('#score'); if (!s || !sim) return; const m = Math.floor(sim.left / 60), t = Math.max(0, Math.floor(sim.left % 60)), ck = `${m}:${String(t).padStart(2, '0')}`, mine = sim.get(me); let k, h;
  if (sim.teams) { k = `${sim.score}|${ck}`; h = `<b style="--t:${TEAM[0]}">${sim.score[0]}</b><span>${ck}<small>First to ${MODES.teams.goal}</small></span><b style="--t:${TEAM[1]}">${sim.score[1]}</b>`; }
  else return ranks(s, ck);
  if (s.k !== k) { s.k = k; s.innerHTML = h; }
}
// Everyone's picture in order, best first. Cards slide past each other as the order changes.
function ranks(s, ck) {
  const lad = sim.opts.mode === 'ladder', f = (p) => (lad ? p.step : p.splats), list = sim.players.slice().sort((a, b) => f(b) - f(a) || b.splats - a.splats || a.outs - b.outs || a.id - b.id), who = sim.players.map((p) => `${p.id}.${p.col}.${G.unpackLook(p.look).hat}`).sort().join();
  if (s.who !== who) {
    s.who = who; s.order = ''; s.className = 'score ranks'; s.innerHTML = `<div class="time"><b></b><small>${lad ? `${LADDER.length} steps` : `First to ${MODES.solo.goal}`}</small></div><div class="row" style="width:${list.length * 64 - 6}px">${sim.players.map((p) => `<div class="face ${p.id === me ? 'me' : ''}" data-f="${p.id}" style="--t:${colourOf(p)}"><u></u><img src="${view.hatPic(colourOf(p), G.unpackLook(p.look).hat)}" alt=""><b></b><em>${esc(p.id === me ? 'You' : p.name)}</em></div>`).join('')}</div>`;
  }
  setText($('.time b', s), ck); const order = list.map((p) => `${p.id}:${f(p)}`).join(); if (s.order === order) return; s.order = order;
  list.forEach((p, i) => { const e = $(`[data-f="${p.id}"]`, s); e.style.transform = `translateX(${i * 64}px)`; e.classList.toggle('first', !i && f(p) > 0); setText($('u', e), i + 1); setText($('b', e), f(p)); });
}
function tags() { const t = $('#tags'); if (t) t.innerHTML = sim.players.filter((p) => p.id !== me).map((p) => `<span data-id="${p.id}" style="--t:${colourOf(p)}">${esc(p.name)}</span>`).join(''); }
const nameOf = (id) => (id === me ? 'You' : sim.get(id)?.name || '');
function feed(html) { const f = $('#feed'); if (!f) return; const d = document.createElement('div'); d.innerHTML = html; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 4500); }
function big(text, sub = '') { const b = $('#big'); if (!b) return; b.innerHTML = text === '' ? '' : `<b>${text}</b>${sub ? `<span>${sub}</span>` : ''}`; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
function board(on) {
  const b = $('#board'); if (!b || !sim) return; b.hidden = !on || sim.over; if (!b.hidden) b.innerHTML = table(stats || sim.roster());
}
function table(list) {
  const lad = sim.opts.mode === 'ladder', rank = (a, b) => (lad ? b.step - a.step : 0) || b.splats - a.splats || a.outs - b.outs, row = (p) => `<tr class="${p.id === me ? 'me' : ''}"><td><i style="background:${sim.teams ? TEAM[p.team] : COLS[p.col]}"></i>${esc(p.id === me ? 'You' : p.name)}</td>${lad ? `<td>${p.step}</td>` : ''}<td>${p.splats}</td><td>${p.outs}</td><td>${p.best}</td><td>${Math.round(p.dmg)}</td></tr>`, head = (t, c) => `<tr style="--t:${c}"><th>${t}</th>${lad ? '<th>Step</th>' : ''}<th>Splats</th><th>Outs</th><th>Best run</th><th>Paint</th></tr>`;
  const L = list.slice().sort(rank); if (!sim.teams) return `<table>${head('Player', '#3b4166')}${L.map(row).join('')}</table>`;
  return [0, 1].map((t) => `<table>${head(`${TEAMS[t]} ${sim.score[t]}`, TEAM[t])}${L.filter((p) => p.team === t).map(row).join('')}</table>`).join('');
}
let tickT = 0, hurtT = 0, dirs = [];
function drawHud(dt) {
  const p = sim.get(me); if (!p) return; scoreRow(); const hp = my.dead ? 0 : Math.ceil(p.hp); setText($('#hp'), hp);
  const a = $('#hpb'), v = `${hp}|${p.sh}`; if (a.v !== v) { a.v = v; a.style.transform = `scaleX(${hp / 100})`; a.style.background = hp > 50 ? '' : hp > 25 ? '#ffb21f' : '#ff4242'; $('#shb').style.transform = `scaleX(${p.sh / 50})`; setText($('#shn'), p.sh); }
  const g = GUNS[my.gun], am = $('#am'); setText(am, my.load ? '...' : Math.max(0, my.ammo[my.gun] ?? 0)); setText($('#cl'), my.load ? 'Refilling' : `${g.clip}`); am.classList.toggle('low', (my.ammo[my.gun] ?? 0) <= g.clip * 0.25);
  const gs = $('#guns'), key = my.gun + '|' + my.ammo.join(); if (gs.v !== key) { gs.v = key; const lad = sim.opts.mode === 'ladder'; [...gs.children].forEach((e, i) => { const w = Number(e.dataset.g); e.classList.toggle('on', lad ? !i : w === my.gun); setText(e.lastChild, lad && i ? '' : Math.max(0, my.ammo[w] ?? 0)); }); }
  setText($('#mv'), my.dead ? '' : my.slide > 0 ? 'Sliding' : my.low ? 'Crouched' : '');
  $('#brief').hidden = !(sim.wait > 0); const n = sim.wait > 0 ? Math.ceil(sim.wait) : 0; if (drawHud.n !== n) { drawHud.n = n; if (n) { big(n); snd.beep(false); } }
  tickT -= dt; $('#tick').style.opacity = clamp(tickT * 6, 0, 1); hurtT = Math.max(0, hurtT - dt * 1.6); $('#hurt').style.opacity = clamp(hurtT + (hp > 0 && hp < 35 ? 0.35 : 0), 0, 0.9);
  const sp = GUNS[my.gun].spread, cr = $('#cross'), gap = Math.round(5 + sp * (GUNS[my.gun].zoom ? 60 : 380) * (my.low ? 0.65 : 1) + Math.min(7, Math.hypot(my.vx, my.vz) * 0.5)); if (cr.v !== gap) { cr.v = gap; cr.style.setProperty('--g', gap + 'px'); }
  const scoped = GUNS[my.gun].zoom && my.zoom > 0.75 && !my.dead; cr.hidden = scoped || (my.dead && !R.pov); $('#scope').hidden = !scoped;
  splatScreen(p);
  $('#grab').hidden = locked || menu || my.dead || sim.over || clock < 1.5 || !canvas.requestPointerLock;
  $$('#tags span').forEach((el) => {
    const o = sim.get(Number(el.dataset.id)), s = o && seen.get(o.id); let on = false;
    if (s && !s.dead && !R.on) { const d = Math.hypot(s.x - my.x, s.z - my.z), pal = sim.teams && o.team === p.team; if (pal || (d < 26 && G.cast(sim.map, [my.x, my.y + G.EYE, my.z], unit(s.x - my.x, s.y + 1.4 - my.y - G.EYE, s.z - my.z), d).t > d - 0.8)) { const c = view.S.toScreen(s.x, s.y + (s.low ? 1.65 : 2.1) + (G.unpackLook(o.look).hat ? 0.3 : 0), s.z); on = c.on; if (on) el.style.transform = `translate(${Math.round(c.x)}px,${Math.round(c.y)}px) translate(-50%,-100%)`; } }
    el.style.visibility = on ? '' : 'hidden';
  });
  const dd = $('#dirs'); dirs = dirs.filter((d) => (d.t -= dt) > 0); if (dirs.length || dd.children.length) { while (dd.children.length < dirs.length) dd.append(document.createElement('i')); while (dd.children.length > dirs.length) dd.lastChild.remove(); dirs.forEach((d, i) => { dd.children[i].style.transform = `rotate(${Math.atan2(d.x - my.x, -(d.z - my.z)) - my.yaw}rad) translateY(-120px)`; dd.children[i].style.opacity = d.t; }); }
}
// The screen after you are splatted: who did it and with what, your own numbers, and the wait.
const blot = (seed) => { let r = seed; const n = () => (r = (r * 16807) % 2147483647) / 2147483647, p = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, d = i % 2 ? 26 + n() * 8 : 32 + n() * 18; p.push([50 + Math.cos(a) * d, 50 + Math.sin(a) * d]); } let s = ''; p.forEach((q, i) => { const e = p[(i + 1) % 22], m = [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2]; s += i ? `Q${q.map((v) => v.toFixed(1))} ${m.map((v) => v.toFixed(1))}` : `M${m.map((v) => v.toFixed(1))}`; }); return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${s}Z" fill="currentColor"/>${[0, 1, 2].map(() => `<circle cx="${(n() * 90 + 5).toFixed(0)}" cy="${(n() * 90 + 5).toFixed(0)}" r="${(2 + n() * 4).toFixed(1)}" fill="currentColor"/>`).join('')}</svg>`; };
function splatScreen(p) {
  const oc = $('#outc'), on = my.dead && sim.wait <= 0 && !sim.over && my.life >= 0; if (oc.hidden === on) oc.hidden = !on; if (!on) { oc.v = ''; return; }
  const key = my.life + '|' + my.out; if (oc.v !== key) {
    oc.v = key; const h = my.how || {}, by = h.by && h.by !== me ? sim.get(h.by) : null, col = colourOf(by || p), look = G.unpackLook((by || p).look);
    oc.style.setProperty('--t', col); oc.innerHTML = `${[[-4, -12, 46, 11], [66, -18, 52, 5], [82, 34, 34, 23], [-9, 40, 30, 77]].map(([x, y, s, n]) => `<div class="blot" style="left:${x}%;top:${y}%;width:${s}vh">${blot(n + my.life)}</div>`).join('')}
      <div class="outbar"><div class="who"><img src="${view.personPic(col, look.hat, by ? h.w : my.gun)}" alt=""><div><span>${by ? 'Splatted by' : 'You splatted'}</span><b>${by ? esc(by.name) : 'yourself'}</b>${by ? `<div class="left"><i style="transform:scaleX(${h.hp / 100})"></i></div><em>${h.hp} health left</em>` : ''}</div>${by ? `<div class="with"><img src="${view.gunPic(h.w, col)}" alt=""><em>${GUNS[h.w].name}${h.head ? ', on the head' : ''}</em></div>` : ''}</div>
      <div class="back"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="43"/><circle id="ring" cx="50" cy="50" r="43" pathLength="1"/></svg><b id="wait"></b></div>
      <div class="life"><span>That life</span><dl><div><dt>Splats</dt><dd>${my.lifeS}</dd></div><div><dt>Paint</dt><dd>${Math.round(my.lifeD)}</dd></div><div><dt>Coins</dt><dd>${COIN}${earned}</dd></div></dl></div></div>${by ? `<div class="reel"><i></i><b>Replay</b><span id="reel"></span><small>${B.one('jump')} skips</small></div>` : ''}<p class="any" id="any">Press any button to respawn</p>`;
  }
  const left = G.OUT - (clock - my.out), ready = left <= 0; setText($('#wait'), ready ? 'Go' : Math.ceil(left)); $('#ring').style.strokeDashoffset = clamp(left / G.OUT, 0, 1); oc.classList.toggle('up', ready); oc.classList.toggle('film', R.on); if (R.on) setText($('#reel'), R.pov ? `${sim.get(my.how.by)?.name || 'Their'}${sim.get(my.how.by) ? "'s" : ''} view` : 'The final shot');
}
function respawn() { if (!my.dead || clock - my.out < G.OUT || clock - upAt < 0.25) return; upAt = clock; if (mode === 'party') P.send({ t: 'u' }); else sim.up(me); }
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// ---------- firing
function pick(w) { if (sim.opts.mode === 'ladder' || w === my.gun || my.dead || w === undefined) return; lastGun = my.gun; my.gun = w; my.load = 0; my.next = Math.max(my.next, clock + 0.28); aiming = !prefs.tapZoom && B.is('zoom'); snd.click(); if (mode === 'party') P.send({ t: 'w', v: w }); else sim.swap(me, w); }
function reload() { if (my.dead || my.load || my.ammo[my.gun] >= GUNS[my.gun].clip) return; my.load = clock + GUNS[my.gun].reload; snd.load(); if (mode === 'party') P.send({ t: 'r' }); else sim.reload(me); }
const seen = new Map();   // where each person is drawn right now; shots are measured against this
function shoot() {
  const g = GUNS[my.gun], pull = trigger; if (my.dead || sim.wait > 0 || my.load || clock < my.next || !(g.auto ? pull || fresh : fresh)) return; fresh = false;
  if (my.ammo[my.gun] <= 0) { reload(); return; }
  my.next = Math.max(my.next, clock - 0.02) + g.rate; my.ammo[my.gun]--;
  const p = sim.get(me), o = [my.x, my.y + my.h, my.z], col = colourOf(p), hits = new Map(), from = view.tip(), run = Math.hypot(my.vx, my.vz) / 8, sp = g.spread * (g.zoom ? 1 - my.zoom : 1) * (0.7 + run * 0.6 + (my.ground ? 0 : 0.5)) * (my.low ? 0.65 : 1);
  for (let i = 0; i < g.pellets; i++) {
    const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, h = sim.trace(p, o, my.yaw + Math.cos(a) * r, my.pitch + Math.sin(a) * r, g.range, (q) => seen.get(q.id));
    if (h.id) { const e = hits.get(h.id) || [h.id, 0, 0]; e[1]++; if (h.head) e[2]++; hits.set(h.id, e); }
    view.tracer(from, h.p, col, () => { if (h.id) view.fx.burst(...h.p, 4, 4, { col, size: 0.13, life: 0.35, grav: 9 }); else if (h.n) { view.mark(h.p, h.n, col, g.pellets > 1 ? 0.16 : g.zoom ? 0.5 : 0.26 + Math.random() * 0.12); if (!view.S.lite) view.fx.burst(...h.p, 3, 3, { col, size: 0.09, life: 0.3, grav: 9 }); } });
  }
  const m = { t: 'f', o, a: my.yaw, b: my.pitch, h: [...hits.values()] };
  if (mode === 'party') P.send({ ...m, o: o.map((v) => Math.round(v * 100) / 100), a: Math.round(my.yaw * 1e4) / 1e4, b: Math.round(my.pitch * 1e4) / 1e4 }); else { place(); sim.fire(me, m); }
  snd.fire(my.gun, 0.8); view.recoil(clamp(0.1 + g.kick * 15, 0.2, 1)); my.pitch = clamp(my.pitch + g.kick * 0.5, -1.5, 1.5); if (!g.auto) shake = Math.max(shake, g.kick * 5);
  if (my.ammo[my.gun] <= 0) setTimeout(() => sim && !my.load && my.ammo[my.gun] <= 0 && reload(), 260);
}
const place = () => sim.move(me, { x: my.x, y: my.y, z: my.z, a: my.yaw, b: my.pitch, g: my.ground, c: my.low, l: my.life });

// ---------- what happened
const RUNS = { 3: 'On a roll', 5: 'Unstoppable', 8: 'Masterpiece' };
function events(list) {
  let burst = null;
  for (const e of list) {
    const [t, a, b] = e;
    if (t === 'spawn') { const p = sim.get(a); if (a === me) { R.stop(); hideGhost(); Object.assign(my, { x: b, y: e[3], z: e[4], vx: 0, vy: 0, vz: 0, yaw: e[5], pitch: 0, life: e[6], dead: false, ground: true, load: 0, next: 0, zoom: 0, by: 0, slide: 0, lifeS: 0, lifeD: 0, tapLow: false, ammo: GUNS.map((g) => g.clip), eye: 0 }); if (p) { if (sim.opts.mode === 'ladder') my.gun = LADDER[Math.min(p.step, 11)]; else if (mode === 'bots') p.gun = my.gun; else P.send({ t: 'w', v: my.gun }); hotbar(); } } else if (p && snaps.length) for (const s of snaps) { const q = s.p.get(a); if (q) q.dead = true; } }
    else if (t === 'look') { const p = sim.get(a); if (p) { p.look = b; if (a === me) { my.kit = G.unpackLook(b).kit; if (sim.opts.mode !== 'ladder' && !my.kit.includes(my.gun)) my.gun = my.kit[0]; lastGun = my.kit.find((w) => w !== my.gun); hotbar(); } else paintPeople(); } }
    else if (t === 'fix' && a === me) { my.x = b; my.y = e[3]; my.z = e[4]; my.vx = my.vz = 0; }
    else if (t === 'fire') {
      R.shot({ c: clock, by: a, w: b, o: [e[3], e[4], e[5]], a: e[6], b: e[7], col: colourOf(sim.get(a)) }); if (a === me) continue;
      const g = GUNS[b], p = sim.get(a), o = [e[3], e[4], e[5]], col = colourOf(p); snd.fire(b, vol(...o) * (R.on ? 0.25 : 0.75)); if (R.on) continue; const from = view.muzzle(a) || o;
      for (let i = 0; i < Math.min(g.pellets, 5); i++) { const r = Math.random() * g.spread, q = Math.random() * 6.283, h = p ? sim.trace(p, o, e[6] + Math.cos(q) * r, e[7] + Math.sin(q) * r, g.range, (x) => (x.id === me ? (my.dead ? null : my) : seen.get(x.id))) : null; if (h) view.tracer(from, h.p, col, () => { if (h.n) view.mark(h.p, h.n, col, g.pellets > 1 ? 0.17 : 0.3); }); }
    } else if (t === 'lob') { const s = R.last(b); if (s) Object.assign(s, { lob: a, p: [e[3], e[4], e[5]], v: [e[6], e[7], e[8]] }); view.addLob(a, [e[3], e[4], e[5]], [e[6], e[7], e[8]], colourOf(sim.get(b)), e[9]); }
    else if (t === 'boom') {
      const p = [e[3], e[4], e[5]]; burst = { id: a, by: b, p }; view.dropLob(a); if (R.on) continue; view.boom(p, colourOf(sim.get(b))); snd.boom(vol(...p)); const d = Math.hypot(my.x - p[0], my.y + 0.9 - p[1], my.z - p[2]); shake = Math.max(shake, clamp(1 - d / 14, 0, 0.8));
      // Your own blobs throw you about, so they can be used to jump higher.
      const by = sim.get(b), mine = b === me; if (!my.dead && d < GUNS[e[6]].blast && (mine || !sim.teams || by?.team !== sim.get(me)?.team)) { const k = (1 - Math.max(0, d - 0.9) / GUNS[e[6]].blast) * (mine ? 1 : 0.6), u = unit(my.x - p[0], 0, my.z - p[2]); my.vx += u[0] * 9 * k; my.vz += u[2] * 9 * k; my.vy = Math.max(my.vy, 0) + 11 * k; my.ground = false; }
    } else if (t === 'hurt') {
      if (a === me) { hurtT = Math.min(0.9, hurtT + 0.25 + e[3] / 110); snd.hurt(); const q = seen.get(b); if (q) dirs.push({ x: q.x, z: q.z, t: 1 }); if (dirs.length > 4) dirs.shift(); }
      else if (b === me) { my.lifeD += e[3]; tickT = 0.28; $('#tick').className = 'tick' + (e[4] ? ' head' : ''); snd.hit(e[4]); }
    } else if (t === 'splat') {
      const q = sim.get(a), by = sim.get(b), col = by && by !== q ? colourOf(by) : colourOf(q), p = [e[5], e[6], e[7]];
      if (!R.on) view.fx.burst(p[0], p[1] + 1, p[2], view.S.lite ? 22 : 46, 7, { col: [col, col, '#fff'], size: 0.24, life: 0.8, grav: 13, up: 2 }); const splash = () => { for (let i = 0; i < 5; i++) { const x = p[0] + (Math.random() - 0.5) * 2.4, z = p[2] + (Math.random() - 0.5) * 2.4, y = G.height(sim.map, x, z); if (y < p[1] + 1) view.mark([x, y, z], [0, 1, 0], col, 0.5 + Math.random() * 0.5); } };
      if (a !== me) splash();
      feed(`<b style="--t:${colourOf(by)}">${by && by !== q ? esc(nameOf(b)) : ''}</b><span>${by && by !== q ? GUNS[e[3]]?.name || '' : 'slipped up'}${e[4] ? ', head' : ''}</span><b style="--t:${colourOf(q)}">${esc(nameOf(a))}</b>`);
      if (a === me) { my.dead = true; my.out = clock; my.how = { by: b, w: e[3], head: e[4], hp: Math.max(0, Math.ceil(by?.hp || 0)) }; my.by = b; if (!(prefs.replay && by && by !== q && !sim.over && R.cue({ splash, c: clock, by: b, me, w: e[3], head: e[4], col: colourOf(by), map: sim.map, lag: mode === 'bots' ? 0.035 : 0.14, fov: prefs.fov, ...(GUNS[e[3]].lob ? { blob: burst?.by === b ? burst.id : -1, boom: burst?.p } : {}) }))) splash(); my.zoom = 0; trigger = aiming = false; my.vy = 0; snd.out(); } else if (b === me) { snd.got(); big('', ''); const n = $('#big'); n.innerHTML = `<span class="got">${e[4] ? 'Top shot on' : 'Splatted'} ${esc(nameOf(a))}<em>${COIN}${e[4] ? 15 : 10}</em></span>`; prefs.splats++; my.lifeS++; gain(e[4] ? 15 : 10); }
    } else if (t === 'run') { if (a === me) { big(RUNS[b], `${b} in a row`); if (b > prefs.bestRun) prefs.bestRun = b; } else feed(`<b style="--t:${colourOf(sim.get(a))}">${esc(nameOf(a))}</b><span>${b} in a row</span>`); }
    else if (t === 'rung') { if (a === me) { my.gun = LADDER[Math.min(b, 11)]; my.load = 0; my.ammo[my.gun] = GUNS[my.gun].clip; my.next = Math.max(my.next, clock + 0.25); const p = sim.get(me); if (p) p.step = b; hotbar(); } }
    else if (t === 'item') { if (a === me) { snd.item(); feed(`<span>${sim.map.items[b].kind ? 'Shield up' : 'Cleaned up'}</span>`); } }
    else if (t === 'go') { big('Go!'); snd.beep(true); }
    else if (t === 'over') { R.stop(); sim.over = true; sim.winner = a; if (document.pointerLockElement) document.exitPointerLock(); big('Time to count'); setTimeout(results, 1100); }
  }
}
function results() {
  if (!sim || $('.sheet[data-stay]')) return; const p = sim.get(me), w = sim.winner, won = sim.teams ? w === p?.team : w === me, draw = sim.teams && w === -1, list = stats || sim.roster(); prefs.played++; if (won) prefs.won++; const r = list.find((x) => x.id === me); if (r && r.best > prefs.bestRun) prefs.bestRun = r.best; const bonus = won ? 70 : 20; gain(bonus); big(''); snd[won ? 'got' : 'click']();
  menu = true; const s = sheet(`<h2>${draw ? 'A draw' : won ? 'You win!' : sim.teams ? `${TEAMS[w]} team wins` : `${esc(nameOf(w))} wins`}</h2><div class="tables">${table(list)}</div><p class="haul">${COIN}<b>${earned} coins</b> this match, with ${bonus} for ${won ? 'winning' : 'finishing'}. You have ${prefs.coins}.</p><div class="two"><button class="btn quiet" id="out" type="button">Leave</button>${mode !== 'party' ? '<button class="btn" id="again" type="button">Play again</button>' : P.boss ? '<button class="btn" id="again" type="button">Back to the lobby</button>' : '<p class="note">Waiting for the host</p>'}</div>`);
  s.dataset.stay = 1; s.firstChild.classList.add('land', 'ends', won ? 'won' : 'lost'); $('#out', s).onclick = () => home(); const a = $('#again', s); if (a) { a.onclick = () => (mode === 'party' ? P.send({ t: 'lobby' }) : startBots()); a.focus({ focusVisible: false }); }
}

// ---------- parties
const P = party('paint', {
  hello() { P.send({ t: 'look', v: prefs.look }); },
  wait(h) { clear(); mode = 'party'; app.innerHTML = `<div class="home mid"><section class="panel"><h2>${h}</h2><p class="note">One moment.</p></section></div>`; },
  lobby(m) { if (!m.started) { clear(); mode = 'party'; lobby(m); } },
  message(m) {
    if (m.t === 'roster') {
      const first = !sim, old = sim; sim = new G.Sim(m.opts); sim.players = []; me = P.me;
      for (const c of m.people) { const p = sim.add(c.id, c.name, c.team, { bot: c.bot, look: c.look }); Object.assign(p, c, { brain: null }); } sim.ev.length = 0; sim.apply(m.s);
      if (first) { snaps = []; stats = null; enter(); P.send({ t: 'k', v: prefs.look }); const p = sim.get(me); if (p && !p.dead) events([['spawn', me, p.x, p.y, p.z, p.yaw, m.people.find((c) => c.id === me).life]]); } else { sim.over = old.over; paintPeople(); tags(); }
    } else if (m.t === 's' && sim) {
      const p = sim.get(me), g = p && p.gun; sim.apply(m.s); if (p) p.gun = g; const now = performance.now() / 1000, off = m.s.t - now;
      // Other people are drawn a moment in the past, so there is always a next position to move towards.
      base = base ? (Math.abs(off - base) > 0.5 ? off : Math.max(base - 0.002, off)) : off; push(m.s.t); events(m.e);
    } else if (m.t === 'stats') stats = m.people;
  },
  closed(why) { clear(); mode = 'home'; app.innerHTML = `<div class="home mid"><section class="panel"><h2>Left the party</h2><p class="note">${why}</p><button class="btn" id="back" type="button">Back</button></section></div>`; $('#back').onclick = () => home('party'); }
});
function push(t) { snaps.push({ t, p: new Map(sim.players.map((p) => [p.id, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, dead: !!p.dead, gun: p.gun, low: p.low, shield: mode === 'bots' ? sim.t < p.safe : p.shield }])) }); if (snaps.length > 14) snaps.shift(); }
function lobby(L) {
  const boss = P.boss, o = L.opts, teams = o.mode === 'teams', seat = (p, col) => { const l = G.unpackLook(p.look); return `<div class="seat ${p.id === P.me ? 'me' : ''}"><img src="${view.personPic(col, l.hat, l.kit[0])}" alt=""><b>${esc(p.name)}</b><em>${p.id === L.host ? 'Host' : ''}${p.id === P.me ? ' You' : ''}</em>${kickButton(P, p)}</div>`; }, free = '<div class="seat free"><b>Bot</b></div>';
  const camp = (t) => { const l = L.players.filter((p) => p.team === t), n = Math.max(o.size / 2, l.length); return `<section class="camp" style="--t:${TEAM[t]}"><h3>${TEAMS[t]}<span>${l.length} of ${n}</span></h3><div class="seats">${l.map((p) => seat(p, TEAM[t])).join('')}${free.repeat(n - l.length)}</div></section>`; };
  const n = Math.max(o.size, L.players.length), all = `<section class="camp" style="--t:#6d5cff"><h3>Players<span>${L.players.length} of ${n}</span></h3><div class="seats">${L.players.map((p, i) => seat(p, COLS[i % 8])).join('')}${free.repeat(n - L.players.length)}</div></section>`;
  app.innerHTML = `<div class="room"><header><div><h1>Paint party</h1><p>${boss ? 'Share the code, pick the rules, then start.' : 'The host picks the rules and starts the match.'}</p></div>${codeTiles(P.code)}</header>
    <div class="camps ${teams ? '' : 'one'}">${teams ? `${camp(0)}<div class="versus">vs</div>${camp(1)}` : all}</div>
    ${modeCards(o.mode, !boss)}<div class="optbar"><div class="field wide2"><span>Map</span>${seg('map', MAP_L, o.map)}</div><div class="field"><span>Players, with bots</span>${seg('size', [2, 4, 6, 8].map((x) => [x, x]), o.size)}</div><div class="field"><span>Minutes</span>${seg('mins', [3, 5, 8].map((x) => [x, x]), o.mins)}</div><div class="field"><span>Bots</span>${seg('level', LV.map((x, i) => [i, x]), o.level)}</div></div>
    <footer><button class="btn quiet" id="leave" type="button">Leave</button><button class="btn quiet" id="kitb" type="button">Loadout and shop</button>${teams ? '<button class="btn quiet" id="swap" type="button">Switch side</button>' : ''}${boss ? '<button class="btn start" id="go" type="button">Start</button>' : '<p class="note">Waiting for the host</p>'}</footer></div>`;
  $$('[data-seg]').forEach((b) => { b.disabled = !boss; b.onclick = () => { const k = b.dataset.seg; P.send({ t: 'opts', opts: { ...o, [k]: k === 'mode' || k === 'map' ? b.dataset.v : Number(b.dataset.v) } }); }; });
  $$('[data-mode]').forEach((b) => { b.onclick = () => P.send({ t: 'opts', opts: { ...o, mode: b.dataset.mode } }); });
  if (teams) $('#swap').onclick = () => P.send({ t: 'team' }); $('#leave').onclick = () => home(); if (boss) $('#go').onclick = () => P.send({ t: 'start' }); wireCode(P.code);
  $('#kitb').onclick = () => { const s = document.createElement('div'), was = prefs.look; s.className = 'sheet over'; s.innerHTML = `<div class="lounge open solo"><header><h1>Loadout and shop</h1>${purse()}<button class="btn" id="done" type="button">Done</button></header><div id="drawer"></div></div>`; document.body.append(s); tab = 'kit'; drawer(true); $('#done').onclick = () => { s.remove(); if (prefs.look !== was) P.send({ t: 'look', v: prefs.look }); }; };
}

// ---------- every frame
const angle = (a, b, k) => { let d = (b - a) % 6.28318; if (d > 3.14159) d -= 6.28318; if (d < -3.14159) d += 6.28318; return a + d * k; };
let slow = false, strideT = 0;
function moveMe(dt) {
  if (my.dead || sim.wait > 0 || sim.over) return;
  let f = 0, s = 0; if (!menu) { f = B.is('fwd') - B.is('back'); s = B.is('right') - B.is('left'); }
  const l = Math.hypot(f, s) || 1, sn = Math.sin(my.yaw), cs = Math.cos(my.yaw), was = my.low, low = !menu && (B.is('crouch') && !prefs.tapCrouch || my.tapLow);
  // Crouching while moving slides, further from a sprint than from a walk, also when you land with crouch held. A slide starts fast and runs down.
  const fast = Math.hypot(my.vx, my.vz), sprinting = f > 0 && B.is('sprint'); my.slideAt = Math.max(0, my.slideAt - dt);
  if (low && !was) { my.slideAsk = (f || s) && fast > 3.5; my.slideFar = my.run || sprinting; } if (!low) my.slideAsk = false;
  if (my.slideAsk && my.ground && !my.slideAt && fast > 3.5) { const go = Math.max(fast, my.slideFar ? 12.6 : 10.6); my.vx *= go / fast; my.vz *= go / fast; my.slide = 0.85; my.slideAt = 1.1; my.slideAsk = false; snd.slide(); }
  my.slide = low ? Math.max(0, my.slide - dt) : 0; my.low = low; my.h = lerp(my.h, my.slide > 0 ? 0.86 : low ? G.LOW : G.EYE, 1 - Math.exp(-16 * dt));
  my.run = !low && sprinting && !trigger && !aiming && clock > my.next;
  const speed = G.SPEED * GUNS[my.gun].run * (low ? 0.52 : my.zoom > 0.5 ? 0.6 : my.run ? G.SPRINT : 1) * (f < 0 ? 0.88 : 1);
  const y = my.y, ev = G.walk(sim.map, my, (sn * f + cs * s) / l, (-cs * f + sn * s) / l, !menu && B.is('jump'), dt, speed, my.slide > 0 ? 0.9 : 14); if (ev === 1) { my.slide = 0; my.tapLow = false; } my.eye += y - my.y > -0.6 && my.ground ? y - my.y : 0;
  if (ev === 1) snd.jump(); if (ev === 3) snd.pad(); if (ev === 2) { snd.step(); my.eye = -0.12; }
  if (my.ground && (strideT += Math.hypot(my.vx, my.vz) * dt) > 2.6) { strideT = 0; snd.step(); }
}
let lastT = 0, orbit = 0, runT = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(400, now - lastT), dt = Math.min(0.1, ms / 1000); lastT = now; const cam = view.camera;
  if (!sim) {
    // Your painter stands to the right of the menu. A drawer or the party screen covers that side, so they are hidden then.
    orbit += dt; if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } const h = hero, side = [-h.d[2], h.d[0]], w = innerWidth > 900 ? 0.8 : 0;
    cam.position.set(h.cx + side[0] * 0.3 + Math.sin(orbit * 0.3) * 0.12, 1.5, h.cz + side[1] * 0.3); cam.lookAt(h.x - side[0] * w, 0.98, h.z - side[1] * w);
    view.placePerson('me', { x: h.x, y: 0, z: h.z, yaw: h.yaw + Math.sin(orbit * 0.5) * 0.12, pitch: Math.sin(orbit * 1.3) * 0.03, gun: h.gun, dead: !!$('#drawer:not([hidden])') || !!$('.room') }, dt); view.frame(dt, ms, null); return;
  }
  const paused = menu && mode === 'bots'; if (!paused) clock += dt;
  if (!paused) {
    // Turning with the arrow keys, for trackpads
    if (!menu && !my.dead) { const r = dt * (1.1 + prefs.sens * 0.16) * (my.zoom > 0.5 ? zoomSlow() : 1) * (slow ? 0.6 : 1); my.yaw += ((down('ArrowRight') ? 1 : 0) - (down('ArrowLeft') ? 1 : 0)) * r * 1.6; my.pitch = clamp(my.pitch + ((down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0)) * r, -1.5, 1.5); }
    acc += Math.min(dt, 0.1); let n = Math.max(0, Math.round(acc * 60)); acc -= n / 60; while (n-- > 0) moveMe(1 / 60);
    if (my.load && clock >= my.load) { my.load = 0; my.ammo[my.gun] = GUNS[my.gun].clip; }
  }
  if (mode === 'bots') {
    if (!paused) { simAcc += Math.min(dt, 0.1); while (simAcc >= G.TICK && sim) { simAcc -= G.TICK; const p = sim.get(me); if (!my.dead) place(); sim.step(); if (p) p.gun = sim.opts.mode === 'ladder' ? p.gun : my.gun; push(sim.t); events(sim.ev.splice(0)); if (!sim) return; } }
  } else if (now - sendAt > 62 && !my.dead) { sendAt = now; P.send({ t: 'm', x: r2(my.x), y: r2(my.y), z: r2(my.z), a: r2(my.yaw), b: r2(my.pitch), g: my.ground ? 1 : 0, c: my.low ? 1 : 0, l: my.life }); }
  // Where everyone else is drawn
  const at = mode === 'bots' ? sim.t + simAcc - G.TICK * 1.05 : now / 1000 + base - 0.13; let i = snaps.length - 1; while (i > 0 && snaps[i].t > at) i--; const A = snaps[i], B = snaps[i + 1] || A;
  if (A) { const k = B === A ? 0 : clamp((at - A.t) / (B.t - A.t || 1), 0, 1); for (const p of sim.players) { if (p.id === me) continue; const a = A.p.get(p.id), b = B.p.get(p.id); if (!a || !b) { seen.delete(p.id); continue; } const j = a.dead !== b.dead || Math.hypot(a.x - b.x, a.z - b.z) > 4 ? 1 : k, s = { x: lerp(a.x, b.x, j), y: lerp(a.y, b.y, j), z: lerp(a.z, b.z, j), yaw: angle(a.yaw, b.yaw, j), pitch: lerp(a.pitch, b.pitch, j), dead: b.dead || !!p.dead, gun: b.gun, low: b.low, shield: b.shield }; seen.set(p.id, s); if (!R.on) view.placePerson(p.id, s, paused ? 0 : dt); } for (const id of seen.keys()) if (!sim.get(id)) seen.delete(id); }
  if (!paused && !sim.over && sim.wait <= 0) R.note(clock, seen, me, { x: my.x, y: my.y, z: my.z, yaw: my.yaw, pitch: my.pitch, dead: my.dead, gun: my.gun, low: my.low });
  // Aim help: slows your view while it is over someone, and nothing more.
  slow = false; if (prefs.help && !my.dead) { const p = sim.get(me), d = G.aimDir(my.yaw, my.pitch); for (const q of sim.players) { const s = seen.get(q.id); if (!s || s.dead || q === p || (sim.teams && q.team === p?.team)) continue; if (G.hitBody([my.x, my.y + my.h, my.z], d, s.x, s.y, s.z, 0.35, s.low)) { slow = true; break; } } }
  if (!paused && !menu) shoot(); fresh = fresh && GUNS[my.gun].auto === false && clock < my.next && my.next - clock < 0.15;
  const want = aiming && !my.dead && !my.load ? 1 : 0; my.zoom = lerp(my.zoom, want, 1 - Math.exp(-dt * 14)); const fov = lerp(prefs.fov, GUNS[my.gun].zoom || prefs.fov * 0.72, my.zoom) + (runT = lerp(runT, my.run || my.slide > 0 ? 1 : 0, 1 - Math.exp(-dt * 9))) * 6 * (1 - my.zoom); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  shake *= Math.exp(-dt * 7); my.eye *= Math.exp(-dt * 12); const ex = paused ? 0 : acc, q = () => (Math.random() - 0.5) * (prefs.shake ? shake : 0) * 0.05, p = sim.get(me);
  if (my.dead && my.by && seen.get(my.by) && my.by !== me) { const s = seen.get(my.by), y = Math.atan2(s.x - my.x, -(s.z - my.z)); my.yaw = angle(my.yaw, y, 1 - Math.exp(-dt * 4)); my.pitch = lerp(my.pitch, clamp(Math.atan2(s.y - my.y - 1.2, Math.hypot(s.x - my.x, s.z - my.z)), -1, 0.6), 1 - Math.exp(-dt * 4)); }
  const film = R.step(paused ? 0 : dt, clock); if (film < 0) {
    cam.position.set(my.x + my.vx * ex, my.y + (my.dead ? 2.4 : my.h) + my.vy * ex * (my.ground ? 0 : 1) + my.eye, my.z + my.vz * ex); my.tilt = lerp(my.tilt || 0, my.slide > 0 ? 0.075 : 0, 1 - Math.exp(-dt * 10)); cam.rotation.set(my.pitch + q(), -my.yaw + q(), my.tilt);
    view.hold(my.gun, colourOf(p)); view.hands(dt, { show: !my.dead && !(GUNS[my.gun].zoom && my.zoom > 0.75), base: prefs.fov, run: my.run, speed: Math.hypot(my.vx, my.vz), ground: my.ground, zoom: my.zoom, turn: my.turn, reload: my.load ? Math.sin(clamp(1 - (my.load - clock) / GUNS[my.gun].reload, 0, 1) * Math.PI) : 0 }); my.turn = 0;
  } else my.turn = 0;
  drawHud(paused ? 0 : dt); view.frame(paused ? 0 : film < 0 ? dt : film, ms, sim.items.map((x) => (x > sim.t ? 1 : 0)));
}
const r2 = (x) => Math.round(x * 100) / 100;

await store.load(); B.check();
for (const [k, l] of [['mode', Object.keys(MODES)], ['map', ['Any', ...G.MAPS]], ['size', [6, 2, 4, 8]], ['mins', [5, 3, 8]], ['level', [1, 0, 2]], ['cross', CROSS], ['vol', [0.5, 0, 0.25, 0.9]], ['crossSize', [1, 0.75, 1.4]], ['quality', ['auto', 'low', 'high']]]) if (!l.includes(prefs[k])) prefs[k] = l[0];
for (const [k, a, b] of [['sens', 1, 16], ['zoomSens', 1, 10], ['fov', 65, 100]]) prefs[k] = clamp(Math.round(prefs[k]) || a, a, b);
if (!Array.isArray(prefs.own)) prefs.own = []; prefs.own = [...new Set([0, 1, 2, 3, ...prefs.own])]; if (!Array.isArray(prefs.hats)) prefs.hats = []; prefs.hats = [...new Set([0, ...prefs.hats])];
{ const l = G.unpackLook(prefs.look); prefs.look = G.packLook(l.kit.every((w) => prefs.own.includes(w)) ? l.kit : [0, 1, 2, 3], prefs.hats.includes(l.hat) ? l.hat : 0); }
audio.muted = prefs.mute; audio.level = prefs.vol;
const ready = () => document.body.classList.add('ready');
try { view = createView(canvas); R = createReplay(view, snd); view.S.setQuality(prefs.quality); home(); requestAnimationFrame(frame); }
catch { app.innerHTML = '<div class="home mid"><section class="panel"><h2>3D graphics are off</h2><p class="note">This needs WebGL. Turn on hardware acceleration in your browser settings, then open this again.</p></section></div>'; }
Promise.race([document.fonts.load('16px Inter'), new Promise((r) => setTimeout(r, 4000))]).then(ready, ready);
