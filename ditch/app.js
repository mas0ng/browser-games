// Ditch: screens, table and animations. Bot matches run here with the shared rules; parties run in the room server
// (party-server/ditch.js), which sends the same kind of updates, so the table code below doesn't care which it is.
import * as E from './engine.js';
import { face, cls, cardName, BACK, shape, avatar } from './art.js';
import { burst, ring, rain, play, sound, calm } from './fx.js';
import { vault } from '../shared/vault.js';
import { partyUrl, partyTab, kickHtml, onKick } from '../shared/party.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Everything kept on this device is encrypted.
const kept = { prefs: {}, stats: {}, seen: 0 }, box0 = vault('ditch', kept); await box0.load();
const store = { get: (k, d) => kept[k] ?? d, set(k, v) { kept[k] = v; box0.save(); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const COLORS = ['#ff9417', '#17b8e8', '#a45cff', '#54cf4a'], PARTY = [...COLORS, '#fff', '#ff2e63'];
const EMOTES = ['😂', '😱', '😎', '🔥', '👏', '😭'];
const RULES = [['combos', 'Combos', 'Play several cards of the same number at once'], ['stack', 'Pile-ons', 'Answer a Pile 2 or Storm 3 with your own'], ['heat', 'Heat', 'Long runs make the next pick-up cost 3']];
const prefs = { name: '', level: 'normal', foes: 3, goal: 1, combos: true, stack: true, heat: true, sound: true, ...store.get('prefs', {}) };
const stats = { played: 0, won: 0, streak: 0, best: 0, ...store.get('stats', {}) };
sound.on = prefs.sound;
const savePrefs = () => store.set('prefs', prefs);
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------- state ---------- */
let mode = null, V = null, run = 0;         // V: the latest view shown; run: goes up whenever a match is left
let queue = [], working = false;
let picks = [];                             // ids chosen for a combo, in order
let match = null, botTimer = 0;             // bot matches
let ws = null, leaving = false, me = 0, host = 0, code = '', lobbyState = null, deadline = 0, clockTimer = 0;   // parties
const optsNow = () => ({ combos: prefs.combos, stack: prefs.stack, heat: prefs.heat, goal: prefs.goal });

function stopAll() {
  run++; queue = []; working = false; picks = []; V = null; match = null; lobbyState = null;
  clearTimeout(botTimer); clearInterval(clockTimer);
  $$('.modal,.fly,.shout').forEach((e) => e.remove());
  if (ws) { leaving = true; try { ws.close(1000, 'leave'); } catch {} ws = null; }
}

/* ---------- home ---------- */
const seg = (name, list, now) => `<div class="seg" role="group">${list.map(([v, l]) => `<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${l}</button>`).join('')}</div>`;
const ruleCards = (o, off) => `<div class="rulecards">${RULES.map(([k, l, h]) => `<button type="button" data-rule="${k}" aria-pressed="${!!o[k]}" ${off ? 'disabled' : ''}><i></i><b>${l}</b><small>${h}</small></button>`).join('')}</div>`;
const cardEl = (c, extra = '', style = '') => `<span class="card ${cls(c)} ${extra}" style="${style}">${face(c)}</span>`;
let tab = '';
const LV = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], ROUNDS = [[1, '1'], [2, '2'], [3, '3']];
const summary = () => `${prefs.foes} ${prefs.level} ${prefs.foes === 1 ? 'bot' : 'bots'}, first to ${prefs.goal}`;
const heroCards = () => [{ s: 3, k: 4 }, { s: 0, k: 7 }, { s: 1, k: 'swap' }, { s: -1, k: 'boom' }, { s: 2, k: 'two' }, { s: 1, k: 2 }, { s: 3, k: 9 }].map((c, i) => cardEl(c, '', `--r:${(i - 3) * 13}deg;--d:${i * 55}ms`)).join('');
function home(open = '') {
  stopAll(); mode = null; tab = typeof open === 'string' ? open : '';
  const nav = (id, label) => `<button type="button" data-tab="${id}">${label}</button>`;
  app.innerHTML = `<div class="lounge"><div class="bigfan" aria-hidden="true">${heroCards()}</div><header><h1>Ditch</h1></header>
    <nav class="stack"><button class="main" id="go" type="button">Deal me in<small id="sum">${summary()}</small></button>${nav('match', 'Match setup')}${partyTab(nav('party', 'Party'))}${nav('how', 'How to play')}<button id="snd" type="button">Sound ${prefs.sound ? 'on' : 'off'}</button></nav>
    <div id="drawer" hidden></div>
    <footer>${stats.played ? `Won ${stats.won} of ${stats.played}. Best streak ${stats.best}.` : 'Match it, pile it on, and get rid of every card first.'} Made by <a href="https://mas0ng.com" target="_blank" rel="noopener noreferrer" style="color:inherit">mas0ng.com</a></footer></div>`;
  $('#go').onclick = startBots;
  $('#snd').onclick = (e) => { prefs.sound = sound.on = !prefs.sound; savePrefs(); e.currentTarget.textContent = `Sound ${prefs.sound ? 'on' : 'off'}`; };
  $$('[data-tab]').forEach((b) => { b.onclick = () => { tab = tab === b.dataset.tab ? '' : b.dataset.tab; drawer(true); }; });
  drawer(true);
}
function drawer(fresh) {
  const d = $('#drawer'); d.hidden = !tab; $('.lounge').classList.toggle('open', !!tab); $$('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab)); if (!tab) return;
  d.className = 'panel drawer'; if (fresh) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; }
  if (tab === 'match') {
    d.innerHTML = `<h2>Match setup</h2><div class="picks foes">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-seg="foes" data-v="${n}" class="${prefs.foes === n ? 'on' : ''}">${n}<small>${n === 1 ? 'One on one' : n === 5 ? 'Full table' : 'bots'}</small></button>`).join('')}</div>
      <div class="duo"><div class="field"><span>Difficulty</span>${seg('level', LV, prefs.level)}</div><div class="field"><span>Rounds to win</span>${seg('goal', ROUNDS, prefs.goal)}</div></div><div class="field"><span>Extra rules</span>${ruleCards(prefs)}</div>`;
    $$('[data-seg]', d).forEach((b) => { b.onclick = () => { const v = b.dataset.v; prefs[b.dataset.seg] = b.dataset.seg === 'level' ? v : Number(v); savePrefs(); $('#sum').textContent = summary(); drawer(); }; });
    $$('[data-rule]', d).forEach((b) => { b.onclick = () => { prefs[b.dataset.rule] = !prefs[b.dataset.rule]; savePrefs(); drawer(); }; });
  } else if (tab === 'how') d.innerHTML = `<h2>How to play</h2>${HOW}`;
  else {
    d.innerHTML = `<h2>Play with friends</h2><form class="pgrid" id="join"><div class="pcol"><label class="field"><span>Your name</span><input id="nick" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(prefs.name)}"></label><button class="btn blue" id="create" type="button">Create a party</button></div>
      <div class="or">or</div><div class="pcol"><label class="field"><span>Party code</span><input id="code" maxlength="6" placeholder="CODE" autocomplete="off" spellcheck="false"></label><button class="btn alt" type="submit">Join</button></div></form>
      <p class="note">Up to ${E.MAX_SEATS} people. Create a party to get a code, then share it.</p>`;
    $('#nick').onchange = (e) => { prefs.name = e.target.value.trim(); savePrefs(); };
    const nick = () => {
      const n = $('#nick').value.replace(/\s+/g, ' ').trim();
      if (!/^[A-Za-z0-9_ ]{2,16}$/.test(n)) { toast('Pick a name first: 2 to 16 letters or numbers.'); $('#nick').focus(); return ''; }
      prefs.name = n; savePrefs(); return n;
    };
    $('#create').onclick = () => { const n = nick(); if (n) connect('NEW', n); };
    $('#join').onsubmit = (e) => {
      e.preventDefault();
      const c = $('#code').value.trim().toUpperCase();
      if (!/^[A-Z]{6}$/.test(c)) return toast('Party codes are 6 letters.');
      const n = nick(); if (n) connect(c, n);
    };
  }
}
function sheet(html, small = false, close = true) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet${small ? ' small' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(m);
  if (close) m.onclick = (e) => { if (e.target === m) m.remove(); };
  return m;
}
const HOW = `<div class="howto"><ul class="list"><li>On your turn, play a card that matches the suit or the number on the pile. If you can’t, pick one up.</li><li>Got several of the same number? Play them together. Three or more makes everyone else pick up.</li><li>Down to your last card? Press Last card before someone catches you, or you pick up 2.</li><li>Every card played without a pick-up builds Heat. When it is full, the next person who picks up takes 3.</li><li>First to ditch every card wins the round. After ${E.LAPS} laps, the smallest hand wins.</li></ul>
    <div class="how">${[[0, 'nap'], [1, 'turn'], [2, 'two'], [3, 'again'], [0, 'swap'], [-1, 'prism'], [-1, 'storm'], [-1, 'boom']].map(([s, k]) => `<div>${cardEl({ s, k })}<p style="margin:0"><b>${E.KINDS[k].name}</b>${E.KINDS[k].help}</p></div>`).join('')}</div></div>`;
function how() {
  const m = sheet(`<h2>How to play</h2>${HOW}<button class="btn" type="button" id="ok">Got it</button>`); m.firstChild.classList.add('land');
  $('#ok', m).onclick = () => m.remove();
}

/* ---------- bot matches ---------- */
function startBots() {
  stopAll(); mode = 'bots';
  const names = E.shuffle([...E.BOT_NAMES]).slice(0, prefs.foes);
  match = E.newMatch([{ id: 1, name: prefs.name || 'You' }, ...names.map((n, i) => ({ id: 10 + i, name: n, bot: true, level: prefs.level }))], optsNow());
  if (!store.get('seen', 0)) { store.set('seen', 1); how(); }
  begin();
}
function begin() {
  table(E.view(match, 0));
  deal().then(schedule);
}
function apply(seat, a) {
  const ev = E.act(match, seat, a);
  if (!ev) return false;
  push({ ev: E.eventsFor(ev, 0), view: E.view(match, 0) });
  schedule();
  return true;
}
function schedule() {
  clearTimeout(botTimer);
  if (!match || match.over) return;
  const plan = E.botPlan(match), id = run, seq = match.seq;
  if (!plan) return;
  botTimer = setTimeout(function go() {
    if (id !== run || !match) return;
    if (working || queue.length || $('.modal #ok') || (document.hidden && plan.a.t === 'catch')) { botTimer = setTimeout(go, 120); return; }   // let the table catch up first
    if (match.seq === seq) apply(plan.seat, plan.a);
  }, plan.wait);
}
function send(a) {
  if (mode === 'bots') { if (!apply(0, a)) refuse(); }
  else try { ws?.readyState === 1 && ws.send(JSON.stringify({ t: 'do', a })); } catch {}
}

/* ---------- table ---------- */
const order = () => { const n = V.seats.length, from = V.you >= 0 ? V.you : 0; return Array.from({ length: V.you >= 0 ? n - 1 : n }, (_, i) => (from + i + (V.you >= 0 ? 1 : 0)) % n); };
const tilt = (id) => `--r:${((id * 37) % 23) - 11}deg;--x:${((id * 13) % 9) - 4}px;--y:${((id * 29) % 9) - 4}px`;
function seatHTML(i) {
  const s = V.seats[i];
  return `<div class="seat" data-seat="${i}"><div class="face">${avatar(s.name)}<b class="n"></b><b class="stars"></b></div>${i === V.you ? '' : `<span class="nm">${esc(s.name)}</span><div class="mini"></div>`}</div>`;
}
const SPIN = '<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M100 14a86 86 0 0 1 82 60M186 52l-3 24-23-6M100 186a86 86 0 0 1-82-60M14 148l3-24 23 6"/></svg>';
function table(view) {
  V = view;
  app.innerHTML = `<div class="table" data-suit="${V.suit}"><div class="mark">${shape(V.suit)}</div>
    <div class="bar"><button class="pill" id="leave" type="button">Leave</button><button class="pill" id="rules" type="button">Rules</button><span class="pill" id="info"></span>${mode === 'party' ? `<span class="pill">Code <b>${esc(code)}</b></span><span class="emotes">${EMOTES.map((e, i) => `<button type="button" data-emote="${i}" aria-label="Reaction ${i + 1}">${e}</button>`).join('')}</span>` : ''}</div>
    <div class="seats">${order().map(seatHTML).join('')}</div>
    <div class="mid"><div class="spin">${SPIN}</div><button class="deck" id="deck" type="button" aria-label="Pick up"><span class="card back">${BACK}</span><span class="card back">${BACK}</span><span class="card back">${BACK}</span><span class="tag"></span></button><div class="pile" id="pile"></div></div>
    ${V.opts.heat ? '<div class="heat" id="heat"><i></i></div><div class="heatlab" id="heatlab"></div>' : ''}
    ${V.you >= 0 ? `<div class="me">${seatHTML(V.you)}</div>` : ''}<div class="turnline" id="line" role="status"></div><div class="acts" id="acts"></div><div class="hand" id="hand"></div><i class="clock" id="clock" hidden></i></div>`;
  $('#leave').onclick = () => { if (mode === 'bots' || V?.over) return home(); const m = sheet('<h2>Leave the party?</h2><p class="note">A bot takes over your cards.</p><div class="two"><button class="btn alt" type="button" id="no">Stay</button><button class="btn" type="button" id="yes">Leave</button></div>', true); $('#no', m).onclick = () => m.remove(); $('#yes', m).onclick = home; };
  $('#rules').onclick = how;
  $('#deck').onclick = () => { if (mine() && !V.drawn) { picks = []; send({ t: 'draw' }); } else if (mine()) refuse(); };
  $('#hand').onclick = (e) => { const c = e.target.closest('.card'); if (c) tap(Number(c.dataset.id)); };
  $$('[data-emote]').forEach((b) => { b.onclick = () => { try { ws?.send(JSON.stringify({ t: 'emote', e: Number(b.dataset.emote) })); } catch {} }; });
  sync();
}
const mine = () => V && V.you >= 0 && V.turn === V.you && !V.over;
const seatEl = (i) => $(`[data-seat="${i}"]`);
function sync() {
  const T = $('.table');
  if (!T || !V) return;
  T.dataset.suit = V.suit;
  $('.mark').innerHTML = shape(V.suit);
  $('#info').textContent = V.opts.goal > 1 ? `Round ${V.round}, first to ${V.opts.goal}` : `${V.deck} left in the deck`;
  V.seats.forEach((s, i) => {
    const el = seatEl(i);
    if (!el) return;
    el.classList.toggle('now', V.turn === i && !V.over);
    el.classList.toggle('low', s.n === 1);
    $('.n', el).textContent = s.n;
    $('.stars', el).textContent = s.wins ? '★'.repeat(s.wins) : '';
    const nm = $('.nm', el), mini = $('.mini', el);
    if (nm && nm.dataset.n !== s.name) { nm.dataset.n = s.name; nm.textContent = s.name; }
    if (mini) {
      const n = Math.min(s.n, 9);
      while (mini.children.length > n) mini.lastChild.remove();
      while (mini.children.length < n) mini.insertAdjacentHTML('beforeend', '<i class="card back"></i>');
      [...mini.children].forEach((c, k) => { c.style.transform = `rotate(${(k - (n - 1) / 2) * Math.min(10, 56 / n)}deg)`; });
    }
  });
  $('.spin').classList.toggle('back-way', V.dir < 0);
  const pile = $('#pile'), want = V.top.map((c) => c.id).join();
  if (pile.dataset.ids !== want) { pile.dataset.ids = want; pile.innerHTML = V.top.map((c, i) => `<span class="card ${cls(c)}" style="${tilt(c.id)}">${face(c, i === V.top.length - 1 ? V.suit : -1)}</span>`).join(''); }
  owed();
  const heat = $('#heat');
  if (heat) {
    const h = Math.min(1, V.heat / E.HEAT_AT);
    heat.style.setProperty('--h', h);
    heat.classList.toggle('hot', h >= 1);
    $('#heatlab').textContent = h >= 1 ? 'Red hot! Picking up now costs 3.' : V.heat ? 'Heat' : '';
  }
  hand(); controls(); clock();
}
function owed() {
  const mid = $('.mid'); let b = $('.owed', mid);
  if (!V.owed) { b?.remove(); return; }
  if (!b) { mid.insertAdjacentHTML('beforeend', '<b class="owed"></b>'); b = $('.owed', mid); }
  if (b.dataset.n !== String(V.owed)) { b.dataset.n = V.owed; b.textContent = '+' + V.owed; bump(b); }
}
function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
const sortKey = (c) => (c.s < 0 ? 40 : c.s * 10) + (typeof c.k === 'number' ? c.k / 10 : 1 + E.SUITS.length);
function hand(from = null) {
  const box = $('#hand');
  if (!box || V.you < 0) return;
  const cards = [...V.hand].sort((a, b) => sortKey(a) - sortKey(b) || a.id - b.id), ids = new Set(cards.map((c) => c.id));
  $$('.card', box).forEach((el) => { if (!ids.has(Number(el.dataset.id))) el.remove(); });
  picks = picks.filter((id) => ids.has(id));
  const w = parseFloat(getComputedStyle(box).getPropertyValue('--w')) || Math.max(78, Math.min(126, innerHeight * 0.165)), n = cards.length;
  const gap = Math.min(w * 0.86, (innerWidth - w - 120) / Math.max(1, n - 1)), can = new Set(V.can), my = mine(), fresh = [];
  const start = from || $('#deck').getBoundingClientRect(), sx = start.left + start.width / 2 - innerWidth / 2, sy = start.top + start.height - innerHeight + w * 0.16;
  cards.forEach((c, i) => {
    let el = $(`[data-id="${c.id}"]`, box);
    const o = i - (n - 1) / 2, r = o * Math.min(3.4, 24 / n);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = `card ${cls(c)}`; el.dataset.id = c.id; el.setAttribute('aria-label', cardName(c)); el.innerHTML = face(c);
      el.style.setProperty('--x', sx + 'px'); el.style.setProperty('--y', sy + 'px');
      box.appendChild(el); fresh.push(el);
    }
    el.style.zIndex = i;
    el._to = [o * gap, Math.abs(r) * Math.abs(o) * 0.9 - (my && can.has(c.id) ? 10 : 0) - (picks.includes(c.id) ? 26 : 0), r];
    const open = my && (can.has(c.id) || (picks.length && typeof c.k === 'number' && c.k === V.hand.find((x) => x.id === picks[0])?.k));
    el.classList.toggle('can', !!open); el.classList.toggle('dim', my && !open); el.classList.toggle('pick', picks.includes(c.id));
  });
  if (fresh.length) void box.offsetWidth;
  let late = 0;
  $$('.card', box).forEach((el) => {
    if (!el._to) return;
    const d = fresh.includes(el) ? late++ * 70 : 0;
    el.style.transitionDelay = d ? d + 'ms' : '';
    if (d) setTimeout(() => { el.style.transitionDelay = ''; }, d + 300);
    el.style.setProperty('--x', el._to[0] + 'px'); el.style.setProperty('--y', el._to[1] + 'px'); el.style.setProperty('--r', el._to[2] + 'deg');
  });
}
function controls() {
  const acts = $('#acts'), line = $('#line'), deck = $('#deck');
  if (!acts) return;
  const my = mine(), must = my && !V.can.length && !V.drawn, cost = V.owed || (V.opts.heat && V.heat >= E.HEAT_AT ? 3 : 1);
  deck.classList.toggle('on', my && !V.drawn); deck.classList.toggle('must', must);
  $('.tag', deck).textContent = my && !V.drawn ? `Pick up ${cost}` : `${V.deck} left`;
  line.className = 'turnline' + (my ? '' : ' wait');
  line.textContent = V.over ? 'Round over' : my ? (V.drawn ? 'Play it or keep it' : V.owed ? `Pile on, or pick up ${V.owed}` : picks.length ? 'Add matching numbers, then play' : must ? 'Nothing fits: pick up' : 'Your turn') : V.you < 0 ? `Watching. ${V.seats[V.turn].name} is up` : `${V.seats[V.turn].name} is thinking`;
  const out = [];
  if (!V.over && V.you >= 0) {
    const s = V.seats[V.you];
    if (!s.called && (V.vuln === V.you || (my && s.n === 2 && V.can.length))) out.push('<button class="btn call" type="button" data-do="call">Last card!</button>');
    if (V.vuln >= 0 && V.vuln !== V.you) out.push(`<button class="btn call" type="button" data-do="catch">Catch ${esc(V.seats[V.vuln].name)}!</button>`);
    if (my && picks.length) out.push(`<button class="btn" type="button" data-do="play">Play ${picks.length}</button>`);
    if (my && V.drawn) out.push('<button class="btn alt" type="button" data-do="pass">Keep it</button>');
  }
  const html = out.join('');
  if (acts._html !== html) {
    acts._html = html; acts.innerHTML = html;
    $$('[data-do]', acts).forEach((b) => { b.onclick = () => { if (b.dataset.do === 'play') commit(); else send({ t: b.dataset.do }); }; });
  }
}
function refuse(el) { play.no(); if (el) { el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); } }

/* ---------- choosing cards ---------- */
function tap(id) {
  const c = V.hand.find((x) => x.id === id), el = $(`#hand [data-id="${id}"]`);
  if (!c || !mine()) return refuse(el);
  if (picks.includes(id)) {
    if (picks.length === 1) return commit();        // a second tap plays it
    picks = picks.filter((x) => x !== id);
    if (!V.can.includes(picks[0])) picks = [];
    return refresh();
  }
  const first = V.hand.find((x) => x.id === picks[0]);
  if (first && c.k === first.k) { picks.push(id); return refresh(); }
  if (!V.can.includes(id)) return refuse(el);
  const mates = V.opts.combos && !V.owed && typeof c.k === 'number' && V.hand.some((x) => x.id !== id && x.k === c.k);
  picks = [id];
  if (mates) return refresh();
  commit();
}
function refresh() { hand(); controls(); }
async function commit() {
  const ids = [...picks], last = V.hand.find((c) => c.id === ids[ids.length - 1]);
  if (!last) return;
  const a = { t: 'play', ids }, finishing = V.hand.length === ids.length, seq = V.seq;
  if (!finishing && E.WILD.has(last.k)) {
    a.suit = await ask(`<h2>Pick a suit</h2><div class="pickers">${E.SUITS.map((s, i) => `<button type="button" class="c${i}" data-v="${i}">${shape(i)}${s}</button>`).join('')}</div>`);
    if (a.suit === null) { picks = []; return V && refresh(); }
  }
  if (!finishing && last.k === 'swap' && V.seats.length > 2) {
    a.target = await ask(`<h2>Swap hands with</h2><div class="targets">${order().map((i) => `<button type="button" data-v="${i}">${avatar(V.seats[i].name)}<span>${esc(V.seats[i].name)}</span><em>${V.seats[i].n} ${V.seats[i].n === 1 ? 'card' : 'cards'}</em></button>`).join('')}</div>`);
    if (a.target === null) { picks = []; return V && refresh(); }
  }
  if (!V || !mine() || (V.seq !== seq && !ids.every((id) => V.hand.some((c) => c.id === id)))) return;
  picks = [];
  send(a);
}
function ask(html) {
  return new Promise((resolve) => {
    const m = sheet(html, true);
    let done = false;
    const end = (v) => { if (done) return; done = true; m.remove(); resolve(v); };
    m.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) end(Number(b.dataset.v)); else if (e.target === m) end(null); };
    $('[data-v]', m).focus({ focusVisible: false });
    const t = setInterval(() => { if (done || !m.isConnected || !mine()) { clearInterval(t); end(null); } }, 300);
  });
}
addEventListener('keydown', (e) => {
  if (!V || $('.modal') || e.target.closest?.('input')) { if (e.key === 'Escape' && $('.modal') && !$('.modal[data-stay]')) $('.modal').remove(); return; }
  if (e.key === ' ' && $('.btn.call')) { e.preventDefault(); $('.btn.call').click(); }
  else if (e.key === 'Escape' && picks.length) { picks = []; refresh(); }
});
addEventListener('resize', () => { if (V && $('#hand')) hand(); });

