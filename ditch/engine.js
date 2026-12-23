// Ditch: the rules. Shared by the browser (bot matches) and the party room server, so both play exactly the same.
// Four suits (suns, drops, moons, leaves), numbers 1 to 9 and a handful of trick cards. First to ditch every card wins.
export const SUITS = ['Suns', 'Drops', 'Moons', 'Leaves'];
export const MAX_SEATS = 6, MIN_SEATS = 2, HEAT_AT = 5, HAND = 7, LAPS = 30;
export const KINDS = {
  nap: { name: 'Nap', help: 'The next player sleeps through their turn.' },
  turn: { name: 'U-turn', help: 'Play goes the other way round.' },
  two: { name: 'Pile 2', help: 'The next player takes 2, unless they pile on more.' },
  again: { name: 'Encore', help: 'You get another go straight away.' },
  swap: { name: 'Swap', help: 'Trade your whole hand with someone.' },
  prism: { name: 'Prism', help: 'Goes on anything. You choose the suit.' },
  storm: { name: 'Storm 3', help: 'Goes on anything. Choose the suit, and the next player takes 3 unless they pile on more.' },
  boom: { name: 'Boom', help: 'Goes on anything. Choose the suit, and everyone else takes 1.' }
};
export const WILD = new Set(['prism', 'storm', 'boom']);
export const BOT_NAMES = ['Biscuit', 'Pickle', 'Marble', 'Teabag', 'Noodle', 'Crumpet', 'Pebble', 'Waffle', 'Sprout', 'Turnip', 'Button', 'Gizmo', 'Mango', 'Badger', 'Toast', 'Fidget'];
const isNum = (k) => typeof k === 'number';

export function makeDeck() {
  const d = [];
  const add = (s, k, n) => { for (let i = 0; i < n; i++) d.push({ id: d.length + 1, s, k }); };
  for (let s = 0; s < 4; s++) {
    for (let k = 1; k <= 9; k++) add(s, k, 2);
    add(s, 'nap', 2); add(s, 'turn', 2); add(s, 'two', 2); add(s, 'again', 1); add(s, 'swap', 1);
  }
  add(-1, 'prism', 4); add(-1, 'storm', 4); add(-1, 'boom', 2);
  return d;
}
export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const DEFAULTS = { combos: true, stack: true, heat: true, goal: 1 };
export function cleanOpts(o = {}) {
  return { combos: o.combos !== false, stack: o.stack !== false, heat: o.heat !== false, goal: [1, 2, 3].includes(Number(o.goal)) ? Number(o.goal) : 1 };
}
// players: [{ id, name, bot, level }]
export function newMatch(players, opts, rng = Math.random) {
  const st = { opts: cleanOpts(opts), seats: players.map((p) => ({ id: p.id, name: p.name, bot: !!p.bot, level: p.level || 'normal', hand: [], wins: 0, called: false })), round: 0, first: Math.floor(rng() * players.length), rng };
  newRound(st);
  return st;
}
export function newRound(st) {
  st.round++;
  st.deck = shuffle(makeDeck(), st.rng);
  st.pile = [];
  for (const s of st.seats) { s.hand = st.deck.splice(-HAND); s.called = false; }
  // The opening card is always a plain number.
  const at = st.deck.findIndex((c) => isNum(c.k)), open = st.deck.splice(at, 1)[0];
  st.pile.push(open);
  st.suit = open.s; st.dir = 1; st.owed = 0; st.heat = 0; st.vuln = -1; st.drawn = null; st.over = false; st.winner = -1; st.champion = -1; st.turns = 0;
  st.turn = st.first % st.seats.length;
  st.first = (st.first + 1) % st.seats.length;
  st.seq = (st.seq || 0) + 1;
}
export const top = (st) => st.pile[st.pile.length - 1];
const next = (st, from = st.turn, n = 1) => { const L = st.seats.length; return (((from + st.dir * n) % L) + L) % L; };

