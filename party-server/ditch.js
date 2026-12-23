import { DurableObject } from "cloudflare:workers";
import { makeThrottle } from "./limits.js";
import * as E from "../ditch/engine.js";

const TURN_MS = 25000;
const allowMessage = makeThrottle(40, 3000);

// One party: a lobby, then rounds. People who leave mid-round are replaced by a bot, and people who join
// mid-round take over a bot's cards if there is one (or watch until the next match).
export class DitchRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.reset();
  }
  reset() {
    clearTimeout(this.timer); clearTimeout(this.turnTimer);
    this.code = ""; this.people = new Map(); this.nextId = 1; this.hostId = 0;
    this.bots = 0; this.opts = E.cleanOpts(); this.st = null; this.timer = 0; this.turnTimer = 0; this.turnKey = ""; this.deadline = 0;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.searchParams.get("create") === "1") {
      if (this.code) return new Response("Taken", { status: 409 });
      this.code = url.searchParams.get("code") || "";
    } else if (!this.code) return new Response("No party with that code", { status: 404 });
    let name = url.searchParams.get("name") || "Player";
    if (this.people.size >= E.MAX_SEATS) return new Response("Full", { status: 409 });
    { const taken = new Set([...this.people.values()].map((p) => p.name)); let n = name, i = 2; while (taken.has(n)) n = name.slice(0, 14) + " " + i++; name = n; }
    const pair = new WebSocketPair(), ws = pair[1];
    ws.accept();
    const me = { id: this.nextId++, name, ws };
    if (!this.hostId) this.hostId = me.id;
    this.people.set(ws, me);
    ws.addEventListener("message", (e) => this.onMessage(me, e.data));
    ws.addEventListener("close", () => this.leave(me));
    ws.addEventListener("error", () => this.leave(me));
    this.send(me, { t: "hello", you: me.id, code: this.code, host: this.hostId });
    if (this.st) {
      const seat = this.st.seats.find((s) => s.bot);
      if (seat) { seat.id = me.id; seat.name = name; seat.bot = false; }
    }
    this.fitBots();
    this.sendLobby();
    if (this.st) { this.state([]); this.schedule(); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  send(p, m) { try { p.ws.send(JSON.stringify(m)); } catch {} }
  fitBots() { this.bots = Math.max(0, Math.min(this.bots, E.MAX_SEATS - this.people.size)); }
  sendLobby() {
    const m = { t: "lobby", started: !!this.st, host: this.hostId, bots: this.bots, opts: this.opts, players: [...this.people.values()].map((p) => ({ id: p.id, name: p.name })) };
    for (const p of this.people.values()) this.send(p, m);
  }
  state(ev, fresh = false) {
    this.clock();
    const left = Math.max(0, this.deadline - Date.now());
    for (const p of this.people.values()) {
      const seat = this.st.seats.findIndex((s) => s.id === p.id && !s.bot);
      this.send(p, { t: "state", fresh, left, ev: E.eventsFor(ev, seat), view: E.view(this.st, seat) });
    }
  }
  // Restarts the turn timer whenever the turn moves on, or a card was picked up and may still be played.
  clock() {
    const st = this.st, key = st.over ? "over" : `${st.round}:${st.turns}:${st.turn}:${st.pile.length}:${st.drawn ? 1 : 0}`;
    if (key === this.turnKey) return;
    this.turnKey = key;
    clearTimeout(this.turnTimer);
    if (st.over) return;
    this.deadline = Date.now() + TURN_MS;
    this.turnTimer = setTimeout(() => {
      if (this.st && !this.st.over && !this.st.seats[this.st.turn].bot) this.act(this.st.turn, E.timeout(this.st));
    }, TURN_MS + 800);
  }
  act(seat, a) {
    const ev = E.act(this.st, seat, a);
    if (!ev) return false;
    this.state(ev);
    this.schedule();
    return true;
  }
  schedule() {
    clearTimeout(this.timer);
    if (!this.st || this.st.over) return;
    const plan = E.botPlan(this.st), seq = this.st.seq;
    // Slightly slower than in a bot match, so everyone's screen has finished moving cards.
    if (plan) this.timer = setTimeout(() => { if (this.st && this.st.seq === seq) this.act(plan.seat, plan.a); }, plan.wait + 450);
  }
  begin() {
    const used = new Set([...this.people.values()].map((p) => p.name)), names = E.shuffle(E.BOT_NAMES.filter((n) => !used.has(n)));
    const seats = [...this.people.values()].map((p) => ({ id: p.id, name: p.name }));
    for (let i = 0; i < this.bots && seats.length < E.MAX_SEATS; i++) seats.push({ id: -1 - i, name: names[i], bot: true, level: "normal" });
    if (seats.length < E.MIN_SEATS) return;
    this.st = E.newMatch(seats, this.opts);
    this.turnKey = "";
    this.sendLobby();
    this.state([], true);
    this.schedule();
  }

  onMessage(me, raw) {
    if (!allowMessage(me.ws)) return this.drop(me, 4008);
    if (typeof raw !== "string" || raw.length > 600) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const boss = me.id === this.hostId;
    if (m.t === "do" && this.st) {
      const seat = this.st.seats.findIndex((s) => s.id === me.id && !s.bot);
      if (seat < 0 || !this.act(seat, m.a)) this.send(me, { t: "no" });
    } else if (m.t === "emote" && Number.isInteger(m.e) && m.e >= 0 && m.e < 6) {
      const now = Date.now();
      if (now - (me.emoted || 0) < 700) return;
      me.emoted = now;
      for (const p of this.people.values()) this.send(p, { t: "emote", id: me.id, e: m.e });
    } else if (!boss) return;
    else if (m.t === "opts" && !this.st) {
      this.opts = E.cleanOpts(m.opts || {});
      this.bots = Number.isInteger(m.bots) ? m.bots : this.bots;
      this.fitBots(); this.sendLobby();
    } else if (m.t === "start" && !this.st) this.begin();
    else if (m.t === "next" && this.st?.over) {
      if (this.st.champion < 0) { E.newRound(this.st); this.turnKey = ""; this.state([], true); this.schedule(); }
      else { this.st = null; this.turnKey = ""; clearTimeout(this.turnTimer); this.sendLobby(); }   // back to the lobby, so late joiners get a seat
    } else if (m.t === "kick" && m.id !== me.id) {
      for (const p of [...this.people.values()]) if (p.id === m.id) this.drop(p, 4001);
    }
  }

  drop(p, code) { try { p.ws.close(code, "bye"); } catch {} this.leave(p); }
  leave(p) {
    if (!this.people.delete(p.ws)) return;
    const seat = this.st?.seats.find((s) => s.id === p.id && !s.bot);
    if (seat) { seat.bot = true; seat.id = -100 - p.id; }
    if (!this.people.size) { this.reset(); return; }
    if (p.id === this.hostId) this.hostId = this.people.values().next().value.id;
    this.sendLobby();
    if (this.st) { this.state([]); this.schedule(); }
  }
}
