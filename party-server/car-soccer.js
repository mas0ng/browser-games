import { PartyRoom } from "./room.js";
import * as G from "../car-soccer/engine.js";

// Car Soccer. Matches against bots run in the browser; a party's match runs here, and each page
// guesses ahead with the same engine so driving feels instant. The server's version always wins.
export class CarsRoom extends PartyRoom {
  get size() { return G.MAX_CARS; }
  get tickMs() { return 50; }                      // three physics steps, then one update
  cleanOpts(o) { return G.cleanOpts(o); }
  begin() {
    // Enough places on each side for everyone, whatever size was picked.
    this.opts.size = Math.max(this.opts.size, this.count(0), this.count(1));
    this.sim = new G.Sim(this.opts); this.botId = 1000;
    for (const p of this.people.values()) this.sim.add(p.id, p.name, p.team, { look: p.look });
    this.sim.fillBots(() => this.botId++);
    this.sim.kickoff(); this.acc = Date.now();
    this.roster();
  }
  roster() { this.all({ t: "roster", opts: this.opts, cars: this.sim.roster(), s: this.sim.snap() }); }
  joined(me) {
    const bots = [0, 1].map((t) => this.sim.cars.filter((c) => c.team === t && c.bot).length);
    me.team = this.count(0) - (me.team === 0) <= this.count(1) - (me.team === 1) ? 0 : 1;
    if (!bots[me.team] && bots[1 - me.team] && this.count(1 - me.team) < G.MAX_CARS / 2) me.team = 1 - me.team;
    const seat = this.sim.cars.find((c) => c.team === me.team && c.bot);
    if (seat) { seat.id = me.id; seat.name = me.name; seat.bot = false; seat.look = me.look; seat.inp = 0; seat.q = []; seat.ack = 0; }
    else if (this.sim.cars.length < G.MAX_CARS) { const c = this.sim.add(me.id, me.name, me.team, { look: me.look }); this.sim.spot(c, 2, 0); }
    this.roster();
  }
  gone(p) {
    const c = this.sim.car(p.id);
    if (!c) return;
    if (this.opts.bots) { c.bot = true; c.id = this.botId++; c.inp = 0; } else this.sim.remove(p.id);
    if (this.people.size) this.roster();
  }
  play(me, m) {
    const c = this.sim.car(me.id);
    if (m.t !== "i" || !c || !Array.isArray(m.k) || m.k.length > 40 || !Number.isInteger(m.n)) return;
    // m.n is the number of the last input in the list; older ones already queued are skipped.
    m.k.forEach((k, i) => {
      const n = m.n - m.k.length + 1 + i;
      if (Number.isInteger(k) && k >= 0 && k < 512 && n > (c.q.length ? c.q.at(-1)[0] : c.ack)) c.q.push([n, k]);
    });
    if (c.q.length > 60) c.q.splice(0, c.q.length - 60);
  }
  tick() {
    const sim = this.sim, now = Date.now(), ev = [];
    let steps = Math.min(9, Math.floor((now - this.acc) / (1000 / G.TPS)));
    this.acc = Math.max(this.acc + steps * 1000 / G.TPS, now - 200);
    for (; steps > 0; steps--) {
      for (const c of sim.cars) {
        if (c.bot) continue;
        // Play inputs in order, catching up quietly when a burst arrives late.
        const take = c.q.length > 9 ? 2 : c.q.length ? 1 : 0;
        for (let i = 0; i < take; i++) { const q = c.q.shift(); c.ack = q[0]; c.inp = q[1]; }
      }
      sim.step();
      ev.push(...sim.ev.splice(0));
    }
    this.all({ t: "s", s: sim.snap(), e: ev.map((e) => e.map((x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x))) });
    if (ev.some((e) => e[0] === "goal" || e[0] === "save" || e[0] === "over")) this.all({ t: "stats", cars: sim.roster() });
    if (sim.over && !this.ended) { this.ended = true; clearInterval(this.loop); this.loop = 0; }
  }
  run() { this.ended = false; super.run(); }
}
