// The rules of Piano Drop, with no drawing or sound in here. Rows count up from the bottom of the tune;
// pos is how far the tune has scrolled, so a tile sits (row - pos) rows above the bottom of the board.
export const LANES = 4, LINE = 1, SPRINT = 50;
export const LEVELS = [
  { name: 'Easy', speed: 0.74, lives: 5, hold: 99, pairs: 0, kind: true },
  { name: 'Normal', speed: 1, lives: 3, hold: 3, pairs: 0 },
  { name: 'Hard', speed: 1.32, lives: 2, hold: 2, pairs: 0.35 },
  { name: 'Expert', speed: 1.7, lives: 1, hold: 2, pairs: 0.75 }
];
const rng = (s) => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Run {
  // mode: song (stars, then faster and faster), sprint (fifty tiles against the clock) or practice (nothing ends it)
  constructor(song, { level = 1, mode = 'song', seed = Date.now() } = {}) {
    Object.assign(this, { song, mode, level, L: LEVELS[level], rand: rng(seed), pos: -1.2, t: 0, lap: 0, started: false, over: false, score: 0, combo: 0, best: 0, hits: 0, perfect: 0, slips: 0, penalty: 0, tiles: [], next: 0, made: 0, lane: 1, pitch: 60, ev: [], grace: 0 });
    this.lives = mode === 'song' ? this.L.lives : Infinity;
    if (mode === 'sprint') this.fillSprint(); else { this.addLap(); this.addLap(); }
  }
  pickLane(n) {
    // Higher notes lean right and lower ones left, and the same lane never comes twice running.
    const go = Math.sign(n - this.pitch) || (this.rand() < 0.5 ? 1 : -1), far = Math.abs(n - this.pitch) > 4 || this.rand() < 0.22 ? 2 : 1;
    let l = this.lane + go * far; if (l < 0 || l >= LANES) l = this.lane + go; if (l < 0 || l >= LANES) l = this.lane - go * (this.rand() < 0.5 ? 1 : 2);
    this.pitch = n; return this.lane = l;
  }
  addLap() {
    const S = this.song, base = this.made * S.rows, lap = this.made++;
    let low = 0;
    S.notes.forEach((o, i) => {
      const lane = this.pickLane(o.n), hold = o.len >= this.L.hold && o.len >= 2, end = S.notes[i + 1]?.row ?? S.rows, back = [];
      // The left hand belongs to whichever tile starts it, and plays on in time after that tile is tapped.
      while (low < S.low.length && S.low[low].row < end) { if (S.low[low].row >= o.row || i === 0) back.push({ at: Math.max(0, S.low[low].row - o.row), len: S.low[low].len, notes: S.low[low].notes }); low++; }
      const t = { row: base + o.row, len: hold ? Math.min(o.len, 6) : 1, full: o.len, lane, n: o.n, back, lap, hold, state: 0, at: 0 };
      this.tiles.push(t);
      if (this.L.pairs && !hold && (o.row - S.up + S.bar) % S.bar === 0 && this.rand() < this.L.pairs) { let l = (lane + 2) % LANES; if (this.rand() < 0.4) l = LANES - 1 - lane; if (l !== lane) this.tiles.push({ ...t, lane: l, n: o.n - 12, back: [], hold: false, twin: true }); }
    });
  }
  fillSprint() { const N = this.song.notes; for (let i = 0; i < SPRINT; i++) { const o = N[i % N.length]; this.tiles.push({ row: i, len: 1, full: o.len, lane: this.pickLane(o.n), n: o.n, back: i % 4 ? [] : this.song.low.filter((b) => b.row <= o.row).slice(-1).map((b) => ({ at: 0, len: 2, notes: b.notes })), lap: 0, hold: false, state: 0, at: 0 }); } }
  // Rows a second. It creeps up all through a lap, and each lap starts a little faster than the last.
  get speed() { const f = Math.max(0, this.pos / this.song.rows); return this.song.pace * this.L.speed * (this.mode === 'practice' ? 1 : 1 + Math.min(f, 3) * 0.13 + Math.max(0, f - 3) * 0.17); }
  get stars() { return Math.min(3, this.lap); }
  get crowns() { return Math.max(0, Math.min(3, this.lap - 3)); }
  get through() { return this.mode === 'sprint' ? this.next / SPRINT : (Math.max(0, (this.tiles[this.next]?.row ?? 0)) % this.song.rows) / this.song.rows; }
  time() { return this.t + this.penalty; }

  tap(lane) {
    if (this.over || !(lane >= 0 && lane < LANES)) return null;
    const first = this.tiles[this.next]; if (!first) return null;
    if (this.grace > 0 && first.lane !== lane) return null;
    // Any untapped tile in the lowest row counts, so pairs can be tapped in either order.
    let hit = null; for (let i = this.next; i < this.tiles.length && this.tiles[i].row === first.row; i++) if (!this.tiles[i].state && this.tiles[i].lane === lane) hit = this.tiles[i];
    const top = this.mode === 'sprint' ? 99 : 4.6;
    if (!hit || hit.row - this.pos > top) {
      if (!this.started) return null;
      this.ev.push(['wrong', lane, first.row]);
      if (this.L.kind && this.mode !== 'sprint') { this.combo = 0; return null; }
      if (this.mode === 'sprint') { this.penalty += 1; this.slips++; this.grace = 0.15; } else this.slip();
      return null;
    }
    this.started = true; hit.state = 1; hit.at = this.t;
    const off = hit.row - this.pos - LINE, great = this.mode !== 'sprint' && Math.abs(off) < 0.42;
    this.combo++; this.best = Math.max(this.best, this.combo); this.hits++; if (great) this.perfect++;
    if (this.mode !== 'sprint') this.score += (great ? 2 : 1) + (this.combo % 50 === 0 ? 10 : 0);
    if (hit.hold) hit.held = true;
    this.ev.push(['hit', hit, great]); this.move();
    return hit;
  }
  lift(lane) { for (let i = Math.max(0, this.next - 6); i < this.tiles.length && this.tiles[i].row - this.pos < 6; i++) { const t = this.tiles[i]; if (t.held && t.lane === lane) this.endHold(t, false); } }
  endHold(t, all) { t.held = false; t.done = true; const k = all ? t.len : Math.max(0, Math.min(t.len, this.heldFor(t))); this.score += Math.floor(k); this.ev.push([all ? 'held' : 'let', t]); }
  heldFor(t) { return this.pos + LINE - t.row; }   // how much of a long tile has passed the line
  slip() { this.slips++; this.combo = 0; this.grace = 0.45; if (this.mode !== 'song') return; if (--this.lives <= 0) this.finish('slip'); else this.ev.push(['life', this.lives]); }
  finish(why) { if (this.over) return; this.over = true; this.why = why; this.ev.push(['over', why]); }
  move() {
    while (this.next < this.tiles.length && this.tiles[this.next].state) this.next++;
    if (this.mode === 'sprint') { if (this.next >= SPRINT) this.finish('done'); return; }
    const lap = this.tiles[this.next]?.lap ?? this.made;
    if (lap > this.lap) { this.lap = lap; this.ev.push(['lap', lap]); }
    while (this.made < this.lap + 2) this.addLap();
    if (this.next > 400) { this.tiles.splice(0, 300); this.next -= 300; }
  }
  step(dt) {
    if (this.over || !this.started) return;
    this.t += dt; if (this.grace > 0) this.grace -= dt;
    if (this.mode === 'sprint') { this.pos += (this.next - 1.2 - this.pos) * Math.min(1, dt * 22); return; }
    this.pos += this.speed * dt * (this.grace > 0.2 ? 0.45 : 1);
    for (let i = Math.max(0, this.next - 8); i < this.tiles.length; i++) {
      const t = this.tiles[i]; if (t.row - this.pos > 6) break;
      if (t.held && this.heldFor(t) >= t.len) this.endHold(t, true);
      else if (!t.state && t.row + Math.min(1, t.len) - this.pos < 0) { t.state = 2; this.ev.push(['missed', t]); this.slip(); if (this.over) return; }
    }
    this.move();
  }
}
