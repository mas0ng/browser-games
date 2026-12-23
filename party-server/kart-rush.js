import { PartyRoom } from "./room.js";
import * as G from "../kart-rush/engine.js";

// Kart Rush. Races against bots run in the browser; a party's race runs here, and each page guesses
// ahead with the same engine so steering feels instant. The server's version always wins.
export class KartsRoom extends PartyRoom {
  get size() { return G.MAX; }
  get tickMs() { return 50; }                      // three physics steps, then one update
  cleanOpts(o) { return G.cleanOpts(o); }
  begin() {
    this.sim = new G.Sim(this.opts); this.botId = 1000;
    for (const p of this.people.values()) this.sim.add(p.id, p.name, { look: p.look });
    this.sim.fillBots(() => this.botId++);
    this.sim.grid(); this.acc = Date.now(); this.ended = false;
    this.roster();
  }
  roster() { this.all({ t: "roster", opts: this.sim.opts, karts: this.sim.roster(), s: this.sim.snap() }); }
  joined(me) {
    // Someone arriving mid-race takes over the bot that is furthest back.
    const seat = this.sim.rank().filter((k) => k.bot && !k.fin).at(-1);
    if (seat) { Object.assign(seat, { id: me.id, name: me.name, bot: false, look: me.look, inp: 0, q: [], ack: 0, ai: null }); }
    else if (this.sim.karts.length < G.MAX) this.sim.spot(this.sim.add(me.id, me.name, { look: me.look }), G.MAX - 1);
    this.roster();
  }
  gone(p) {
    const k = this.sim.car(p.id);
    if (!k) return;
    if (this.opts.bots) { k.bot = true; k.id = this.botId++; k.inp = 0; k.q = []; k.ai = null; } else this.sim.remove(p.id);
    if (this.people.size) this.roster();
  }
  play(me, m) {
    const k = this.sim.car(me.id);
    if (m.t !== "i" || !k || !Array.isArray(m.k) || m.k.length > 40 || !Number.isInteger(m.n)) return;
    // m.n is the number of the last input in the list; older ones already queued are skipped.
    m.k.forEach((v, i) => {
      const n = m.n - m.k.length + 1 + i;
      if (Number.isInteger(v) && v >= 0 && v < 128 && n > (k.q.length ? k.q.at(-1)[0] : k.ack)) k.q.push([n, v]);
    });
    if (k.q.length > 60) k.q.splice(0, k.q.length - 60);
  }
  tick() {
    const sim = this.sim, now = Date.now(), ev = [];
    let steps = Math.min(9, Math.floor((now - this.acc) / (1000 / G.TPS)));
    this.acc = Math.max(this.acc + steps * 1000 / G.TPS, now - 200);
    for (; steps > 0; steps--) {
      for (const k of sim.karts) {
        if (k.bot || k.fin) { if (k.q.length) { k.ack = k.q.at(-1)[0]; k.q = []; } continue; }
        // Play inputs in order, catching up quietly when a burst arrives late, without losing an item press.
        const take = k.q.length > 9 ? 2 : k.q.length ? 1 : 0; let press = 0;
        for (let i = 0; i < take; i++) { const q = k.q.shift(); k.ack = q[0]; k.inp = q[1]; press |= q[1] & G.K.I; }
        k.inp |= press;
      }
      sim.step();
      ev.push(...sim.ev.splice(0));
    }
    this.all({ t: "s", s: sim.snap(), e: ev });
    if (ev.some((e) => e[0] === "finish" || e[0] === "over")) this.all({ t: "stats", karts: sim.roster() });
    if (sim.over && !this.ended) { this.ended = true; clearInterval(this.loop); this.loop = 0; }
  }
}