export function fits(st, c) {
  if (st.owed > 0) return st.opts.stack && (c.k === 'two' || c.k === 'storm');
  return WILD.has(c.k) || c.s === st.suit || c.k === top(st).k;
}
export function playable(st, seat) {
  if (st.over || st.turn !== seat) return [];
  const hand = st.seats[seat].hand;
  return (st.drawn ? hand.filter((c) => st.drawn.includes(c.id)) : hand).filter((c) => fits(st, c)).map((c) => c.id);
}
function take(st, seat, n) {
  const got = [], s = st.seats[seat];
  for (let i = 0; i < n; i++) {
    if (!st.deck.length) {
      if (st.pile.length < 2) break;
      const keep = st.pile.pop();
      st.deck = shuffle(st.pile, st.rng);
      st.pile = [keep];
    }
    got.push(st.deck.pop());
  }
  s.hand.push(...got);
  if (s.hand.length > 1) s.called = false;
  if (st.vuln === seat) st.vuln = -1;
  return got;
}
function advance(st, n = 1) { st.turn = next(st, st.turn, n); st.drawn = null; st.turns++; }

// One action from one seat. Returns the list of things that happened, or null when it is not allowed.
export function act(st, seat, a) {
  const ev = move(st, seat, a);
  // A round that drags on for 30 laps ends there: whoever holds the fewest cards takes it.
  if (ev && !st.over && st.turns >= LAPS * st.seats.length) {
    let w = 0;
    st.seats.forEach((s, i) => { if (s.hand.length < st.seats[w].hand.length) w = i; });
    st.seats[w].wins++;
    st.over = true; st.winner = w; st.owed = 0; st.drawn = null; st.vuln = -1;
    if (st.seats[w].wins >= st.opts.goal) st.champion = w;
    ev.push({ t: 'win', seat: w, champion: st.champion >= 0, late: true });
  }
  return ev;
}
function move(st, seat, a) {
  if (!a || st.over || seat < 0 || seat >= st.seats.length) return null;
  const me = st.seats[seat], ev = [];
  if (a.t === 'call') {
    if (me.called) return null;
    if (!(st.vuln === seat || (st.turn === seat && me.hand.length === 2))) return null;
    me.called = true;
    if (st.vuln === seat) st.vuln = -1;
    st.seq++;
    return [{ t: 'call', seat }];
  }
  if (a.t === 'catch') {
    const who = st.vuln;
    if (who < 0 || who === seat) return null;
    const cards = take(st, who, 2);
    st.vuln = -1; st.seq++;
    return [{ t: 'catch', by: seat, seat: who, n: cards.length, cards }];
  }
  if (st.turn !== seat) return null;

  if (a.t === 'draw') {
    if (st.drawn) return null;
    if (st.vuln >= 0) st.vuln = -1;
    st.seq++;
    if (st.owed > 0) {
      const cards = take(st, seat, st.owed);
      st.owed = 0; st.heat = 0;
      ev.push({ t: 'draw', seat, n: cards.length, cards, why: 'owed' });
      advance(st);
      return ev;
    }
    const hot = st.opts.heat && st.heat >= HEAT_AT, cards = take(st, seat, hot ? 3 : 1);
    st.heat = 0;
    ev.push({ t: 'draw', seat, n: cards.length, cards, why: hot ? 'heat' : 'turn' });
    if (cards.some((c) => fits(st, c))) st.drawn = cards.map((c) => c.id);   // may play what was just drawn
    else advance(st);
    return ev;
  }
  if (a.t === 'pass') {
    if (!st.drawn) return null;
    st.seq++;
    advance(st);
    return [{ t: 'pass', seat }];
  }
  if (a.t !== 'play' || !Array.isArray(a.ids) || !a.ids.length || a.ids.length > 8 || new Set(a.ids).size !== a.ids.length) return null;
  const cards = a.ids.map((id) => me.hand.find((c) => c.id === id));
  if (cards.some((c) => !c)) return null;
  if (st.drawn && !st.drawn.includes(cards[0].id)) return null;
  if (!fits(st, cards[0])) return null;
  if (cards.length > 1 && (!st.opts.combos || !isNum(cards[0].k) || cards.some((c) => c.k !== cards[0].k))) return null;
  const last = cards[cards.length - 1], wild = WILD.has(last.k), finishing = me.hand.length === cards.length;
  if (wild && !finishing && ![0, 1, 2, 3].includes(a.suit)) return null;
  let target = -1;
  if (last.k === 'swap' && !finishing) {
    target = st.seats.length === 2 ? 1 - seat : a.target;
    if (!Number.isInteger(target) || target < 0 || target >= st.seats.length || target === seat) return null;
  }
  st.seq++;
  if (st.vuln >= 0) st.vuln = -1;
  const gone = new Set(a.ids);
  me.hand = me.hand.filter((c) => !gone.has(c.id));
  st.pile.push(...cards);
  st.suit = wild ? ([0, 1, 2, 3].includes(a.suit) ? a.suit : st.suit) : last.s;
  if (st.opts.heat) st.heat = Math.min(HEAT_AT + 3, st.heat + 1);
  ev.push({ t: 'play', seat, played: cards, suit: st.suit, wild });

  if (!me.hand.length) {
    me.wins++;
    st.over = true; st.winner = seat; st.owed = 0; st.drawn = null;
    if (me.wins >= st.opts.goal) st.champion = seat;
    ev.push({ t: 'win', seat, champion: st.champion >= 0 });
    return ev;
  }
  const everyone = (n, why) => {
    for (let i = 1; i < st.seats.length; i++) { const w = next(st, seat, i), got = take(st, w, n); ev.push({ t: 'draw', seat: w, n: got.length, cards: got, why }); }
  };
  if (cards.length >= 3) { ev.push({ t: 'combo', seat, n: cards.length }); everyone(cards.length - 2, 'combo'); }
  let step = 1;
  if (last.k === 'nap') { ev.push({ t: 'nap', seat: next(st) }); step = 2; }
  else if (last.k === 'turn') { st.dir = -st.dir; ev.push({ t: 'turn', dir: st.dir }); if (st.seats.length === 2) step = 0; }
  else if (last.k === 'again') { ev.push({ t: 'again', seat }); step = 0; }
  else if (last.k === 'two' || last.k === 'storm') { st.owed += last.k === 'two' ? 2 : 3; ev.push({ t: 'owed', n: st.owed, seat: next(st) }); }
  else if (last.k === 'boom') everyone(1, 'boom');
  else if (last.k === 'swap') {
    const other = st.seats[target];
    [me.hand, other.hand] = [other.hand, me.hand];
    me.called = me.hand.length === 1; other.called = other.hand.length === 1;
    ev.push({ t: 'swap', seat, target });
  }
  if (me.hand.length === 1 && !me.called) st.vuln = seat;
  if (me.hand.length > 1) me.called = false;
  if (step) advance(st, step); else st.drawn = null;
  return ev;
}

