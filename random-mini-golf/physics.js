// Random Mini Golf ball physics. Fixed 120 Hz steps and plain arithmetic, so the same shot gives the same result
// on every device and on the party server (which runs this file to decide where each ball ends up).
import { R, CUP_R, WT, SPIN_L, BAR_T, HUB_R, BUMP_R, SLIDE_A, SLIDE_HX, SLIDE_HZ, BOOST, tileAt, tileHeight, groundAt, heightAt, playable, grad, isRamp } from './course.js';

export const TICK = 120, DT = 1 / TICK, MAX_TICKS = TICK * 25, MAX_STROKES = 10;
const G = 7, MAXV = 10, STOP_V = 0.04, HOLE_V = 2.2, BOOST_A = 10, PULL_R = 0.26, PULL_A = 1.3;
const GRASS = [0.55, 0.5], SAND = [2.8, 1.8], ICE = [0.16, 0.1];
// Springs throw the ball straight up without slowing it. A portal sends it out of its twin, still going the same way.
const SPRING_V = 3.1, SPRING_R = 0.3, PORTAL_R = 0.2;
const E_WALL = 0.72, E_BUMP = 1.15, E_BAR = 0.6;
export const SPIN_W = 1.5, SLIDE_W = 1.3;
// Jumps: a fast ball leaves the ground where the floor drops away under it (the top of a ramp, or a crest),
// and pops up if it rolls over the cup too fast to drop in.
// The take-off speed grows with the ball's speed up the ramp, so a full-power hit flies about six tiles.
// Nothing is invisible: a ball flying higher than a wall or an obstacle passes over it. Landing off the course,
// or rolling right off the edge into water, puts the ball back where it was hit, for a one stroke penalty.
// Heights of the obstacles' tops above their floor, matching the 3D models.
const BUMP_TOP = 0.23, ARM_TOP = 0.13, HUB_TOP = 0.36, SLIDE_TOP = 0.18;
const G_AIR = 8, LAUNCH = 0.8, RAMP_KICK = 1.25, MAX_POP = 3.5, CREST_POP = 1.2, LAND_BOUNCE = 0.3, LAND_KEEP = 0.9, MAX_BOUNCE = 1.2;

export const shotSpeed = (p) => 0.5 + 8.5 * p;
// Shots are rounded before they are played or sent, so everyone plays exactly the same numbers.
export function cleanShot(a, p) {
  if (!Number.isFinite(a) || !Number.isFinite(p)) return null;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return [Math.round(a * 1e4) / 1e4, Math.round(Math.min(1, Math.max(0, p)) * 1e3) / 1e3];
}

export const spinAngle = (s, T) => s.phase + s.dir * SPIN_W * T;
export function slidePos(s, T) {
  const o = SLIDE_A * Math.sin(SLIDE_W * T + s.phase);
  return s.axis === 0 ? [s.x + o, s.z] : [s.x, s.z + o];
}
const slideVel = (s, T) => SLIDE_A * SLIDE_W * Math.cos(SLIDE_W * T + s.phase);

