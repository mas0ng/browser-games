import { DurableObject } from "cloudflare:workers";
import { makeThrottle } from "./limits.js";

// One party. Subclasses fill in: size, tickMs, cleanOpts(o), begin(), tick(), play(me, m), joined(me), gone(me).
export class PartyRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.allow = makeThrottle(260, 5000); this.reset(); }
  reset() {
    clearInterval(this.loop);
    this.loop = 0; this.code = ""; this.people = new Map(); this.nextId = 1; this.hostId = 0; this.sim = null; this.opts = this.cleanOpts({});
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.searchParams.get("create") === "1") {
      if (this.code) return new Response("Taken", { status: 409 });
      this.code = url.searchParams.get("code") || "";
    } else if (!this.code) return new Response("No party with that code", { status: 404 });
    let name = url.searchParams.get("name") || "Player";
    if (this.people.size >= this.size) return new Response("Full", { status: 409 });
    { const taken = new Set([...this.people.values()].map((p) => p.name)); let n = name, i = 2; while (taken.has(n)) n = name.slice(0, 14) + " " + i++; name = n; }
    const pair = new WebSocketPair(), ws = pair[1];
    ws.accept();
    const me = { id: this.nextId++, name, ws, team: 0, look: 0 };
    me.team = this.smallTeam();
    if (!this.hostId) this.hostId = me.id;
    this.people.set(ws, me);
    ws.addEventListener("message", (e) => this.onMessage(me, e.data));
    ws.addEventListener("close", () => this.leave(me));
    ws.addEventListener("error", () => this.leave(me));
    this.send(me, { t: "hello", you: me.id, code: this.code, host: this.hostId });
    if (this.sim) this.joined(me);
    this.sendLobby();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  send(p, m) { try { p.ws.send(typeof m === "string" ? m : JSON.stringify(m)); } catch {} }
  all(m) { const s = JSON.stringify(m); for (const p of this.people.values()) this.send(p, s); }
  count(team) { let n = 0; for (const p of this.people.values()) if (p.team === team) n++; return n; }
  smallTeam() { return this.count(0) <= this.count(1) ? 0 : 1; }
  sendLobby() {
    this.all({ t: "lobby", started: !!this.sim, host: this.hostId, opts: this.opts, players: [...this.people.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, look: p.look })) });
  }
  run() { clearInterval(this.loop); this.loop = setInterval(() => { try { this.tick(); } catch (e) { console.error(e); this.toLobby(); } }, this.tickMs); }
  toLobby() { clearInterval(this.loop); this.loop = 0; this.sim = null; this.sendLobby(); }
  onMessage(me, raw) {
    if (!this.allow(me.ws)) return this.drop(me, 4008);
    if (typeof raw !== "string" || raw.length > 700) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const boss = me.id === this.hostId;
    if (m.t === "team" && !this.sim) {
      const other = 1 - me.team;
      if (this.count(other) < this.size / 2) { me.team = other; this.sendLobby(); }
    } else if (m.t === "look" && Number.isInteger(m.v) && m.v >= 0 && m.v < 1e6) { if (me.look !== m.v) { me.look = m.v; if (!this.sim) this.sendLobby(); } }
    else if (m.t === "opts" && boss && !this.sim) { this.opts = this.cleanOpts(m.opts || {}); this.sendLobby(); }
    else if (m.t === "start" && boss && !this.sim) { this.begin(); this.sendLobby(); this.run(); }
    else if (m.t === "lobby" && boss && this.sim?.over) this.toLobby();
    else if (m.t === "kick" && boss && m.id !== me.id) { for (const p of [...this.people.values()]) if (p.id === m.id) this.drop(p, 4001); }
    else if (this.sim) this.play(me, m);
  }
  drop(p, code) { try { p.ws.close(code, "bye"); } catch {} this.leave(p); }
  leave(p) {
    if (!this.people.delete(p.ws)) return;
    if (this.sim) this.gone(p);
    if (!this.people.size) { this.reset(); return; }
    if (p.id === this.hostId) this.hostId = this.people.values().next().value.id;
    this.sendLobby();
  }
}
