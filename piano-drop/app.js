// Piano Drop: screens, controls and drawing. One player, everything on this device.
import { vault } from '../shared/vault.js';
import { SONGS } from './songs.js';
import { Run, LEVELS, LANES, LINE, SPRINT } from './engine.js';
import { sound, INSTRUMENTS } from './sound.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)], app = $('#app'), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefs = { song: 'twinkle', level: 0, mode: 'song', mute: false, kind: 'piano', look: 'classic', keys: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], best: {}, seen: false, tiles: 0 };
const store = vault('piano-drop', prefs), save = () => store.save();
const songOf = () => SONGS.find((s) => s.id === prefs.song) || SONGS[0];
const SETS = ['DFJK', '1234', 'ASDF', 'ASKL', '7890'].map((s) => [s.split('').join(' '), [...s].map((c) => (c >= '0' && c <= '9' ? 'Digit' : 'Key') + c)]);
const laneOf = (c) => { const l = prefs.keys.indexOf(c); return l < 0 && c.startsWith('Numpad') ? prefs.keys.indexOf('Digit' + c.slice(6)) : l; };
const keyName = (c) => ({ Space: 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'" }[c] || c.replace(/^(Key|Digit|Numpad)/, ''));
const STAR = '<path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/>', CROWN = '<path d="M2 7l5 4 5-7 5 7 5-4-2 13H4z"/>', HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12 2 8.2 2 5.2 4.3 3 7 3c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2.200 5 5.200 0 3.800-3 7.300-10 12.800z"/></svg>';
const starRow = (laps) => { const c = Math.max(0, laps - 3); return `<div class="st" role="img" aria-label="${laps > 3 ? Math.min(3, c) + ' crowns' : laps + ' of 3 stars'}">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < c ? 'c' : i < laps ? 'y' : ''}">${i < c ? CROWN : STAR}</svg>`).join('')}</div>`; };
const bestOf = (id, level = prefs.level) => prefs.best[id + level] || [0, 0], clock = (t) => t.toFixed(2) + 's';

// ---------- the look of the board
const LOOKS = {
  classic: { name: 'Classic', board: '#ffffffd9', line: '#1a153322', tile: ['#2b2650', '#100d22'], hold: '#5f7bff', hit: '#1a153330', mark: '#1a153366', key: '#1a1533' },
  night: { name: 'Night', board: '#0e0c22c4', line: '#ffffff1c', tile: ['#ffffff', '#cfd3ff'], hold: '#8b7bff', hit: '#ffffff26', mark: '#ffffff77', key: '#ffffff' },
  candy: { name: 'Candy', board: '#fff3f8e6', line: '#c43b7a26', tile: ['#ff7db0', '#e23d86'], hold: '#ffb52e', hit: '#e23d8630', mark: '#c43b7a77', key: '#8c1f54' },
  neon: { name: 'Neon', board: '#04060fe0', line: '#36f1cd2b', tile: ['#36f1cd', '#0fa3b1'], hold: '#ff3fa4', hit: '#36f1cd2b', mark: '#36f1cd88', key: '#36f1cd' }
};
// Sky colours, top then bottom. A run starts on its tune's own sky and moves to the next with every lap.
const SKIES = [['#3b6fe0', '#8fd0ff'], ['#7a4be0', '#ff9ac2'], ['#c22f4f', '#ffb27a'], ['#1f7a5c', '#a8e07a'], ['#2f8f9f', '#ffe1a0'], ['#4a55c9', '#f4b6d8'], ['#2c6e63', '#c6d98a'], ['#2b3a8c', '#9ab8ff'], ['#16264f', '#6fa3d8'], ['#5b2a86', '#f08a8a'], ['#241c4a', '#c0563f'], ['#d1495b', '#ffd166'], ['#a63d1e', '#ffc36b'], ['#275dad', '#ffcf70']].map((p) => p.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
const cv = $('#view'), g = cv.getContext('2d', { alpha: false });
let W = 0, H = 0, bw = 0, bx = 0, lw = 0, rh = 0, sky = null, run = null, state = 'home', count = 0, demoLoud = 0, demoHold = 0, last = 0;
const bubbles = Array.from({ length: 16 }, (_, i) => ({ x: (i * 0.377) % 1, y: (i * 0.613) % 1, r: 20 + (i * 37) % 90, v: 0.006 + (i % 5) * 0.003 }));
let sparks = [], flash = [0, 0, 0, 0], press = [0, 0, 0, 0], words = [], shake = 0;
function size() {
  W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  bw = Math.round(clamp(H * 0.68, Math.min(300, W), Math.min(560, W))); bx = Math.round((W - bw) / 2); lw = bw / LANES; rh = H / 4.55; document.documentElement.style.setProperty('--bw', bw + 'px');
}
addEventListener('resize', size); size();
const mixC = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), css = (c) => `rgb(${c.map(Math.round).join(',')})`;
const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); };
const FONT = (px, w = 800) => `${w} ${px}px Inter, sans-serif`;

function draw(dt, now) {
  const want = SKIES[(songOf().tint + (state === 'home' ? 0 : run?.lap || 0)) % SKIES.length]; sky = sky ? sky.map((c, i) => mixC(c, want[i], 1 - Math.exp(-dt * 1.6))) : want.map((c) => [...c]);
  let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, css(sky[0])); q.addColorStop(1, css(sky[1])); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#0d0a2e3d'; g.fillRect(0, 0, W, H);
  // Slow round lights drifting up the sky
  g.fillStyle = '#ffffff14'; for (const b of bubbles) { if (!CALM) b.y -= b.v * dt * (state === 'play' ? 2.4 : 1); if (b.y < -0.2) b.y = 1.2; g.beginPath(); g.arc(b.x * W, b.y * H, b.r, 0, 7); g.fill(); }
  const L = LOOKS[prefs.look] || LOOKS.classic; g.save(); if (shake > 0) { shake -= dt; if (!CALM) g.translate(Math.sin(now / 17) * shake * 26, 0); }
  g.fillStyle = L.board; g.fillRect(bx, 0, bw, H);
  for (let i = 0; i < LANES; i++) {
    if (press[i] > 0) { press[i] -= dt * 5; const k = g.createLinearGradient(0, H, 0, H - rh * 2.4); k.addColorStop(0, L.hit); k.addColorStop(1, L.hit.slice(0, 7) + '00'); g.globalAlpha = clamp(press[i], 0, 1); g.fillStyle = k; g.fillRect(bx + i * lw, H - rh * 2.4, lw, rh * 2.4); g.globalAlpha = 1; }
    if (flash[i] > 0) { flash[i] -= dt * 2.6; g.fillStyle = `rgba(255,60,80,${clamp(flash[i], 0, 1) * 0.6})`; g.fillRect(bx + i * lw, 0, lw, H); }
  }
  g.fillStyle = L.line; for (let i = 0; i <= LANES; i++) g.fillRect(bx + i * lw - 1, 0, 2, H);
  if (run) {
    const y0 = (r) => H - (r - run.pos) * rh;
    if (run.mode !== 'sprint') { g.fillStyle = L.mark; const y = Math.round(H - LINE * rh); g.fillRect(bx, y - 1.5, bw, 3); for (const x of [bx, bx + bw]) { g.beginPath(); g.moveTo(x + (x === bx ? 0 : 0), y - 9); g.lineTo(x + (x === bx ? 12 : -12), y); g.lineTo(x, y + 9); g.fill(); } }
    for (let i = Math.max(0, run.next - 12); i < run.tiles.length; i++) {
      const t = run.tiles[i], bot = y0(t.row), top = bot - t.len * rh; if (bot < -4) break; if (top > H + rh) continue;
      const x = bx + t.lane * lw + 4, w = lw - 8, h = bot - top - 6, y = top + 3;
      if (t.state === 1 && !t.hold) { const a = clamp((run.t - t.at) / 0.22, 0, 1); if (a >= 1) { g.fillStyle = L.hit; box(x, y, w, h, 12); g.fill(); continue; } g.fillStyle = L.hit; box(x, y, w, h, 12); g.fill(); g.globalAlpha = 1 - a; g.fillStyle = L.tile[0]; const s = a * 14; box(x - s / 2 + 4, y - s / 2 + 4, w + s - 8, h + s - 8, 14); g.fill(); g.globalAlpha = 1; continue; }
      q = g.createLinearGradient(0, y, 0, y + h); if (t.state === 2) { q.addColorStop(0, '#ff5a6e'); q.addColorStop(1, '#d92043'); } else { q.addColorStop(0, L.tile[0]); q.addColorStop(1, L.tile[1]); }
      g.globalAlpha = t.done ? 0.35 : 1; g.fillStyle = q; box(x, y, w, h, 12); g.fill();
      if (t.hold) {
        const cx = x + w / 2, done = t.state ? clamp(t.held ? run.heldFor(t) : t.keep || 0, 0, t.len) * rh : 0; if (t.held) t.keep = run.heldFor(t);
        if (done > 0) { g.save(); box(x, y, w, h, 12); g.clip(); g.fillStyle = L.hold; g.fillRect(x, bot - 3 - done, w, done + 3); g.restore(); }
        g.fillStyle = L.hold; g.globalAlpha *= 0.95; g.fillRect(cx - 2, top + rh * 0.42, 4, Math.max(0, bot - top - rh * 0.85)); g.beginPath(); g.arc(cx, bot - rh * 0.42, 9, 0, 7); g.fill(); g.beginPath(); g.arc(cx, top + rh * 0.36, 5, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      if (!run.started && i === 0 && state === 'play') { g.fillStyle = prefs.look === 'night' || prefs.look === 'neon' ? '#14102c' : '#fff'; g.font = FONT(Math.min(26, lw * 0.25), 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(('Start'), x + w / 2, y + h / 2); }
    }
    // Which key plays which lane, shown until the player has the hang of it
    if (state === 'play' && run.hits < 14) { g.globalAlpha = clamp((14 - run.hits) / 4, 0, 1); for (let i = 0; i < LANES; i++) { const n = keyName(prefs.keys[i]), s = Math.min(46, lw * 0.5), x = bx + (i + 0.5) * lw; g.fillStyle = L.key; box(x - s / 2, H - s - 12, s, s, 11); g.fill(); g.fillStyle = ['night', 'neon'].includes(prefs.look) ? '#14102c' : '#fff'; g.font = FONT(n.length > 2 ? 13 : 21, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((n), x, H - s / 2 - 11); } g.globalAlpha = 1; }
    // Progress across the top of the board, with a star at the end of each lap
    if (state === 'play' && run.mode === 'song') {
      const f = clamp((Math.min(run.lap, 3) + (run.lap < 3 ? run.through : 0)) / 3, 0, 1), y = 16, x = bx + 18, w = bw - 36; g.fillStyle = '#0000004d'; box(x, y - 5, w, 10, 5); g.fill(); g.fillStyle = '#ffc93a'; if (f > 0.01) { box(x, y - 5, w * f, 10, 5); g.fill(); }
      for (let i = 1; i <= 3; i++) star(x + w * i / 3 - (i === 3 ? 6 : 0), y, 13, run.lap >= i + 3 ? '#ff8a5c' : run.lap >= i ? '#ffc93a' : '#ffffff', run.lap >= i ? '#8a5a00' : '#00000066');
    } else if (state === 'play' && run.mode === 'sprint') { g.fillStyle = '#0000004d'; box(bx + 18, 11, bw - 36, 10, 5); g.fill(); g.fillStyle = '#ffc93a'; if (run.next) { box(bx + 18, 11, (bw - 36) * run.next / SPRINT, 10, 5); g.fill(); } }
  }
  for (const s of sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; g.globalAlpha = clamp(1 - s.t / s.life, 0, 1); g.fillStyle = s.c; g.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r); } sparks = sparks.filter((s) => s.t < s.life);
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (const w of words) { w.t += dt; g.globalAlpha = clamp(2 - w.t / 0.3, 0, 1); g.font = FONT(w.s, 900); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#ffffffd0'; g.fillStyle = w.c; const y = w.y - (1 - Math.exp(-w.t * 7)) * 34; g.strokeText(w.text, w.x, y); g.fillText(w.text, w.x, y); } words = words.filter((w) => w.t < 0.6); g.globalAlpha = 1; g.restore();
}
function star(x, y, r, fill, line) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(); }
const burst = (x, y, n, cols) => { if (!CALM) for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - 0.5) * 460, vy: -Math.random() * 420, r: 4 + Math.random() * 6, t: 0, life: 0.35 + Math.random() * 0.3, c: cols[i % cols.length] }); };

// ---------- playing
function hit(lane) { if (state !== 'play' || count > 0 || !run) return; press[lane] = 1; run.tap(lane); happened(); }
function happened(quiet) {
  for (const [what, a, b] of run.ev.splice(0)) {
    if (what === 'hit') {
      const rate = run.mode === 'sprint' ? 5 : run.speed; if (!quiet) sound.tile(a, rate); else if (demoLoud > 0) sound.tile(a, rate, 0.7);
      if (quiet) { press[a.lane] = 1; continue; }
      const x = bx + (a.lane + 0.5) * lw, y = clamp(H - (a.row - run.pos + 0.5) * rh, 60, H - 40); if (b) { burst(x, y, 7, ['#ffc93a', '#fff', '#ff8a5c']); if (run.perfect % 4 === 1 || run.hits < 12) words.push({ text: ('Perfect'), x, y: y - rh * 0.3, t: 0, s: 21, c: '#d97a00' }); }
      if (run.combo % 50 === 0) words.push({ text: (run.combo + ' in a row'), x: W / 2, y: H * 0.4, t: -0.5, s: 38, c: '#5b3bd6' });
      points();
    } else if (quiet) continue;
    else if (what === 'held') { burst(bx + (a.lane + 0.5) * lw, H - rh * LINE, 10, ['#5f7bff', '#fff']); points(); } else if (what === 'let') points();
    else if (what === 'wrong') { flash[a] = 1; shake = 0.22; sound.thud(); points(); } else if (what === 'missed') { flash[a.lane] = 1; shake = 0.22; sound.thud(); points(); }
    else if (what === 'life') $$('.hearts svg').forEach((h, i) => h.classList.toggle('gone', i >= a));
    else if (what === 'lap') { if (run.mode !== 'song') continue; for (let i = 0; i < 4; i++) burst(bx + bw * (i + 0.5) / 4, H * 0.35, 12, ['#ffc93a', '#fff', '#ff8a5c']); words.push({ text: (a <= 3 ? ['', 'First star', 'Second star', 'Third star'][a] : a <= 6 ? 'Crown ' + (a - 3) : 'Lap ' + (a + 1)), x: W / 2, y: H * 0.36, t: -0.9, s: 44, c: '#d97a00' }); }
    else if (what === 'over') { state = 'ending'; setTimeout(results, a === 'done' ? 350 : 800); }
  }
}
let shown = -1;
function points() {
  const el = $('#pts'); if (!el) return; const v = run.mode === 'sprint' ? run.next : run.score; if (v !== shown) { shown = v; el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  const s = $('#streak'); s.classList.toggle('on', run.combo >= 10); if (run.combo >= 10) s.innerHTML = `<b>${run.combo}</b>in a row`;
}
function start() {
  sound.unlock(); sound.hush(); demoLoud = 0; const S = songOf(); run = new Run(S, { level: prefs.level, mode: prefs.mode }); state = 'play'; count = 0; words = []; sparks = []; shown = -1; $$('.sheet').forEach((x) => x.remove());
  app.innerHTML = `<div class="hud"><div class="side l"><div class="now"><b>${S.name}</b><span>${prefs.mode === 'sprint' ? 'Fifty tile sprint' : prefs.mode === 'practice' ? 'Practice, ' + LEVELS[prefs.level].name.toLowerCase() : LEVELS[prefs.level].name}</span></div>${prefs.mode === 'song' ? `<div class="hearts" role="img" aria-label="Lives">${HEART.repeat(LEVELS[prefs.level].lives)}</div>` : ''}</div>
    <div class="side r"><div><span class="lab">${prefs.mode === 'sprint' ? 'Tiles of ' + SPRINT : 'Score'}</span><div class="pts" id="pts">0</div></div>${prefs.mode === 'sprint' ? '<div class="now"><span>Time</span><b id="time">0.00s</b></div>' : ''}<div class="streak" id="streak"></div></div>
    <button class="menu" id="menu" type="button" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg></button></div>`;
  $('#menu').onclick = pause; document.activeElement?.blur?.();
  if (!prefs.seen) { prefs.seen = true; save(); how(); }
}
function sheet(html, cls = '') { $$('.sheet').forEach((x) => x.remove()); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="panel ${cls}">${html}</div>`; app.append(s); return s; }
function how() {
  state = 'paused'; const k = prefs.keys.map(keyName).join(', ');
  const s = sheet(`<h2>How to play</h2><div class="how"><p>Tiles drop from the top. Tap each one before it falls off the bottom, lowest first.</p><p>Use <b>${k}</b>, one key for each lane, or tap the lanes on a touch screen or with the mouse.</p><p>Tap as a tile meets the line for double points. Keep holding on long tiles.</p></div><button class="btn" id="ok" type="button">Got it</button>`, 'stop');
  $('#ok', s).onclick = () => { s.remove(); state = 'play'; }; $('#ok', s).focus({ focusVisible: false });
}
function pause() {
  if (state !== 'play') return; state = 'paused'; sound.hush(); for (let i = 0; i < LANES; i++) run.lift(i); happened();
  const s = sheet(`<h2>Paused</h2><button class="btn" id="ok" type="button">Carry on</button><div class="row" style="margin-top:10px"><button class="btn quiet" id="redo" type="button">Start again</button><button class="btn quiet" id="out" type="button">Leave</button></div>`, 'stop');
  $('#ok', s).onclick = resume; $('#redo', s).onclick = start; $('#out', s).onclick = home; $('#ok', s).focus({ focusVisible: false });
}
function resume() { $$('.sheet').forEach((x) => x.remove()); state = 'play'; if (run.started && run.mode !== 'sprint') { count = 1.5; const c = document.createElement('div'); c.className = 'count'; c.id = 'count'; c.textContent = '3'; app.append(c); } document.activeElement?.blur?.(); }
function results() {
  if (state !== 'ending') return; state = 'done'; const S = songOf(), sprint = run.mode === 'sprint', key = sprint ? S.id + 's' : S.id + prefs.level, was = prefs.best[key]; prefs.tiles += run.hits; let fresh = false;
  if (sprint) { const t = Math.round(run.time() * 100) / 100; if (!was || t < was[0]) { prefs.best[key] = [t, 0]; fresh = true; } } else { fresh = run.score > (was?.[0] || 0); prefs.best[key] = [Math.max(run.score, was?.[0] || 0), Math.max(run.lap, was?.[1] || 0)]; } save();
  const b = prefs.best[key], near = run.lap < 3 ? `${Math.round(run.through * 100)}% of the way to star ${run.lap + 1}` : '';
  const s = sheet(`<h2>${S.name}</h2>${sprint ? '' : starRow(Math.min(6, run.lap))}<div class="tot">${sprint ? clock(run.time()) : run.score}</div><p class="${fresh ? 'new' : ''}">${fresh ? 'New best!' : `Your best is ${sprint ? clock(b[0]) : b[0]}`}${!sprint && near ? `${fresh ? '' : '.'} ${near}` : ''}</p>
    <div class="facts">${sprint ? `<div><b>${(SPRINT / run.time()).toFixed(1)}</b>tiles a second</div><div><b>${run.slips}</b>wrong taps</div>` : `<div><b>${run.hits}</b>tiles</div><div><b>${run.hits ? Math.round(run.perfect / run.hits * 100) : 0}%</b>perfect</div>`}<div><b>${run.best}</b>best streak</div></div>
    <div class="row"><button class="btn quiet" id="out" type="button">Tunes</button><button class="btn" id="again" type="button">Play again</button></div>`, 'done');
  $('#out', s).onclick = home; $('#again', s).onclick = start; $('#again', s).focus({ focusVisible: false });
}

