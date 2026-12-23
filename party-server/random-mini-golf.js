import { DurableObject } from "cloudflare:workers";
import { makeThrottle } from "./limits.js";
import { HOLES, getHole } from "../random-mini-golf/course.js";
import { simulate, cleanShot, TICK, MAX_STROKES } from "../random-mini-golf/physics.js";

// The server plays every shot itself, so a changed page can't fake a result.
const SEATS = 6, LOBBY_MS = 30 * 60_000, OVER_MS = 10 * 60_000, HOLE_MS = 150_000, BREAK_MS = 6000, LEAD_MS = 1500;
const allowMessage = makeThrottle(30, 10_000);

// One party of up to six. Everyone plays each hole at the same time; balls pass through each other.
export class GolfRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.s = null;
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get("s")) || null; });
  }
  save() { return this.ctx.storage.put("s", this.s); }
  send(ws, data) { try { ws.send(JSON.stringify(data)); } catch {} }
  sockets() { return this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()); }
  seatOf(tok) { return this.s.seats.find((p) => p.tok === tok); }
  view(tok) {
    const s = this.s, me = this.seatOf(tok);
    return { t: "state", code: s.code, phase: s.phase, you: me ? me.col : -1, host: s.host === tok, holes: s.holes, hi: s.hi,
      holeStart: s.holeStart, now: Date.now(), deadline: s.deadline, round: s.round,
      players: s.seats.map((p) => ({ col: p.col, host: p.tok === s.host, strokes: p.strokes, done: p.done, x: p.x, z: p.z, card: p.card, skin: p.skin || 0 })) };
  }
  broadcast(extra) {
    for (const ws of this.sockets()) {
      const tok = ws.deserializeAttachment().tok;
      if (extra) this.send(ws, extra);
      this.send(ws, this.view(tok));
    }
  }
  async wake(at) { this.s.deadline = at; await this.ctx.storage.setAlarm(at); }
  async close() {
    for (const ws of this.ctx.getWebSockets()) { ws.serializeAttachment(null); try { ws.close(1000, "closed"); } catch {} }
    this.s = null;
    await this.ctx.storage.deleteAll();
  }
  async beginHole(hi) {
    const s = this.s, P = getHole(s.holes[hi]);
    s.phase = "hole"; s.hi = hi; s.holeStart = Date.now() + LEAD_MS;
    for (const p of s.seats) { p.strokes = 0; p.done = false; p.x = P.start.x; p.z = P.start.z; p.busy = s.holeStart; }
    await this.wake(s.holeStart + HOLE_MS);
  }
  // Everyone still playing when time runs out takes two more strokes (up to the limit).
  async endHole() {
    const s = this.s;
    for (const p of s.seats) {
      if (!p.done) { p.strokes = Math.min(MAX_STROKES, p.strokes + 2); p.done = true; }
      p.card[s.hi] = p.strokes;
    }
    s.phase = "break";
    const settle = Math.max(Date.now(), ...s.seats.map((p) => p.busy || 0));
    await this.wake(settle + BREAK_MS);
  }
  async leave(tok) {
    const s = this.s;
    if (!s) return;
    const i = s.seats.findIndex((p) => p.tok === tok);
    if (i < 0) return;
    s.seats.splice(i, 1);
    if (!s.seats.length || !this.sockets().length) return this.close();
    if (s.host === tok) s.host = s.seats[0].tok;
    if (s.phase === "hole" && s.seats.every((p) => p.done)) await this.endHole();
    await this.save();
    this.broadcast();
  }

  async fetch(req) {
    const url = new URL(req.url), tok = url.searchParams.get("token");
    if (url.searchParams.get("create") === "1") {
      if (this.s) return new Response("busy", { status: 409 });
      this.s = { code: url.searchParams.get("code"), phase: "lobby", host: tok, seats: [], holes: [], hi: 0, holeStart: 0, deadline: 0, round: 0 };
      await this.wake(Date.now() + LOBBY_MS);
    } else {
      const s = this.s;
      if (!s || s.phase !== "lobby" || s.seats.length >= SEATS || this.seatOf(tok) || !this.sockets().length) return new Response("Room not found", { status: 404 });
    }
    const used = new Set(this.s.seats.map((p) => p.col));
    let col = 0;
    while (used.has(col)) col++;
    this.s.seats.push({ tok, col, strokes: 0, done: false, x: 0, z: 0, busy: 0, card: [] });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ tok });
    await this.save();
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const s = this.s, at = ws.deserializeAttachment();
    if (!s || !at || typeof raw !== "string" || raw.length > 300 || !allowMessage(ws)) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const me = this.seatOf(at.tok), host = s.host === at.tok;
    if (!me || !m || typeof m !== "object") return;
    if (m.t === "leave") {
      ws.serializeAttachment(null);
      try { ws.close(1000, "left"); } catch {}
      return this.leave(at.tok);
    }
    if (m.t === "kick" && host && Number.isInteger(m.c)) {
      const target = s.seats.find((p) => p.col === m.c && p.tok !== at.tok);
      if (!target) return;
      for (const x of this.sockets()) {
        if (x.deserializeAttachment().tok !== target.tok) continue;
        this.send(x, { t: "kicked" });
        x.serializeAttachment(null);
        try { x.close(1000, "kicked"); } catch {}
      }
      return this.leave(target.tok);
    }
    if (m.t === "emote") {
      if (Number.isInteger(m.e) && m.e >= 0 && m.e < 6) for (const x of this.sockets()) this.send(x, { t: "emote", c: me.col, e: m.e });
      return;
    }
    let extra = null;
    if (m.t === "start" && host && s.phase === "lobby" && s.seats.length >= 2) {
      const n = [3, 6, 9, 18].includes(m.n) ? m.n : 9, pick = HOLES.map((_, i) => i);
      for (let i = pick.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [pick[i], pick[j]] = [pick[j], pick[i]]; }
      s.holes = pick.slice(0, n);
      s.round += 1;
      for (const p of s.seats) p.card = [];
      await this.beginHole(0);
    } else if (m.t === "shot" && s.phase === "hole" && m.h === s.hi && !me.done) {
      const now = Date.now();
      if (now < me.busy - 300) return;
      const shot = cleanShot(m.a, m.p);
      if (!shot || shot[1] < 0.01) return;
      const P = getHole(s.holes[s.hi]), nowTick = Math.floor((now - s.holeStart) * TICK / 1000);
      // The ball is struck at the player's own hole clock, within a short window for network delay.
      const k = Number.isInteger(m.k) && m.k >= 0 && m.k >= nowTick - 360 && m.k <= nowTick + 120 ? m.k : Math.max(0, nowTick);
      const fx = me.x, fz = me.z, r = simulate(P, fx, fz, shot[0], shot[1], k, false);
      me.strokes = Math.min(MAX_STROKES, me.strokes + (r.result === "water" || r.result === "out" ? 2 : 1));
      me.x = r.end.x; me.z = r.end.z;
      me.busy = now + r.ticks * 1000 / TICK;
      if (r.result === "holed" || me.strokes >= MAX_STROKES) me.done = true;
      extra = { t: "shot", c: me.col, h: s.hi, a: shot[0], p: shot[1], k, fx, fz, ex: me.x, ez: me.z, res: r.result, n: me.strokes };
      if (s.seats.every((p) => p.done)) await this.endHole();
    } else if (m.t === "skin" && Number.isInteger(m.v) && m.v >= 0 && m.v < 40 && me.skin !== m.v) {
      me.skin = m.v;
    } else if (m.t === "lobby" && host && s.phase === "over") {
      s.phase = "lobby"; s.holes = []; s.hi = 0;
      for (const p of s.seats) { p.card = []; p.strokes = 0; p.done = false; }
      await this.wake(Date.now() + LOBBY_MS);
    } else return;
    await this.save();
    this.broadcast(extra);
  }
  async webSocketClose(ws) { const at = ws.deserializeAttachment(); if (at && this.s) { ws.serializeAttachment(null); await this.leave(at.tok); } }
  async webSocketError(ws) { const at = ws.deserializeAttachment(); if (at && this.s) { ws.serializeAttachment(null); await this.leave(at.tok); } }
  async alarm() {
    const s = this.s;
    if (!s) return;
    if (s.phase === "hole") await this.endHole();
    else if (s.phase === "break") {
      if (s.hi + 1 < s.holes.length) await this.beginHole(s.hi + 1);
      else { s.phase = "over"; await this.wake(Date.now() + OVER_MS); }
    } else return this.close();
    await this.save();
    this.broadcast();
  }
}