/* ---------- playing out what happened ---------- */
function push(m) { queue.push(m); if (!working) work(); }
async function work() {
  working = true;
  const id = run;
  while (queue.length && id === run) {
    const m = queue.shift(), fast = queue.length > 2 || document.hidden;
    if (!$('.table')) { V = m.view; table(m.view); continue; }
    try { for (const e of m.ev || []) { await happen(e, m.view, fast); if (id !== run) return; } } catch (err) { console.error(err); }
    if (id !== run) return;
    const newRound = V && (m.view.round !== V.round || (V.over && !m.view.over));
    const seen = V && V.over && !newRound, boss = $('.modal [id=again]') !== null;
    V = m.view; if (m.left !== undefined) deadline = performance.now() + m.left;
    if (newRound || !V.seats.every((s, i) => seatEl(i))) { $$('.modal').forEach((x) => x.remove()); picks = []; table(V); await deal(); } else sync();
    if (V.over && (!seen || (mode === 'party' && !boss && me === host))) await finished(m.view, seen);
  }
  if (id === run) working = false;
}
const box = (el) => el.getBoundingClientRect(), mid = (el) => { const r = box(el); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
// Moves a throw-away copy of a card between two places using only transforms, so it stays smooth on slow devices.
function fly(html, from, to, { ms = 330, spin = 0, delay = 0, flip = false, arc = 60, end = 0 } = {}) {
  if (calm()) return Promise.resolve();
  const el = document.createElement('div'), W = to.width || 90;
  el.className = 'fly'; el.style.setProperty('--w', W + 'px'); el.innerHTML = html;
  document.body.appendChild(el);
  const s = from.width / W, at = (r, k) => [r.left + r.width / 2 - W / 2, r.top + r.height / 2 - W * 0.7], [ax, ay] = at(from), [bx, by] = at(to), h = (ay + by) / 2 - arc, mx = (ax + bx) / 2;
  const a = el.animate([
    { transform: `translate(${ax}px,${ay}px) scale(${s}) rotate(0deg)${flip ? ' rotateY(90deg)' : ''}`, easing: 'cubic-bezier(.3,.6,.5,1)' },
    { transform: `translate(${mx}px,${h}px) scale(${(s + 1) / 2 + 0.14}) rotate(${spin * 0.6}deg)${flip ? ' rotateY(0deg)' : ''}`, easing: 'cubic-bezier(.5,0,.8,.5)', offset: 0.52 },
    { transform: `translate(${bx}px,${by}px) scale(1) rotate(${end}deg)` }], { duration: ms, delay, fill: 'both' });
  return Promise.race([a.finished.catch(() => {}), wait(ms + delay + 120)]).then(() => el.remove());
}
function shout(text, color = '#fff') {
  if (calm()) return;
  const el = document.createElement('div');
  el.className = 'shout'; el.textContent = text; el.style.color = color;
  document.body.appendChild(el);
  el.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(-10deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15) rotate(-5deg)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-5deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-90%) scale(.95) rotate(-5deg)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).finished.catch(() => {}).then(() => el.remove());
}
function say(seat, text, big) {
  const el = seatEl(seat);
  if (!el) return;
  $('.say', el)?.remove();
  el.insertAdjacentHTML('beforeend', `<span class="say${big ? ' big' : ''}">${esc(text)}</span>`);
  const b = el.lastElementChild; setTimeout(() => b.remove(), 1800);
}
function shake(px = 8) {
  if (calm()) return;
  $('.mid')?.animate([0, 1, 2, 3, 4].map((n) => ({ translate: n === 4 ? '0 0' : `${(n % 2 ? 1 : -1) * px * (1 - n / 4)}px ${(n % 3 ? 1 : -1) * px * 0.5}px` })), { duration: 260 });
}
function wash(suit) {
  const T = $('.table');
  if (!T || calm() || Number(T.dataset.suit) === suit) return;
  const w = document.createElement('i');
  w.className = 'wash'; w.style.setProperty('--wash', COLORS[suit]);
  T.prepend(w);
  w.animate([{ transform: 'scale(0)', opacity: 0.9 }, { transform: `scale(${Math.hypot(innerWidth, innerHeight) / 34})`, opacity: 0 }], { duration: 620, easing: 'ease-out' }).finished.catch(() => {}).then(() => w.remove());
}
const seatBox = (i) => { const el = seatEl(i), r = box($('.mini', el) || $('.face', el)); return { left: r.left + r.width / 2 - 20, top: r.top, width: 40, height: 56 }; };
async function happen(e, view, fast) {
  const pile = $('#pile'), deck = $('#deck'), P = mid(pile);
  if (e.t === 'play') {
    const to = box(pile), own = e.seat === V.you;
    const seen = [...V.top];
    for (let i = 0; i < e.played.length; i++) {
      const c = e.played[i], el = own && $(`#hand [data-id="${c.id}"]`), r = el ? { left: mid(el).x - el.offsetWidth / 2, top: mid(el).y - el.offsetHeight / 2, width: el.offsetWidth, height: el.offsetHeight } : seatBox(e.seat), end = ((c.id * 37) % 23) - 11;
      if (el) el.remove();
      const suit = i === e.played.length - 1 ? e.suit : -1, inner = `<span class="card ${cls(c)}">${face(c, suit)}</span>`;
      const go = fly(inner, r, { left: P.x - pile.offsetWidth / 2, top: P.y - pile.offsetHeight / 2, width: pile.offsetWidth, height: pile.offsetHeight }, { ms: fast ? 120 : 300, spin: own ? -14 : 16, flip: !own, end, arc: own ? 90 : -20 });
      await go;
      seen.push(c);
      pile.dataset.ids = seen.slice(-4).map((x) => x.id).join();
      pile.innerHTML = seen.slice(-4).map((x) => `<span class="card ${cls(x)}" style="${tilt(x.id)}">${face(x, x === c ? suit : -1)}</span>`).join('');
      play.slap(view.heat); ring(P.x, P.y, c.s >= 0 ? COLORS[c.s] : '#fff', to.width * 1.15);
      if (i || typeof c.k !== 'number') burst(P.x, P.y, c.s >= 0 ? [COLORS[c.s], '#fff'] : PARTY, 8 + i * 5);
    }
    if (own) { V.hand = V.hand.filter((c) => !e.played.some((p) => p.id === c.id)); V.can = []; hand(); }
    else { const n = $('.n', seatEl(e.seat)); n.textContent = Math.max(0, V.seats[e.seat].n - e.played.length); }
    if (e.wild) play.wild();
    wash(e.suit);
    $('.table').dataset.suit = e.suit;
    return;
  }
  if (e.t === 'draw' || e.t === 'catch') {
    if (e.t === 'catch') { play.caught(); shout('Caught!', '#ff5c86'); say(e.by, 'Got you!'); await wait(fast ? 0 : 420); }
    if (e.why === 'heat') { shout('Too hot!', '#ffb02e'); burst(P.x, P.y, ['#ffd52e', '#ff7a00', '#ff1f4f'], 26); }
    if (e.seat !== V.you) {
      const n = Math.min(e.n, 6), from = box(deck), to = seatBox(e.seat);
      await Promise.race([Promise.all(Array.from({ length: n }, (_, i) => { play.draw(i); return fly(`<span class="card back">${BACK}</span>`, from, to, { ms: 280, delay: i * 70, spin: 160, arc: 20 }); })), wait(fast ? 60 : 280 + n * 70)]);
      bump($('.n', seatEl(e.seat)));
    } else {
      for (let i = 0; i < Math.min(6, e.n); i++) play.draw(i);
      if (e.cards) { V.hand = [...V.hand, ...e.cards.filter((c) => !V.hand.some((x) => x.id === c.id))]; V.can = []; hand(); }
      if (!fast) await wait(220 + Math.min(6, e.n) * 70);
    }
    return;
  }
  if (e.t === 'call') { play.call(); say(e.seat, 'Last card!'); ring(mid(seatEl(e.seat)).x, mid(seatEl(e.seat)).y, '#ff2e63', 90); return; }
  if (e.t === 'pass') { say(e.seat, 'Keeping it'); return; }
  if (e.t === 'nap') { play.nap(); say(e.seat, 'Zzz'); const f = $('.face', seatEl(e.seat)); f.classList.remove('zz'); void f.offsetWidth; f.classList.add('zz'); return wait(fast ? 0 : 420); }
  if (e.t === 'turn') { play.flip(); $('.spin').classList.toggle('back-way', e.dir < 0); shout('U-turn!'); return wait(fast ? 0 : 300); }
  if (e.t === 'again') { play.turn(); say(e.seat, 'Again!'); return; }
  if (e.t === 'owed') { V.owed = e.n; owed(); play.owed(e.n); shake(5 + e.n); return; }
  if (e.t === 'combo') { play.boom(); shake(12); shout(e.n > 3 ? `${e.n} at once!` : 'Triple!', '#ffe45c'); burst(P.x, P.y, PARTY, 34, 620); return wait(fast ? 0 : 420); }
  if (e.t === 'swap') {
    play.swap();
    const a = seatEl(e.seat), b = seatEl(e.target), ra = seatBox(e.seat), rb = seatBox(e.target), bk = `<span class="card back">${BACK}</span>`;
    say(e.seat, 'Swap!');
    if (a && b && !fast) await Promise.all([0, 1, 2].flatMap((i) => [fly(bk, ra, rb, { ms: 460, delay: i * 60, arc: 110, spin: 200 }), fly(bk, rb, ra, { ms: 460, delay: i * 60, arc: -60, spin: -200 })]));
    if (e.seat === V.you || e.target === V.you) { $$('#hand .card').forEach((c) => c.remove()); V.hand = []; V = view; hand(seatBox(e.seat === view.you ? e.target : e.seat)); }
    return;
  }
  if (e.t === 'win') { const w = mid(seatEl(e.seat)); burst(w.x, w.y, PARTY, 40, 700); if (e.late) shout('Out of laps!'); return wait(fast ? 0 : 500); }
}
async function deal() {
  const id = run;
  if (V.you >= 0) for (let i = 0; i < V.hand.length; i++) setTimeout(() => { if (id === run) play.draw(); }, i * 70);
  if (!calm()) { const from = box($('#deck')); V.seats.forEach((s, i) => { if (i !== V.you && seatEl(i)) for (let k = 0; k < 3; k++) fly(`<span class="card back">${BACK}</span>`, from, seatBox(i), { ms: 320, delay: i * 60 + k * 110, spin: 180, arc: 10 }); }); }
  await wait(calm() ? 0 : 700);
}
async function finished(v, seen = false) {
  const won = v.winner === v.you, final = v.champion >= 0, name = v.seats[v.winner].name, id = run;
  if (final && v.you >= 0 && !seen) { stats.played++; if (won) { stats.won++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); } else stats.streak = 0; store.set('stats', stats); }
  if (!seen) { if (won) { play.win(); rain(PARTY); } else play.lose(); await wait(500); }
  if (id !== run) return;
  $$('.modal').forEach((m) => m.remove());
  const rows = v.seats.map((s, i) => ({ ...s, i })).sort((a, b) => (b.i === v.winner) - (a.i === v.winner) || b.wins - a.wins || a.n - b.n);
  const boss = mode === 'bots' || me === host;
  const m = sheet(`<h2>${won ? (final ? 'You win!' : 'You took the round!') : `${esc(name)} ${final ? 'wins' : 'took the round'}`}</h2><ul class="people">${rows.map((s) => `<li>${avatar(s.name)}<span>${esc(s.name)}</span><em>${v.opts.goal > 1 ? '★'.repeat(s.wins) + ' ' : ''}${s.i === v.winner ? 'Out first' : `${s.n} left`}</em></li>`).join('')}</ul>${boss ? `<button class="btn" type="button" id="again">${final ? 'Play again' : 'Next round'}</button>` : '<p class="note">Waiting for the host.</p>'}<button class="btn alt" type="button" id="out">${mode === 'party' ? 'Leave party' : 'Back'}</button>`, true, false);
  m.dataset.stay = 1;
  $('#out', m).onclick = () => home();
  if (!boss) return;
  $('#again', m).onclick = () => {
    m.remove();
    if (mode === 'party') { try { ws?.send(JSON.stringify({ t: 'next' })); } catch {} return; }
    if (final) return startBots();
    E.newRound(match); run++; queue = []; working = false; picks = []; begin();
  };
  $('#again', m).focus({ focusVisible: false });
}