// Push the ball out of a surface point (qx, qz) along normal (nx, nz) and bounce it off that surface,
// which may itself be moving with velocity (ux, uz).
function resolve(st, qx, qz, nx, nz, rad, e, ux, uz, kind) {
  st.x = qx + nx * rad; st.z = qz + nz * rad;
  const vn = (st.vx - ux) * nx + (st.vz - uz) * nz;
  if (vn < 0) {
    st.vx -= (1 + e) * vn * nx; st.vz -= (1 + e) * vn * nz;
    if (-vn > 0.35 && st.ev) st.ev.push(st.tick, kind, Math.min(1, -vn / 6));
  }
}
function round(st, px, pz, rad, e, ux, uz, kind) {
  const dx = st.x - px, dz = st.z - pz, d2 = dx * dx + dz * dz;
  if (d2 >= rad * rad) return;
  const d = Math.sqrt(d2);
  if (d < 1e-9) resolve(st, px, pz, 1, 0, rad, e, ux, uz, kind);
  else resolve(st, px, pz, dx / d, dz / d, rad, e, ux, uz, kind);
}
function segment(st, x1, z1, x2, z2, rad, e, ux, uz, kind) {
  const ex = x2 - x1, ez = z2 - z1, len2 = ex * ex + ez * ez;
  let f = len2 > 0 ? ((st.x - x1) * ex + (st.z - z1) * ez) / len2 : 0;
  f = f < 0 ? 0 : f > 1 ? 1 : f;
  round(st, x1 + ex * f, z1 + ez * f, rad, e, ux, uz, kind);
}
function segmentSpin(st, s, x1, z1, x2, z2, w) {
  const ex = x2 - x1, ez = z2 - z1, len2 = ex * ex + ez * ez;
  let f = ((st.x - x1) * ex + (st.z - z1) * ez) / len2;
  f = f < 0 ? 0 : f > 1 ? 1 : f;
  const qx = x1 + ex * f, qz = z1 + ez * f;
  const bx = st.x, bz = st.z;
  round(st, qx, qz, R + BAR_T, E_BAR, -w * (qz - s.z), w * (qx - s.x), 'bar');
  if (bx !== st.x || bz !== st.z) {
    // A windmill arm always flings the ball outwards, so a ball can't ride round the hub.
    const rx = st.x - s.x, rz = st.z - s.z, rd = Math.sqrt(rx * rx + rz * rz) || 1;
    st.vx += rx / rd * 0.06; st.vz += rz / rd * 0.06;
  }
}
function box(st, cx, cz, hx, hz, ux, uz) {
  const px = st.x - cx, pz = st.z - cz;
  if (Math.abs(px) > hx + R || Math.abs(pz) > hz + R) return;
  const qx = px < -hx ? -hx : px > hx ? hx : px, qz = pz < -hz ? -hz : pz > hz ? hz : pz;
  if (qx === px && qz === pz) {
    // Centre inside the block: leave by the nearest face.
    if (hx - Math.abs(px) < hz - Math.abs(pz)) { const sx = px < 0 ? -1 : 1; resolve(st, cx + sx * hx, st.z, sx, 0, R, E_BAR, ux, uz, 'bar'); }
    else { const sz = pz < 0 ? -1 : 1; resolve(st, st.x, cz + sz * hz, 0, sz, R, E_BAR, ux, uz, 'bar'); }
    return;
  }
  round(st, cx + qx, cz + qz, R, E_BAR, ux, uz, 'bar');
}

// yb is the bottom of the ball (or -Infinity on the ground): anything lower than that is flown over.
function collide(P, st, T, yb) {
  for (const s of P.spinners) {
    if (yb < s.y + ARM_TOP) {
      const th = spinAngle(s, T), w = s.dir * SPIN_W;
      for (let k = 0; k < 2; k++) {
        const a = th + k * Math.PI / 2, dx = Math.cos(a) * SPIN_L, dz = Math.sin(a) * SPIN_L;
        segmentSpin(st, s, s.x - dx, s.z - dz, s.x + dx, s.z + dz, w);
      }
    }
    if (yb < s.y + HUB_TOP) round(st, s.x, s.z, R + HUB_R, E_WALL, 0, 0, 'wall');
  }
  for (const s of P.sliders) {
    if (yb >= s.y + SLIDE_TOP) continue;
    const [x, z] = slidePos(s, T), v = slideVel(s, T);
    if (s.axis === 0) box(st, x, z, SLIDE_HX, SLIDE_HZ, v, 0);
    else box(st, x, z, SLIDE_HZ, SLIDE_HX, 0, v);
  }
  for (const b of P.bumpers) if (yb < b.y + BUMP_TOP) round(st, b.x, b.z, R + BUMP_R, E_BUMP, 0, 0, 'bump');
  const seg = P.seg, top = P.segTop, rad = R + WT, near = rad + 0.02;
  for (let i = 0; i < seg.length; i += 4) {
    const x1 = seg[i], z1 = seg[i + 1], x2 = seg[i + 2], z2 = seg[i + 3];
    if (st.x < Math.min(x1, x2) - near || st.x > Math.max(x1, x2) + near || st.z < Math.min(z1, z2) - near || st.z > Math.max(z1, z2) + near) continue;
    if (yb > -1e9) {
      const ex = x2 - x1, ez = z2 - z1, len2 = ex * ex + ez * ez;
      let f = len2 > 0 ? ((st.x - x1) * ex + (st.z - z1) * ez) / len2 : 0;
      f = f < 0 ? 0 : f > 1 ? 1 : f;
      if (yb >= top[i / 2] + (top[i / 2 + 1] - top[i / 2]) * f) continue;
    }
    segment(st, x1, z1, x2, z2, rad, E_WALL, 0, 0, 'wall');
  }
}
// Dry course under this point (not water, not off the course).
const dry = (P, x, z) => { const t = tileAt(P, x, z); return playable(t) && t.k !== '~'; };
const FLAT0 = [0, 0];