// ---------- menu
const seg = (id, list, now) => `<div class="seg" role="group">${list.map(([v, l]) => `<button type="button" data-seg="${id}" data-v="${v}" class="${String(v) === String(now) ? 'on' : ''}" aria-pressed="${String(v) === String(now)}">${l}</button>`).join('')}</div>`;
const MODES = [['song', 'Song', 'Earn stars, then it keeps getting faster'], ['sprint', 'Sprint', 'Fifty tiles as fast as you can'], ['practice', 'Practice', 'Steady speed, nothing ends it']];
function demo() { run = new Run(songOf(), { level: prefs.level, mode: 'practice', seed: 5 }); demoHold = 0.5; }
function home() {
  sound.hush(); state = 'home'; count = 0; demoLoud = 0; words = []; $$('.sheet').forEach((x) => x.remove()); demo();
  app.innerHTML = `<div class="home"><section class="side l"><h1>Piano Drop</h1><div class="tunes" id="tunes"></div></section><section class="side r" id="pick"></section></div>`; list(); pick();
  $('#tunes .on')?.scrollIntoView({ block: 'nearest' });
}
function list() {
  $('#tunes').innerHTML = SONGS.map((s) => `<button type="button" data-id="${s.id}" class="${s.id === prefs.song ? 'on' : ''}" aria-pressed="${s.id === prefs.song}"><span><b>${s.name}</b><small>${s.by}</small></span>${starRow(Math.min(6, bestOf(s.id)[1]))}</button>`).join('');
  $$('#tunes button').forEach((b) => b.onclick = () => { sound.unlock(); prefs.song = b.dataset.id; save(); $$('#tunes button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); sound.hush(); demo(); demoHold = 0; demoLoud = 9; pick(); });
}
function pick() {
  const S = songOf(), b = bestOf(S.id), sp = prefs.best[S.id + 's'], L = LEVELS[prefs.level];
  $('#pick').innerHTML = `<div class="pick"><h2>${S.name}</h2><p>${S.by}</p><div class="bests"><div><b>${b[0]}</b>best on ${L.name.toLowerCase()}</div><div><b>${sp ? clock(sp[0]) : 'None'}</b>best sprint</div></div></div>
    <div><div class="modes">${MODES.map(([id, n, t]) => `<button type="button" data-mode="${id}" class="${prefs.mode === id ? 'on' : ''}" aria-pressed="${prefs.mode === id}">${n}<small>${t}</small></button>`).join('')}</div></div>
    <div class="field"><span>Difficulty${prefs.mode === 'song' ? `: ${L.lives} ${L.lives === 1 ? 'life' : 'lives'}${L.kind ? ', wrong taps are free' : ''}${L.pairs ? ', double tiles' : ''}` : ''}</span>${seg('level', LEVELS.map((l, i) => [i, l.name]), prefs.level)}</div>
    <button class="btn play" id="go" type="button">Play</button><div class="row"><button class="btn quiet" id="set" type="button">Settings and keys</button><button class="btn quiet" id="how" type="button">How to play</button></div><p class="made">Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></p>`;
  $('#go').onclick = start; $('#set').onclick = settings; $('#how').onclick = () => { how(); const s = $('.sheet'); $('#ok', s).onclick = () => { s.remove(); state = 'home'; }; state = 'home'; };
  $$('[data-mode]').forEach((x) => x.onclick = () => { prefs.mode = x.dataset.mode; save(); pick(); });
  $$('#pick [data-seg]').forEach((x) => x.onclick = () => { prefs.level = Number(x.dataset.v); save(); demo(); pick(); list(); });
}
let waitKey = null;
function settings() {
  const s = sheet(`<h2>Settings</h2><div class="grid2"><div class="field"><span>Instrument</span>${seg('kind', INSTRUMENTS, prefs.kind)}</div><div class="field"><span>Sound</span>${seg('mute', [[false, 'On'], [true, 'Off']], prefs.mute)}</div></div><div class="field"><span>Tiles</span>${seg('look', Object.entries(LOOKS).map(([k, v]) => [k, v.name]), prefs.look)}</div>
    <div class="field"><span>Keys, left lane to right. Pick a set, or press a box and then the key you want.</span><div class="seg sets">${SETS.map(([n], i) => `<button type="button" data-set="${i}">${n}</button>`).join('')}</div><div class="lanes">${prefs.keys.map((k, i) => `<button type="button" data-lane="${i}">${keyName(k)}</button>`).join('')}</div></div><button class="btn" id="ok" type="button" style="margin-top:18px">Done</button>`, 'set');
  $('#ok', s).onclick = () => { waitKey = null; s.remove(); };
  $$('[data-seg]', s).forEach((b) => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; prefs[k] = k === 'mute' ? v === 'true' : v; save(); $$('button', b.parentElement).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); sound.unlock(); if (k === 'mute') sound.set(!prefs.mute); if (k === 'kind') { sound.kind = v; [60, 64, 67, 72].forEach((n, i) => sound.play(n, 0.7, i * 0.13, 0.5)); sound.warm(); } });
  const marks = () => { $$('[data-set]', s).forEach((b, i) => { const on = SETS[i][1].join() === prefs.keys.join(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $$('[data-lane]', s).forEach((x, i) => { x.classList.remove('wait'); x.textContent = keyName(prefs.keys[i]); }); }; marks();
  $$('[data-set]', s).forEach((b, i) => b.onclick = () => { waitKey = null; prefs.keys = [...SETS[i][1]]; save(); marks(); b.blur(); });
  $$('[data-lane]', s).forEach((b) => b.onclick = () => { $$('.wait', s).forEach((x) => { x.classList.remove('wait'); x.textContent = keyName(prefs.keys[x.dataset.lane]); }); b.classList.add('wait'); b.textContent = 'Press a key'; b.blur(); waitKey = (code) => { waitKey = null; if (code !== 'Escape') { const i = Number(b.dataset.lane), o = prefs.keys.indexOf(code); if (o >= 0) prefs.keys[o] = prefs.keys[i]; prefs.keys[i] = code; save(); } marks(); }; });
}

// ---------- controls
addEventListener('keydown', (e) => {
  if (waitKey) { e.preventDefault(); if (/^(Alt|Meta|Control|F\d|Tab|Context|Shift|Caps)/.test(e.code) || !e.code) return; return waitKey(e.code); }
  if (e.ctrlKey || e.metaKey || e.altKey) return; sound.unlock();
  if (e.code === 'Escape') { if (state === 'play') { e.preventDefault(); pause(); } else if (state === 'paused') $('#ok')?.click(); else if (state === 'home') $('.sheet #ok')?.click(); return; }
  const l = laneOf(e.code); if (state === 'play' && l >= 0) { e.preventDefault(); if (!e.repeat) hit(l); return; }
  if (e.code === 'Space' && !e.repeat && !/BUTTON/.test(document.activeElement?.tagName || '')) { if (state === 'home' && !$('.sheet')) { e.preventDefault(); start(); } else if (state === 'done') { e.preventDefault(); start(); } }
});
addEventListener('keyup', (e) => { const l = laneOf(e.code); if (l >= 0 && run && state === 'play') { run.lift(l); happened(); } });
const fingers = new Map(), laneAt = (x) => Math.floor((x - bx) / lw);
cv.addEventListener('pointerdown', (e) => { sound.unlock(); const l = laneAt(e.clientX); if (l < 0 || l >= LANES) return; e.preventDefault(); fingers.set(e.pointerId, l); hit(l); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { const l = fingers.get(e.pointerId); if (l === undefined) return; fingers.delete(e.pointerId); if (run && state === 'play') { run.lift(l); happened(); } });
addEventListener('pointerdown', () => sound.unlock()); addEventListener('contextmenu', (e) => { if (e.target === cv) e.preventDefault(); });
addEventListener('blur', () => { if (run?.started && state === 'play') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && run?.started) pause(); });

function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'home') {
    // The menu's board plays itself, a touch slower than the real thing.
    if (demoLoud > 0) { demoLoud -= dt; } if (demoHold > 0) demoHold -= dt;
    else { const first = run.tiles[run.next]; if (!run.started) run.tap(first.lane); else for (let i = run.next; i < run.next + 3; i++) { const t = run.tiles[i]; if (t && !t.state && t.row - run.pos <= LINE) run.tap(t.lane); } run.step(dt); happened(true); }
  } else if (state === 'play') {
    if (count > 0) { count -= dt; const c = $('#count'); if (c) { const n = String(Math.ceil(count / 0.5)); if (count <= 0) c.remove(); else if (c.dataset.n !== n) { c.dataset.n = n; c.textContent = n; } } }
    else { for (let left = dt; left > 0.0001 && !run.over; left -= 1 / 60) run.step(Math.min(left, 1 / 60)); happened(); if (run.mode === 'sprint') { const t = $('#time'); if (t) t.textContent = clock(run.time()); } }
  }
  draw(dt, now);
}
await store.load();
if (!Array.isArray(prefs.keys) || prefs.keys.length !== 4 || prefs.keys.some((k) => typeof k !== 'string')) prefs.keys = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
if (!LEVELS[prefs.level]) prefs.level = 0; if (!LOOKS[prefs.look]) prefs.look = 'classic'; if (!INSTRUMENTS.some((k) => k[0] === prefs.kind)) prefs.kind = 'piano'; if (!MODES.some((m) => m[0] === prefs.mode)) prefs.mode = 'song';
sound.muted = prefs.mute; sound.kind = prefs.kind; home(); requestAnimationFrame(frame); setTimeout(() => sound.warm(), 300);
const ready = () => document.body.classList.add('ready');
Promise.race([document.fonts.load('16px Inter'), new Promise((r) => setTimeout(r, 4000))]).then(ready, ready);