/* ---------- parties ---------- */
async function connect(target, nick) {
  stopAll(); mode = 'party'; leaving = false; me = 0;
  const card = (h, p, b = '') => { app.innerHTML = `<div class="home"><section class="panel midcard"><h2>${h}</h2><p class="note">${p}</p>${b}</section></div>`; };
  card(target === 'NEW' ? 'Making your party' : 'Joining', 'One moment.');
  let opened = false;
  const sock = ws = new WebSocket(partyUrl('ditch', target, { nick }));
  sock.onopen = () => { opened = true; };
  sock.onmessage = (e) => { if (sock === ws) onMessage(JSON.parse(e.data)); };
  sock.onclose = (e) => {
    if (sock !== ws) return;
    ws = null;
    if (leaving) return;
    const why = e.code === 4001 ? 'The host removed you from the party.' : e.code === 4002 ? 'You joined from somewhere else, so this tab left.' : !opened ? (target === 'NEW' ? 'Could not connect. Try again in a moment.' : 'Could not join. Check the code: the party may have closed or be full.') : 'You were disconnected.';
    stopAll(); card('Left the party', why, '<button class="btn" id="back" type="button">Back</button>');
    $('#back').onclick = () => home('party');
  };
}
onKick((id) => { try { ws?.send(JSON.stringify({ t: 'kick', id: Number(id) })); } catch {} });
function onMessage(m) {
  if (m.t === 'hello') { me = m.you; code = m.code; host = m.host; }
  else if (m.t === 'lobby') {
    host = m.host; lobbyState = m;
    if (!m.started) { if ($('.table')) { run++; queue = []; working = false; V = null; clearInterval(clockTimer); } $$('.modal').forEach((x) => { if (x.dataset.stay) x.remove(); }); lobby(); }
  } else if (m.t === 'state') {
    if (!$('.table')) { V = m.view; deadline = performance.now() + (m.left || 0); table(V); if (m.fresh) { working = true; const id = run; deal().then(() => { if (id === run) work(); }); } }
    else push(m);
  } else if (m.t === 'emote') { const i = V ? V.seats.findIndex((s) => s.id === m.id) : -1; if (i >= 0) say(i, EMOTES[m.e] || '', true); }
  else if (m.t === 'no') { refuse(); if (V) refresh(); }
}
function lobby() {
  const L = lobbyState, boss = me === host, free = E.MAX_SEATS - L.players.length;
  const seats = [...L.players.map((p) => `<div class="seat2 ${p.id === me ? 'mine' : ''}">${avatar(p.name)}<b>${esc(p.name)}</b><em>${p.id === host ? 'Host' : ''}${p.id === me ? ' You' : ''}</em>${boss && p.id !== me ? kickHtml(p.id, p.name) : ''}</div>`), ...Array.from({ length: free }, (_, i) => `<div class="seat2 free">${i < L.bots ? `<span class="botface">${avatar(E.BOT_NAMES[i * 3 % E.BOT_NAMES.length])}</span><b>Bot</b>` : '<b>Open seat</b>'}</div>`)].join('');
  app.innerHTML = `<div class="room"><header><div><h1>Ditch party</h1><p>${boss ? 'Share the code, set the table, then deal.' : 'The host sets the table and deals.'}</p></div><button class="codes" id="copy" type="button" aria-label="Copy the party code"><span>Code</span>${[...code].map((c) => `<b>${esc(c)}</b>`).join('')}<em>Copy</em></button></header>
    <div class="ring6">${seats}</div>
    <div class="optbar"><div class="field"><span>Bots to add</span>${seg('bots', [0, 1, 2, 3, 4, 5].filter((n) => n + L.players.length <= E.MAX_SEATS).map((n) => [n, n]), L.bots)}</div><div class="field"><span>Rounds to win</span>${seg('goal', ROUNDS, L.opts.goal)}</div><div class="field wide3"><span>Extra rules</span>${ruleCards(L.opts, !boss)}</div></div>
    <footer><button class="btn alt" id="leave" type="button">Leave</button>${boss ? `<button class="btn start" id="start" type="button" ${L.players.length + L.bots < 2 ? 'disabled' : ''}>Deal the cards</button>` : '<p class="note">Waiting for the host</p>'}</footer></div>`;
  const set = (o) => ws?.send(JSON.stringify({ t: 'opts', bots: L.bots, opts: { ...L.opts }, ...o }));
  $$('[data-seg]').forEach((b) => { b.disabled = !boss; b.onclick = () => (b.dataset.seg === 'bots' ? set({ bots: Number(b.dataset.v) }) : set({ opts: { ...L.opts, goal: Number(b.dataset.v) } })); });
  $$('[data-rule]').forEach((b) => { b.onclick = () => set({ opts: { ...L.opts, [b.dataset.rule]: !L.opts[b.dataset.rule] } }); });
  $('#copy').onclick = () => navigator.clipboard?.writeText(code).then(() => toast('Code copied'), () => toast(code));
  $('#leave').onclick = () => home();
  if ($('#start')) $('#start').onclick = (e) => { e.currentTarget.disabled = true; ws?.send(JSON.stringify({ t: 'start' })); };
}
function clock() {
  const el = $('#clock');
  clearInterval(clockTimer);
  if (!el || mode !== 'party') return;
  el.hidden = V.over || !mine();
  if (el.hidden) return;
  let beep = 6;
  const draw = () => { const left = Math.max(0, deadline - performance.now()); el.style.transform = `scaleX(${Math.min(1, left / 25000)})`; if (left < 5000) { el.style.background = '#ff2e63'; const s = Math.ceil(left / 1000); if (s < beep) { beep = s; play.tick(); } } else el.style.background = ''; };
  draw(); clockTimer = setInterval(draw, 250);
}
home();
const ready = () => document.body.classList.add('ready');
Promise.race([document.fonts.load('16px Inter'), wait(4000)]).then(ready, ready);