// What one seat is allowed to see (seat -1 watches).
export function view(st, seat) {
  return {
    seq: st.seq, round: st.round, opts: st.opts, you: seat, turn: st.turn, dir: st.dir, suit: st.suit, top: st.pile.slice(-4), owed: st.owed, heat: st.heat, vuln: st.vuln,
    deck: st.deck.length, over: st.over, winner: st.winner, champion: st.champion,
    seats: st.seats.map((s) => ({ id: s.id, name: s.name, bot: s.bot, n: s.hand.length, wins: s.wins, called: s.called })),
    hand: seat >= 0 ? st.seats[seat].hand : [], can: seat >= 0 ? playable(st, seat) : [], drawn: seat >= 0 && st.turn === seat ? st.drawn : null
  };
}
export function eventsFor(ev, seat) {
  return ev.map((e) => (e.cards && e.seat !== seat ? { ...e, cards: undefined } : e));
}
// When someone runs out of time.
export const timeout = (st) => (st.drawn ? { t: 'pass' } : { t: 'draw' });

/* ---------- bots ---------- */
function bestSuit(hand, rng) {
  const n = [0, 0, 0, 0];
  for (const c of hand) if (c.s >= 0) n[c.s] += isNum(c.k) ? 1 : 1.4;
  const max = Math.max(...n), all = [0, 1, 2, 3].filter((i) => n[i] === max);
  return all[Math.floor(rng() * all.length)];
}
export function botMove(st, seat, rng = Math.random) {
  const me = st.seats[seat], can = playable(st, seat);
  if (!can.length) return st.drawn ? { t: 'pass' } : { t: 'draw' };
  const skill = { easy: 0.45, normal: 0.8, hard: 1 }[me.level] ?? 0.8;
  const options = [];
  for (const id of can) {
    const c = me.hand.find((x) => x.id === id);
    let ids = [id];
    if (st.opts.combos && isNum(c.k) && rng() < skill + 0.1) {
      const more = me.hand.filter((x) => x.id !== id && x.k === c.k);
      const rest = me.hand.filter((x) => x.id !== id && !more.includes(x)), want = bestSuit(rest, rng);
      more.sort((a, b) => (a.s === want) - (b.s === want));      // finish on the suit we hold most of
      ids = [id, ...more.map((x) => x.id)];
    }
    const left = me.hand.filter((x) => !ids.includes(x.id)), after = st.seats[next(st)], end = me.hand.find((x) => x.id === ids[ids.length - 1]);
    let v = ids.length * 10 + (ids.length >= 3 ? 9 : 0);
    const danger = after.hand.length <= 2 ? 9 : 0;
    if (c.k === 'nap' || c.k === 'two') v += 2 + danger;
    if (c.k === 'turn') v += danger ? 6 : 1;
    if (c.k === 'storm') v += -5 + danger * 1.4;
    if (c.k === 'boom') v += -3 + danger;
    if (c.k === 'prism') v += me.hand.length <= 3 ? -1 : -7;
    if (c.k === 'again') v += 4;
    let target = -1;
    if (c.k === 'swap') {
      const others = st.seats.map((s, i) => ({ i, n: s.hand.length })).filter((o) => o.i !== seat).sort((a, b) => a.n - b.n);
      target = others[0].i;
      v += (left.length - others[0].n) * 5 - 3;
    }
    if (end.s >= 0) v += left.filter((x) => x.s === end.s).length;
    if (!left.length) v += 100;
    options.push({ a: { t: 'play', ids, suit: WILD.has(c.k) ? bestSuit(left, rng) : undefined, target: target < 0 ? undefined : target }, v: v + rng() * 2 });
  }
  options.sort((a, b) => b.v - a.v);
  return (rng() < skill ? options[0] : options[Math.floor(rng() * options.length)]).a;
}
// The next thing a bot wants to do, and how long it takes over it. Null when it is a person's move.
export function botPlan(st, rng = Math.random) {
  if (st.over) return null;
  if (st.vuln >= 0) {
    const watchers = st.seats.map((s, i) => i).filter((i) => i !== st.vuln && st.seats[i].bot);
    if (st.seats[st.vuln].bot && rng() < { easy: 0.4, normal: 0.7, hard: 0.95 }[st.seats[st.vuln].level]) return { seat: st.vuln, a: { t: 'call' }, wait: 500 + rng() * 900 };
    if (watchers.length && st.checked !== st.seq) {
      st.checked = st.seq;      // one chance per slip
      const w = watchers[Math.floor(rng() * watchers.length)];
      if (rng() < { easy: 0.3, normal: 0.6, hard: 0.9 }[st.seats[w].level]) return { seat: w, a: { t: 'catch' }, wait: 1900 + rng() * 900 };
    }
  }
  const s = st.seats[st.turn];
  if (!s.bot) return null;
  if (!s.called && s.hand.length === 2 && !st.drawn && st.forgot !== st.seq && playable(st, st.turn).length) {
    if (rng() < { easy: 0.6, normal: 0.82, hard: 0.97 }[s.level]) return { seat: st.turn, a: { t: 'call' }, wait: 600 + rng() * 500 };
    st.forgot = st.seq;
  }
  return { seat: st.turn, a: botMove(st, st.turn, rng), wait: (st.vuln >= 0 && !st.seats[st.vuln].bot ? 2300 : st.drawn ? 650 : 950) + rng() * 700 };
}
