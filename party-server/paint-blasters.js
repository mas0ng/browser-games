import { PartyRoom } from "./room.js";
import * as G from "../paint-blasters/engine.js";

// Paint Blasters. Bot matches run in the browser; a party's match runs here. Each page moves its own
// player and reports its shots, and the shared engine checks both before anything counts.
export class PaintRoom extends PartyRoom {
  get size() { return G.MAX; }
  get tickMs() { return 33; }
  cleanOpts(o) { return G.cleanOpts(o); }
  begin() {
    this.opts.size = Math.max(this.opts.size, this.people.size);
    this.sim = new G.Sim(this.opts); this.botId = 1000; this.acc = Date.now(); this.odd = 0; this.pend = [];
    for (const p of this.people.values()) this.sim.add(p.id, p.name, p.team, { look: p.look });
    this.sim.fillBots(() => this.botId++);
    this.roster();
  }
  roster() { this.all({ t: "roster", opts: { ...this.opts, map: this.sim.map.name }, people: this.sim.roster(), s: this.sim.snap() }); }
  joined(me) {
    const sim = this.sim, bots = sim.players.filter((p) => p.bot), n = (t) => sim.players.filter((p) => p.team === t && !p.bot).length;
    const old = bots.find((p) => p.team === (n(0) <= n(1) ? 0 : 1)) || bots[0];
    if (old) { me.team = old.team; sim.remove(old.id); }
    const c = sim.add(me.id, me.name, me.team, { look: me.look });
    if (old) { c.splats = old.splats; c.step = old.step; if (this.opts.mode === "ladder") c.gun = old.gun; }
    this.roster();
  }
  gone(p) {
    const old = this.sim.get(p.id); this.sim.remove(p.id);
    if (!this.people.size) return;
    if (old && this.sim.players.length < this.opts.size && !this.sim.over) this.sim.fillBots(() => this.botId++);
    this.roster();
  }
  play(me, m) {
    const s = this.sim;
    if (m.t === "m") s.move(me.id, m);
    else if (m.t === "f") s.fire(me.id, m);
    else if (m.t === "r") s.reload(me.id);
    else if (m.t === "w" && Number.isInteger(m.v)) s.swap(me.id, m.v);
    else if (m.t === "u") s.up(me.id);
    else if (m.t === "k" && Number.isInteger(m.v) && m.v >= 0 && m.v < 1e6) { me.look = m.v; s.kit(me.id, m.v); }
  }
  tick() {
    const s = this.sim, now = Date.now(); let n = Math.min(5, Math.floor((now - this.acc) / (1000 * G.TICK)));
    this.acc = Math.max(this.acc + n * 1000 * G.TICK, now - 200);
    while (n-- > 0) s.step();
    this.pend.push(...s.ev.splice(0));
    // Positions go out 15 times a second; anything that happened goes with them.
    if ((this.odd ^= 1) && !s.over) return;
    const e = this.pend; this.pend = [];
    this.all({ t: "s", s: s.snap(), e });
    if (e.some((x) => x[0] === "splat" || x[0] === "over")) this.all({ t: "stats", people: s.roster() });
    if (s.over) { clearInterval(this.loop); this.loop = 0; }
  }
}
