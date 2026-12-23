// The replay after you are splatted: a slowed look through the other painter's eyes, then the camera chases the final
// paint through the air until it lands on you. It is built only from what this device already saw, so nothing is sent.
import { clamp, lerp } from '../shared/kit.js';
import * as G from './engine.js';

const { GUNS } = G, KEEP = 6, LEAD = 1.15, POV = 1.7, END = 1.05;
const turn = (a, b, k) => { let d = (b - a) % 6.28318; if (d > 3.14159) d -= 6.28318; if (d < -3.14159) d += 6.28318; return a + d * k; };
const smooth = (k) => k * k * (3 - 2 * k), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function createReplay(view, snd) {
  let frames = [], shots = [], cue = null, F = null;
  const cam = view.camera;
  // Where someone was at a moment. Never blends into or out of being splatted, or across a respawn.
  function at(list, id, c) {
    let i = list.length - 1; while (i > 0 && list[i].c > c) i--;
    const A = list[i], a = A?.p.get(id), B = list[i + 1], b = B?.p.get(id); if (!a) return null; if (!b || b.dead || a.dead || Math.hypot(a.x - b.x, a.z - b.z) > 4) return a;
    const k = clamp((c - A.c) / (B.c - A.c || 1), 0, 1); return { ...a, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: turn(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k) };
  }
  // The paint on the floor waits for the replayed shot to land.
  const splash = (q) => { if (q?.splash) { q.splash(); q.splash = null; } };
  function stop() { splash(F); splash(cue); if (F) { view.film(false); view.ball(null); view.placePerson('ghost', { dead: true }, 0); } F = cue = null; }
  function begin() {
    const q = cue; const list = frames.slice(), s = q.shot, from = s.c, last = at(list, q.me, q.c - 0.02), eye = at(list, q.by, from + q.lag); if (!last || !eye || eye.dead || last.dead) { stop(); return; } cue = null;
    const hit = s.lob ? q.boom : [last.x, last.y + (q.head ? 1.6 : 1.1) - (last.low ? 0.42 : 0), last.z], far = len(sub(hit, s.o));
    F = { ...q, list, from, hit, start: Math.max(from - LEAD, list[0].c + 0.05), fly: s.lob ? clamp((q.c - from) * 1.6, 0.9, 1.8) : clamp(0.8 + far / 22, 0.9, 1.6), t: 0, c: 0, step: 0, low: eye.low ? 1 : 0, look: null, pos: null, tip: null };
    F.c = F.start; view.film(true);
  }
  // Everyone as they were at time c. The splatted player is drawn as a stand-in.
  function people(c, dt, gone) {
    for (const id of view.folk.keys()) { if (id === 'ghost') continue; const s = at(F.list, id, c + F.lag); view.placePerson(id, !s || s.dead || (id === F.by && (F.step === 0 || Math.hypot(cam.position.x - s.x, cam.position.z - s.z) < 1.9)) ? { dead: true } : s, dt); }
    const m = at(F.list, F.me, Math.min(c, F.end - 0.02)); view.placePerson('ghost', !m || gone ? { dead: true } : m, dt);
  }
  function fire(s) {
    const d = G.aimDir(s.a, s.b), h = G.cast(F.map, s.o, d, 60), l = Math.min(h.t, 60), p = [s.o[0] + d[0] * l, s.o[1] + d[1] * l, s.o[2] + d[2] * l];
    if (!s.lob) view.tracer(s.by === F.by ? view.tip() : view.muzzle(s.by === F.me ? 'ghost' : s.by) || s.o, p, s.col, () => view.fx.burst(...p, 3, 3, { col: s.col, size: 0.1, life: 0.3, grav: 9 }));
    if (s.by === F.by) { view.recoil(0.4); snd.fire(s.w, 0.35); }
  }
  const path = (u) => {
    const s = F.shot; if (!s.lob) return [0, 1, 2].map((i) => lerp(F.tip[i], F.hit[i], u));
    // A blob follows the curve it really took, nudged so that it ends exactly where it burst.
    const T = Math.max(0.01, F.end - F.from), t = T * u, f = GUNS[s.w].fall, e = (q) => [s.p[0] + s.v[0] * q, s.p[1] + s.v[1] * q - f * q * q / 2, s.p[2] + s.v[2] * q], a = e(t), z = e(T), k = Math.max(0, 1 - u * 6);
    return [0, 1, 2].map((i) => lerp(a[i] + (F.hit[i] - z[i]) * u, F.tip[i], k));
  };
  function lens(f) { if (Math.abs(cam.fov - f) > 0.05) { cam.fov = f; cam.updateProjectionMatrix(); } }
  return {
    get on() { return !!F; }, get pov() { return !!F && F.step === 0; }, stop,
    reset() { cue = null; if (F) F.splash = null; stop(); frames = []; shots = []; },
    note(c, seen, id, mine) {
      if (frames.length && c - frames.at(-1).c < 0.03) return; const p = new Map(seen); p.set(id, mine); frames.push({ c, p });
      while (frames.length && c - frames[0].c > KEEP) frames.shift(); while (shots.length && c - shots[0].c > KEEP) shots.shift();
    },
    shot(s) { shots.push(s); }, last(by) { return shots.findLast((s) => s.by === by && !s.lob); },
    // q: when, who did it, who you are, blaster, head, colour, map, and for a blob its number and where it burst
    cue(q) {
      stop(); let s = null; for (let i = shots.length - 1; i >= 0 && !s; i--) { const x = shots[i]; if (x.by === q.by && x.w === q.w && (q.blob === undefined ? !x.lob && q.c - x.c < 0.4 : x.lob === q.blob)) s = x; }
      if (s) cue = { ...q, shot: s, end: q.c }; return !!s;
    },
    // Moves the replay on. Returns how much of the frame's time the world should use, or -1 when no replay is showing.
    step(dt, clock) {
      if (cue && clock > cue.c + 0.55) begin(); if (!F) return -1;
      F.t += dt; const was = F.c, s = F.shot; let used = 0;
      if (F.step === 0) {
        const u = clamp(F.t / POV, 0, 1); F.c = lerp(F.start, F.from, 1 - (1 - u) ** 1.7); used = F.c - was;
        const e = at(F.list, F.by, F.c + F.lag); if (!e) { stop(); return -1; }
        for (const x of shots) if (x !== s && x.c > was && x.c <= F.c) fire(x);
        const k = smooth(clamp((u - 0.45) / 0.5, 0, 1)); F.low = lerp(F.low, e.low ? 1 : 0, 1 - Math.exp(-dt * 12));
        const yaw = turn(e.yaw, s.a, k), pitch = lerp(e.pitch, s.b, k), sp = used > 0 ? Math.hypot(e.x - (F.ex ?? e.x), e.z - (F.ez ?? e.z)) / used : 0; F.ex = e.x; F.ez = e.z;
        lens(lerp(F.fov, GUNS[s.w].zoom ? 34 : F.fov * 0.86, k)); cam.position.set(e.x, e.y + lerp(G.EYE, G.LOW, F.low), e.z); cam.rotation.set(pitch, -yaw, 0);
        view.hold(s.w, F.col); view.hands(used, { show: true, base: F.fov, run: false, speed: Math.min(sp, 10), ground: true, zoom: 0, turn: 0, reload: 0 }); people(F.c, used, false);
        if (u >= 1) { F.tip = view.tip(); F.step = 1; F.t = 0; F.eye = [cam.position.x, cam.position.y, cam.position.z]; F.f0 = cam.fov; F.aim = G.aimDir(yaw, pitch); view.recoil(1); snd.fire(s.w, 0.6); }
      } else if (F.step === 1) {
        const u = clamp(F.t / F.fly, 0, 1), k = s.lob ? u : 1 - (1 - u) ** 1.5; F.c = lerp(F.from, F.end - 0.02, s.lob ? k : u); used = Math.max(0, F.c - was);
        const p = path(k), n = path(Math.min(1, k + 0.02)), o = path(Math.max(0, k - 0.02)), d = norm(sub(n, o)); people(F.c, used, false);
        const g = at(F.list, F.me, Math.min(F.c, F.end - 0.02)), chest = [g.x, g.y + 1.05 - (g.low ? 0.4 : 0), g.z];
        // Behind the paint and a little to one side, closer in if there is a wall there.
        const want = [-d[0] * 1.75 - d[2] * 0.35, 0.42 - d[1] * 0.9, -d[2] * 1.75 + d[0] * 0.35], wl = len(want), w = norm(want), back = Math.max(0.35, Math.min(wl, G.cast(F.map, p, w, wl + 0.3).t - 0.2)), b = smooth(clamp(u / 0.22, 0, 1));
        const c = [0, 1, 2].map((i) => lerp(F.eye[i], p[i] + w[i] * back, b)); c[1] = Math.max(c[1], G.height(F.map, c[0], c[2]) + 0.15); F.pos = c;
        const m = smooth(clamp((u - 0.1) / 0.7, 0, 1)); F.look = [0, 1, 2].map((i) => lerp(lerp(F.eye[i] + F.aim[i] * 6, p[i] + d[i] * 4, b), chest[i], m));
        lens(lerp(F.f0, 58, b)); cam.position.set(...c); cam.lookAt(...F.look); view.hands(dt, { show: u < 0.1, base: F.fov, run: false, speed: 0, ground: true, zoom: 0, turn: 0, reload: 0 });
        view.ball(p, d, F.col, s.lob ? 0.2 : GUNS[s.w].zoom ? 0.12 : 0.15); used = Math.max(used, dt * 0.3);
        if ((F.drip = (F.drip || 0) + dt) > 0.022) { F.drip = 0; view.fx.add(p[0] - d[0] * 0.2, p[1] - d[1] * 0.2, p[2] - d[2] * 0.2, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, { size: 0.1, life: 0.22, col: F.col, grav: 3 }); }
        if (u >= 1) {
          F.step = 2; F.t = 0; splash(F); view.ball(null); const lite = view.S.lite; view.fx.burst(chest[0], chest[1], chest[2], lite ? 40 : 110, 5.5, { col: [F.col, F.col, F.col, '#ffffff'], size: 0.13, life: 1, grav: 10, up: 1.4 });
          if (s.lob) view.fx.burst(...p, lite ? 16 : 40, 7, { col: [F.col, F.col, '#ffffff'], size: 0.14, life: 0.7, grav: 12, up: 2 }); snd.boom(0.45); F.chest = chest; const out = norm(sub(F.pos, chest)); F.back = Math.max(0, Math.min(1.5, G.cast(F.map, F.pos, out, 1.8).t - 0.25)); F.out = out;
        }
      } else {
        const k = smooth(clamp(F.t / END, 0, 1)); people(F.end - 0.02, 0, true); used = dt * 0.4;
        const e = 1 - (1 - k) ** 2; cam.position.set(F.pos[0] + F.out[0] * F.back * e, F.pos[1] + Math.max(0, F.out[1]) * F.back * e + k * 0.2, F.pos[2] + F.out[2] * F.back * e); cam.lookAt(...[0, 1, 2].map((i) => lerp(F.look[i], F.chest[i], k))); lens(lerp(58, 52, k)); view.hands(dt, { show: false });
        if (F.t >= END) { stop(); return -1; }
      }
      return used;
    }
  };
}