// True while a ball sitting here could still be hit by a moving obstacle, so it must keep being simulated.
function inSweep(P, x, z) {
  for (const s of P.spinners) { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < (SPIN_L + R + BAR_T - 0.005) ** 2) return true; }
  for (const s of P.sliders) {
    const along = s.axis === 0 ? x - s.x : z - s.z, across = s.axis === 0 ? z - s.z : x - s.x;
    if (Math.abs(along) < SLIDE_A + SLIDE_HX + R - 0.005 && Math.abs(across) < SLIDE_HZ + R - 0.005) return true;
  }
  return false;
}

// Plays one shot from (fx, fz). tick0 is the hole clock (in 120 Hz ticks) when the ball was struck,
// which sets where the moving obstacles are. Returns where the ball ends up, plus its path when record is true.
const OFF = { k: '#', h: 0, c: -1, r: -1 };
export function simulate(P, fx, fz, ang, pow, tick0, record = true, limit = MAX_TICKS) {
  const v = shotSpeed(pow);
  const st = { x: fx, z: fz, vx: Math.cos(ang) * v, vz: Math.sin(ang) * v, tick: 0, ev: record ? [] : null };
  // y is the ball's height (bottom of the ball), vy its vertical speed, rate how fast the floor under it rises.
  let air = false, y = groundAt(P, fx, fz), vy = 0, rate = 0, onRamp = false;
  const path = record ? [fx, fz, 0] : null;
  let result = 'rest', tick = 0;
  for (; tick < limit; tick++) {
    st.tick = tick;
    const T = (tick0 + tick) * DT, t = tileAt(P, st.x, st.z) || OFF;
    const cx = P.cup.x - st.x, cz = P.cup.z - st.z, dc = Math.sqrt(cx * cx + cz * cz);
    let s = Math.sqrt(st.vx * st.vx + st.vz * st.vz);
    if (!air) {
      const g = grad(t), b = BOOST[t.k];
      let ax = -G * g[0], az = -G * g[1];
      if (b) { ax += b[0] * BOOST_A; az += b[1] * BOOST_A; }
      if (dc < PULL_R && dc > 1e-6 && s < 2.2) { ax += cx / dc * PULL_A; az += cz / dc * PULL_A; }
      st.vx += ax * DT; st.vz += az * DT;
      s = Math.sqrt(st.vx * st.vx + st.vz * st.vz);
      if (s > 0) {
        const f = t.k === ':' ? SAND : t.k === 'i' ? ICE : GRASS, ns = Math.min(MAXV, s - (f[0] + f[1] * s) * DT);
        if (ns <= 0) { st.vx = 0; st.vz = 0; } else { st.vx *= ns / s; st.vz *= ns / s; }
      }
    } else if (s > MAXV) { st.vx *= MAXV / s; st.vz *= MAXV / s; }
    s = Math.sqrt(st.vx * st.vx + st.vz * st.vz);
    const n = Math.max(1, Math.ceil(Math.max(s * DT / (R * 0.4), air ? 2 : 1)));
    const dts = DT / n;
    for (let i = 0; i < n; i++) {
      const px = st.x, pz = st.z;
      st.x += st.vx * dts; st.z += st.vz * dts;
      collide(P, st, T + DT * i / n, air ? y : -Infinity);
      // On the ground the walls always hold the ball in; this only catches rounding at a corner.
      if (!air && !playable(tileAt(P, st.x, st.z))) { st.x = px; st.z = pz; st.vx *= -0.5; st.vz *= -0.5; }
      const nt = tileAt(P, st.x, st.z), on = playable(nt), floor = groundAt(P, st.x, st.z), g2 = on ? grad(nt) : FLAT0;
      const nrate = g2[0] * st.vx + g2[1] * st.vz;
      if (air) {
        y += vy * dts; vy -= G_AIR * dts;
        if (y <= floor && !on) { y = floor; result = 'out'; break; }
        if (y <= floor) {
          y = floor;
          const rel = vy - nrate;
          // Landing on rising ground (a ramp going up) just carries on rolling; elsewhere it bounces a little.
          if (rel < -1 && nrate <= 0.1) {
            vy = Math.min(MAX_BOUNCE, nrate - rel * LAND_BOUNCE);
            st.vx *= LAND_KEEP; st.vz *= LAND_KEEP;
            if (st.ev) st.ev.push(tick, 'land', Math.min(1, -rel / 4));
          } else { air = false; vy = 0; }
        }
      } else if (rate - nrate > LAUNCH) {
        // The floor fell away faster than the ball can follow: it flies, kicked harder off a ramp.
        air = true;
        vy = Math.min(onRamp ? MAX_POP : CREST_POP, rate * (onRamp ? RAMP_KICK : 1));
        y = Math.max(y, floor);
        if (st.ev) st.ev.push(tick, 'jump', Math.min(1, (rate - nrate) / 3));
      } else y = floor;
      rate = air ? rate : nrate;
      onRamp = !air && isRamp(nt);
    }
    // The path holds the height above the course surface as the 3D view draws it (0 off the course).
    if (record) path.push(st.x, st.z, air || result === 'out' ? y - heightAt(P, st.x, st.z) : 0);
    if (result === 'out') { if (st.ev) st.ev.push(tick, 'out', 1); break; }
    if (air) continue;
    const here = tileAt(P, st.x, st.z), floorNow = tileHeight(here, st.x, st.z);
    if (here.k === '~') {
      // Only a ball that has rolled right off the edge (or stopped on the water) goes in.
      const sp0 = Math.sqrt(st.vx * st.vx + st.vz * st.vz), e = R * 0.7;
      if (sp0 < 0.6 || !(dry(P, st.x + e, st.z) || dry(P, st.x - e, st.z) || dry(P, st.x, st.z + e) || dry(P, st.x, st.z - e))) {
        result = 'water'; if (st.ev) st.ev.push(tick, 'splash', 1); break;
      }
    }
    if (here.k === 'u') {
      const ux = here.c + 0.5 - st.x, uz = here.r + 0.5 - st.z;
      if (ux * ux + uz * uz < SPRING_R * SPRING_R && st.vx * st.vx + st.vz * st.vz > 0.04) { air = true; y = floorNow; vy = SPRING_V; rate = 0; if (st.ev) st.ev.push(tick, 'spring', 1); continue; }
    } else if (here.k === 'A' || here.k === 'B') {
      const dx = here.c + 0.5 - st.x, dz = here.r + 0.5 - st.z, v2 = Math.sqrt(st.vx * st.vx + st.vz * st.vz);
      if (dx * dx + dz * dz < PORTAL_R * PORTAL_R && v2 > 1e-6) {
        const to = P.portals.find((p) => p.k === here.k && !(p.x === here.c + 0.5 && p.z === here.r + 0.5)), sp = Math.max(v2, 0.6);
        st.vx *= sp / v2; st.vz *= sp / v2; st.x = to.x + st.vx / sp * (PORTAL_R + 0.03); st.z = to.z + st.vz / sp * (PORTAL_R + 0.03);
        y = groundAt(P, st.x, st.z); rate = 0; onRamp = false; if (st.ev) st.ev.push(tick, 'warp', 1); continue;
      }
    }
    const hx = P.cup.x - st.x, hz = P.cup.z - st.z, sp = Math.sqrt(st.vx * st.vx + st.vz * st.vz), inCup = hx * hx + hz * hz < (CUP_R - R * 0.3) ** 2;
    if (inCup && sp < HOLE_V) { result = 'holed'; if (st.ev) st.ev.push(tick, 'cup', 1); break; }
    if (inCup) {
      // Too fast to drop: the ball catches the far lip and hops over the hole.
      air = true; vy = Math.min(2, 0.9 + (sp - HOLE_V) * 0.4); y = floorNow;
      st.vx *= 0.88; st.vz *= 0.88;
      if (st.ev) st.ev.push(tick, 'lip', Math.min(1, sp / 6));
      continue;
    }
    if (sp < STOP_V && !isRamp(here) && !BOOST[here.k] && hx * hx + hz * hz >= PULL_R * PULL_R && !inSweep(P, st.x, st.z)) { st.vx = 0; st.vz = 0; break; }
  }
  const ticks = Math.min(tick, limit - 1) + 1;
  const end = result === 'water' || result === 'out' ? { x: fx, z: fz } : result === 'holed' ? { x: P.cup.x, z: P.cup.z } : { x: st.x, z: st.z };
  return { result, end, ticks, path: path ? new Float32Array(path) : null, events: st.ev };
}
