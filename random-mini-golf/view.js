// Random Mini Golf 3D view: builds each hole from its tiles with a handful of merged meshes, kept light for basic laptops.
import * as THREE from '../vendor/three-0.170.0.module.min.js';
import { THEMES, LEVEL, R, CUP_R, WT, BASE_Y, SPIN_L, BAR_T, HUB_R, BUMP_R, SLIDE_A, SLIDE_HX, SLIDE_HZ, tileHeight, heightAt, groundAt, playable } from './course.js';
import { paintBall, TRAILS } from './looks.js';
import { spinAngle, slidePos } from './physics.js';

export const COLOURS = ['#ff5a5f', '#3d8bff', '#ffc531', '#2fd47a', '#b07bff', '#ff8c2e'];
const SAND = ['#ecd59d', '#e6cd92'], ICE = ['#a9e4ff', '#9bdcfb'], PORTAL = { A: '#ff8a1f', B: '#2fd0ff' };

// Collects coloured triangles into one geometry.
class Builder {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b); }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: (navigator.hardwareConcurrency || 4) > 4, alpha: true, powerPreference: 'low-power' });
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 140);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x446633, 1.6), sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0xd6eeff, 20, 60);

  let low = false, scale = 1, hole = null, course = null, theme = THEMES[0];
  const own = [];               // geometries and materials made for the current hole, freed on the next
  const keep = (x) => (own.push(x), x);
  const lam = (opts) => keep(new THREE.MeshLambertMaterial(opts));

  // ---------- shared pieces
  const ballGeo = new THREE.SphereGeometry(R, 22, 16), markGeo = new THREE.ConeGeometry(0.06, 0.13, 14);
  markGeo.rotateX(Math.PI);
  const ringGeo = new THREE.RingGeometry(R + 0.05, R + 0.075, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const balls = new Map();
  const confettiGeo = new THREE.PlaneGeometry(0.06, 0.035), CONF = 90;
  const confetti = new THREE.InstancedMesh(confettiGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }), CONF);
  confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  confetti.frustumCulled = false;
  confetti.count = 0;
  scene.add(confetti);
  const bits = [];
  const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(splashRing);
  let splashT = 9;

  // Aim arrow: drawn on top of everything so walls never hide it.
  const arrow = new THREE.Group(), arrowMat = new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false });
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.06).translate(0.5, 0, 0).rotateX(-Math.PI / 2), arrowMat);
  const headShape = new THREE.Shape([new THREE.Vector2(0, 0.1), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, -0.1)]);
  const head = new THREE.Mesh(new THREE.ShapeGeometry(headShape).rotateX(-Math.PI / 2), arrowMat);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.018, 10).rotateX(-Math.PI / 2), dotMat, 14);
  shaft.renderOrder = head.renderOrder = dots.renderOrder = 20;
  arrow.add(shaft, head, dots);
  arrow.visible = false;
  scene.add(arrow);

  // ---------- camera
  const cam = { yaw: 0, pitch: 0.34, dist: 2.6, tx: 0, ty: 0, tz: 0, gx: 0, gy: 0, gz: 0, over: false, spin: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 0.75 : 1.25) * scale);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function clearHole() {
    if (course) scene.remove(course);
    for (const x of own.splice(0)) x.dispose();
    course = null;
  }

  function build(P) {
    clearHole();
    hole = P;
    theme = THEMES[P.theme] || THEMES[0];
    course = new THREE.Group();
    const col = (hex) => new THREE.Color(hex);
    const grass = theme.grass.map(col), sand = SAND.map(col), ice = ICE.map(col), wallC = col(theme.wall), rimC = col(theme.rim);
    const soil = col(theme.ground).multiplyScalar(0.55), basin = col('#2b6f86'), basinSide = col('#c9b07a');
    scene.fog.color.set(theme.fog);
    hemi.color.set(theme.hemi[0]); hemi.groundColor.set(theme.hemi[1]);
    sun.color.set(theme.sun);
    document.documentElement.style.setProperty('--sky-a', theme.sky[0]);
    document.documentElement.style.setProperty('--sky-b', theme.sky[1]);
    const shadows = !low;
    renderer.shadowMap.enabled = shadows;

    // Floor
    const floor = new Builder(), water = new Builder(), pool = new Builder();
    for (const t of P.tiles) {
      if (!playable(t)) continue;
      const { c, r } = t, y = (x, z) => tileHeight(t, x, z);
      if (t.k === '~') {
        const top = t.h * LEVEL - 0.07, bot = t.h * LEVEL - 0.22;
        water.quad([c, top, r], [c + 1, top, r], [c + 1, top, r + 1], [c, top, r + 1], basin);
        pool.quad([c, bot, r], [c + 1, bot, r], [c + 1, bot, r + 1], [c, bot, r + 1], basin);
        const sides = [[c, r, c + 1, r, 0, -1], [c + 1, r, c + 1, r + 1, 1, 0], [c, r + 1, c + 1, r + 1, 0, 1], [c, r, c, r + 1, -1, 0]];
        for (const [x1, z1, x2, z2, dx, dz] of sides) {
          const n = P.tiles[(r + dz) * P.w + (c + dx)];
          if (r + dz < 0 || r + dz >= P.h || c + dx < 0 || c + dx >= P.w || !n || n.k === '~') continue;
          pool.quad([x1, t.h * LEVEL, z1], [x2, t.h * LEVEL, z2], [x2, bot, z2], [x1, bot, z1], basinSide);
        }
        continue;
      }
      const g = t.k === ':' ? sand[(c + r) % 2] : t.k === 'i' ? ice[(c + r) % 2] : grass[(theme.space || theme.candy ? c + r : r) % 2];
      floor.quad([c, y(c, r), r], [c + 1, y(c + 1, r), r], [c + 1, y(c + 1, r + 1), r + 1], [c, y(c, r + 1), r + 1], g);
    }
    const floorMesh = floor.mesh(lam({ vertexColors: true, side: THREE.DoubleSide }));
    floorMesh.receiveShadow = shadows;
    course.add(floorMesh);
    if (pool.p.length) {
      course.add(pool.mesh(lam({ vertexColors: true, side: THREE.DoubleSide })));
      const wm = water.mesh(keep(new THREE.MeshPhongMaterial({ color: 0x48b8e8, transparent: true, opacity: 0.78, shininess: 90, specular: 0xffffff, depthWrite: false })));
      wm.geometry.deleteAttribute('color');
      wm.renderOrder = 2;
      course.add(wm);
    }

    // Walls (outer ones reach down to the base so the course looks like a raised island), then blocks.
    const walls = new Builder();
    for (const w of P.walls) {
      if (w.block) continue;
      const dx = w.x2 - w.x1, dz = w.z2 - w.z1, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz * WT, nz = ux * WT;
      const ax = w.x1 - ux * WT, az = w.z1 - uz * WT, bx = w.x2 + ux * WT, bz = w.z2 + uz * WT;
      const bot = w.outer ? BASE_Y : w.bot - 0.02, t1 = w.t1, t2 = w.t2;
      const p1l = [ax + nx, 0, az + nz], p1r = [ax - nx, 0, az - nz], p2l = [bx + nx, 0, bz + nz], p2r = [bx - nx, 0, bz - nz];
      const at = (p, y) => [p[0], y, p[2]];
      walls.quad(at(p1l, bot), at(p2l, bot), at(p2l, t2), at(p1l, t1), wallC);
      walls.quad(at(p1r, bot), at(p2r, bot), at(p2r, t2), at(p1r, t1), wallC);
      walls.quad(at(p1l, t1), at(p2l, t2), at(p2r, t2), at(p1r, t1), rimC);
      walls.quad(at(p1l, bot), at(p1r, bot), at(p1r, t1), at(p1l, t1), wallC);
      walls.quad(at(p2l, bot), at(p2r, bot), at(p2r, t2), at(p2l, t2), wallC);
    }
    for (const b of P.blocks) {
      const x0 = b.c - WT, x1 = b.c + 1 + WT, z0 = b.r - WT, z1 = b.r + 1 + WT, lo = BASE_Y, hi = b.top;
      walls.quad([x0, lo, z0], [x1, lo, z0], [x1, hi, z0], [x0, hi, z0], wallC);
      walls.quad([x0, lo, z1], [x1, lo, z1], [x1, hi, z1], [x0, hi, z1], wallC);
      walls.quad([x0, lo, z0], [x0, lo, z1], [x0, hi, z1], [x0, hi, z0], wallC);
      walls.quad([x1, lo, z0], [x1, lo, z1], [x1, hi, z1], [x1, hi, z0], wallC);
      walls.quad([x0, hi, z0], [x1, hi, z0], [x1, hi, z1], [x0, hi, z1], rimC);
    }
    const wallMesh = walls.mesh(lam({ vertexColors: true, side: THREE.DoubleSide }));
    wallMesh.castShadow = wallMesh.receiveShadow = shadows;
    course.add(wallMesh);

    // Ground, trees and clouds
    const cx = P.w / 2, cz = P.h / 2, size = Math.max(P.w, P.h);
    const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(70, 40).rotateX(-Math.PI / 2)), theme.sea ? keep(new THREE.MeshPhongMaterial({ color: theme.ground, shininess: 120, specular: 0xbfe8ff })) : lam({ color: theme.ground }));
    ground.position.set(cx, BASE_Y, cz);
    ground.receiveShadow = shadows;
    ground.visible = !theme.space;
    course.add(ground);
    const rand = rng(P.index + 3), spots = [];
    const near = (x, z) => P.tiles.some((t) => t && Math.hypot(t.c + 0.5 - x, t.r + 0.5 - z) < 2.1);
    for (let i = 0; spots.length < 46 && i < 600; i++) {
      const a = rand() * Math.PI * 2, d = size * 0.45 + 2 + rand() * 16, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!near(x, z)) spots.push([x, z, 0.7 + rand() * 0.7, rand()]);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    if (theme.sea) {
      // Sandy islands with palm trees.
      const isles = spots.filter((_, i) => i % 3 === 0).slice(0, 9);
      const sandGeo = keep(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2));
      const isle = new THREE.InstancedMesh(sandGeo, lam({ color: '#f2dc8c' }), isles.length);
      const palmT = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.06, 0.1, 1.6, 6).translate(0, 0.8, 0)), lam({ color: '#9a6b3f' }), isles.length * 2);
      const leaf = keep(new THREE.ConeGeometry(0.9, 0.35, 6).translate(0, 0, 0));
      const palmL = new THREE.InstancedMesh(leaf, lam({ color: '#3fbf52' }), isles.length * 2);
      const e = new THREE.Euler();
      isles.forEach(([x, z, s2], i) => {
        const w = 1.6 + s2 * 1.6;
        m4.compose(pos.set(x, BASE_Y - 0.15, z), q.identity(), sc.set(w, 0.5 + s2 * 0.3, w * 0.8)); isle.setMatrixAt(i, m4);
        for (let j = 0; j < 2; j++) {
          const px = x + (j ? 0.5 : -0.4) * w * 0.4, pz = z + (j ? -0.3 : 0.35) * w * 0.4, lean = (j ? 0.25 : -0.2);
          m4.compose(pos.set(px, BASE_Y + 0.2, pz), q.setFromEuler(e.set(lean, j * 1.3, lean * 0.6)), sc.set(1, 1 + s2 * 0.4, 1)); palmT.setMatrixAt(i * 2 + j, m4);
          m4.compose(pos.set(px + Math.sin(j * 1.3) * lean * 1.4, BASE_Y + 0.2 + 1.55 * (1 + s2 * 0.4), pz + lean * 1.3), q.identity(), sc.set(1, 1, 1)); palmL.setMatrixAt(i * 2 + j, m4);
        }
      });
      isle.receiveShadow = shadows;
      palmL.castShadow = shadows;
      course.add(isle, palmT, palmL);
      spots.length = 0;
    }
    if (theme.space) spaceProps(rand, cx, cz, size, spots, lam);
    const crown = new THREE.InstancedMesh(keep(theme.candy ? new THREE.SphereGeometry(0.62, 12, 8) : new THREE.ConeGeometry(0.55, 1.5, 7)), lam({ color: 0xffffff }), Math.max(1, spots.length));
    const trunk = new THREE.InstancedMesh(keep(theme.candy ? new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6) : new THREE.CylinderGeometry(0.09, 0.12, 0.5, 6)), lam({ color: theme.candy ? '#ffffff' : '#7a5233' }), Math.max(1, spots.length));
    crown.count = trunk.count = spots.length;
    const treeCols = theme.snow ? ['#ffffff', '#dcefff', '#7fb8a4'].map(col) : theme.candy ? ['#ff5fa8', '#7be0c3', '#ffd23f'].map(col) : [col(theme.ground).multiplyScalar(0.75), col(theme.ground).multiplyScalar(0.95), col(theme.grass[0]).multiplyScalar(0.7)];
    spots.forEach(([x, z, s, k], i) => {
      m4.compose(pos.set(x, BASE_Y + 0.25 * s, z), q.identity(), sc.set(s, s, s)); trunk.setMatrixAt(i, m4);
      m4.compose(pos.set(x, BASE_Y + (0.5 + 0.75) * s, z), q, sc); crown.setMatrixAt(i, m4);
      crown.setColorAt(i, treeCols[Math.floor(k * 3)]);
    });
    crown.castShadow = shadows;
    course.add(crown, trunk);
    if (!theme.sea && !theme.space && !low) meadow(rand, cx, cz, size, near, lam);
    const cloud = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(1, 1)), lam({ color: 0xffffff, emissive: 0x8a8a8a }), 18);
    for (let i = 0; i < 18; i++) {
      const g = Math.floor(i / 3), a = g * 1.1 + rand(), d = 26 + rand() * 12;
      m4.compose(pos.set(cx + Math.cos(a) * d + (i % 3) * 1.4, 9 + (g % 3) * 2 + rand(), cz + Math.sin(a) * d), q.identity(), sc.set(1.3 + rand(), 0.7, 1.1 + rand()));
      cloud.setMatrixAt(i, m4);
    }
    cloud.visible = !theme.space;
    course.add(cloud);
    weather.visible = !!(theme.snow || theme.space); weather.userData.fall = !!theme.snow; weather.material.size = theme.snow ? 0.09 : 0.16; weather.position.set(cx, 0, cz); weather.scale.setScalar(theme.space ? 3.4 : 1);

    // Cup and flag
    const decal = (opts) => keep(new THREE.MeshBasicMaterial({ ...opts, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const cupMesh = new THREE.Mesh(keep(new THREE.CircleGeometry(CUP_R, 32).rotateX(-Math.PI / 2)), decal({ color: 0x10170f }));
    const rim = new THREE.Mesh(keep(new THREE.RingGeometry(CUP_R, CUP_R + 0.025, 32).rotateX(-Math.PI / 2)), decal({ color: 0xffffff }));
    cupMesh.position.set(P.cup.x, P.cup.y + 0.002, P.cup.z); rim.position.copy(cupMesh.position);
    const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 8)), lam({ color: 0xf4f4f4, transparent: true }));
    pole.position.set(P.cup.x, P.cup.y + 0.45, P.cup.z);
    pole.castShadow = shadows;
    const flagGeo = keep(new THREE.PlaneGeometry(0.34, 0.2, 8, 1).translate(0.17, 0, 0));
    const flag = new THREE.Mesh(flagGeo, lam({ color: '#ff4d5e', side: THREE.DoubleSide, transparent: true }));
    flag.position.set(P.cup.x + 0.012, P.cup.y + 0.8, P.cup.z);
    flag.castShadow = shadows;
    flag.userData.base = Float32Array.from(flagGeo.attributes.position.array);
    course.add(cupMesh, rim, pole, flag);
    course.userData.flag = flag;
    course.userData.pole = pole;

    // Obstacles
    const red = lam({ color: '#ff5a6e' }), white = lam({ color: 0xffffff }), wood = lam({ color: '#8a5a3c' }), accent = lam({ color: theme.rim });
    const bumpGeo = keep(new THREE.CylinderGeometry(BUMP_R, BUMP_R, 0.2, 22)), capGeo = keep(new THREE.CylinderGeometry(BUMP_R * 0.7, BUMP_R * 0.7, 0.03, 22));
    course.userData.bumpers = P.bumpers.map((b) => {
      const g = new THREE.Group(), body = new THREE.Mesh(bumpGeo, red), cap = new THREE.Mesh(capGeo, white);
      body.position.y = 0.1; cap.position.y = 0.21;
      body.castShadow = shadows;
      g.add(body, cap);
      g.position.set(b.x, b.y, b.z);
      course.add(g);
      return { g, pulse: 0 };
    });
    const hubGeo = keep(new THREE.CylinderGeometry(HUB_R, HUB_R * 1.2, 0.34, 14)), armGeo = keep(new THREE.BoxGeometry(SPIN_L * 2, 0.09, BAR_T * 2));
    const knobGeo = keep(new THREE.SphereGeometry(HUB_R * 1.25, 14, 10));
    course.userData.spinners = P.spinners.map((s) => {
      const g = new THREE.Group(), hub = new THREE.Mesh(hubGeo, wood), knob = new THREE.Mesh(knobGeo, accent), rot = new THREE.Group();
      hub.position.y = 0.17; knob.position.y = 0.36;
      for (let k = 0; k < 2; k++) { const a = new THREE.Mesh(armGeo, k ? white : accent); a.rotation.y = k * Math.PI / 2; a.position.y = 0.08 + k * 0.001; a.castShadow = shadows; rot.add(a); }
      hub.castShadow = shadows;
      g.add(hub, knob, rot);
      g.position.set(s.x, s.y, s.z);
      course.add(g);
      return { s, rot };
    });
    const slideGeo = [keep(new THREE.BoxGeometry(SLIDE_HX * 2, 0.17, SLIDE_HZ * 2)), keep(new THREE.BoxGeometry(SLIDE_HZ * 2, 0.17, SLIDE_HX * 2))];
    const trackMat = decal({ color: 0x000000, transparent: true, opacity: 0.22 });
    course.userData.sliders = P.sliders.map((s) => {
      const m = new THREE.Mesh(slideGeo[s.axis], accent), len = (SLIDE_A + SLIDE_HX) * 2;
      m.castShadow = shadows;
      const track = new THREE.Mesh(keep(new THREE.PlaneGeometry(s.axis ? 0.05 : len, s.axis ? len : 0.05).rotateX(-Math.PI / 2)), trackMat);
      track.position.set(s.x, s.y + 0.003, s.z);
      course.add(m, track);
      return { s, m };
    });
    const chevron = keep(new THREE.ShapeGeometry(new THREE.Shape([[-0.16, 0.22], [0.02, 0.22], [0.2, 0], [0.02, -0.22], [-0.16, -0.22], [0.02, 0]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2));
    const boostMat = decal({ color: 0xffd447, transparent: true, opacity: 0.9 });
    course.userData.boostMat = boostMat;
    for (const b of P.boosts) {
      for (let k = -1; k <= 1; k += 2) {
        const m = new THREE.Mesh(chevron, boostMat);
        m.rotation.y = -Math.atan2(b.d[1], b.d[0]);
        m.position.set(b.x + b.d[0] * k * 0.2, b.y + 0.004, b.z + b.d[1] * k * 0.2);
        course.add(m);
      }
    }
    const coil = keep(new THREE.CylinderGeometry(0.3, 0.33, 0.05, 20)), padTop = keep(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20)), purple = lam({ color: '#7b5cff' });
    course.userData.springs = P.springs.map((q2) => {
      const g = new THREE.Group(), a = new THREE.Mesh(coil, purple), b = new THREE.Mesh(padTop, white);
      a.position.y = 0.012; b.position.y = 0.04; g.add(a, b); g.position.set(q2.x, q2.y, q2.z); course.add(g);
      return { g, pulse: 0 };
    });
    const hoop = keep(new THREE.TorusGeometry(0.25, 0.035, 8, 26).rotateX(Math.PI / 2)), well = keep(new THREE.CircleGeometry(0.24, 26).rotateX(-Math.PI / 2)), swirl = keep(new THREE.RingGeometry(0.07, 0.2, 5, 1, 0, 4.4).rotateX(-Math.PI / 2));
    course.userData.portals = P.portals.map((q2) => {
      const g = new THREE.Group(), c2 = PORTAL[q2.k], a = new THREE.Mesh(hoop, keep(new THREE.MeshBasicMaterial({ color: c2 }))), b = new THREE.Mesh(well, decal({ color: 0x0b0f2c })), d = new THREE.Mesh(swirl, decal({ color: c2, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
      a.position.y = 0.012; b.position.y = 0.006; d.position.y = 0.012; g.add(b, d, a); g.position.set(q2.x, q2.y, q2.z); course.add(g);
      return d;
    });
    scene.add(course);

    // Light and fog sized to the hole
    const half = size / 2 + 2.5;
    sun.position.set(cx + 5, 12, cz + 3.5);
    sun.target.position.set(cx, 0, cz);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 30 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.fog.near = size + 6; scene.fog.far = size + 42;
    for (const b of balls.values()) b.g.visible = false;
    puffs.length = 0; setCoins([]); setGuide(null); cam.cine = false;
  }

  // ---------- scenery
  function meadow(rand, cx, cz, size, near, lam) {
    // Small flowers and stones round the course, in one draw call.
    const n = 130, m = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.07, 0)), lam({ color: 0xffffff }), n), cols = (theme.snow ? ['#ffffff', '#c3dcf0'] : theme.candy ? ['#fff', '#ffd23f', '#7be0c3', '#a97bff'] : ['#ffffff', '#ffe45c', '#ff8fb8', '#c79bff']).map((c) => new THREE.Color(c)), M = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < 500 && k < n; i++) { const a = rand() * 6.283, d = size * 0.4 + 1 + rand() * 11, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (near(x, z)) continue; const s = 0.6 + rand() * 1.1; M.makeScale(s, s * 0.8, s).setPosition(x, BASE_Y + 0.04, z); m.setMatrixAt(k, M); m.setColorAt(k++, cols[Math.floor(rand() * cols.length)]); }
    m.count = k; course.add(m);
  }
  function spaceProps(rand, cx, cz, size, spots, lam) {
    const rocks = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.6, 0)), lam({ color: '#8f8ad0', flatShading: true }), 26), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 26; i++) { const a = rand() * 6.283, d = size * 0.6 + 3 + rand() * 16, s = 0.4 + rand() * 1.6; M.compose(pos2.set(cx + Math.cos(a) * d, -3 + rand() * 6, cz + Math.sin(a) * d), q.setFromEuler(e.set(rand() * 6, rand() * 6, 0)), new THREE.Vector3(s, s * 0.8, s)); rocks.setMatrixAt(i, M); }
    const planet = new THREE.Mesh(keep(new THREE.SphereGeometry(5, 24, 16)), lam({ color: '#ff9a6b', emissive: '#5a2447', fog: false })), ring = new THREE.Mesh(keep(new THREE.RingGeometry(6.4, 9, 48)), keep(new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0.6, side: THREE.DoubleSide, fog: false })));
    planet.position.set(cx - 26, 9, cz - 34); ring.position.copy(planet.position); ring.rotation.set(1.2, 0.35, 0);
    course.add(rocks, planet, ring); spots.length = 0;
  }
  const weather = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  { const p = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) { p[i * 3] = (Math.random() - 0.5) * 22; p[i * 3 + 1] = Math.random() * 9 - 0.4; p[i * 3 + 2] = (Math.random() - 0.5) * 22; } weather.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3)); weather.frustumCulled = false; weather.visible = false; scene.add(weather); }

  // ---------- coins to collect, trails and the shot guide
  const coins = [], coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18).rotateX(Math.PI / 2), coinMat = new THREE.MeshLambertMaterial({ color: '#ffc92e', emissive: '#7a4d00' });
  function setCoins(list) { for (const c of coins.splice(0)) scene.remove(c); for (const [x, z] of list) { const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, heightAt(hole, x, z) + 0.2, z); scene.add(m); coins.push(m); } }
  function takeCoin(i) { const c = coins[i]; if (c) { c.visible = false; burst(c.position.x, c.position.z, ['#ffe27a', '#ffc92e', '#fff'], 24); } }
  const TN = 130, trail = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false }), TN), puffs = [];
  trail.frustumCulled = false; trail.count = 0; trail.setColorAt(0, new THREE.Color()); scene.add(trail);
  const guide = new THREE.InstancedMesh(new THREE.CircleGeometry(0.026, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), 40);
  guide.frustumCulled = false; guide.count = 0; guide.renderOrder = 19; scene.add(guide);
  function setGuide(path) {
    guide.count = 0; if (!path) return;
    let run = 0, next = 0.3; const M = new THREE.Matrix4();
    for (let i = 3; i < path.length && guide.count < 40; i += 3) {
      const d = Math.hypot(path[i] - path[i - 3], path[i + 1] - path[i - 2]); if (d < 0.5) run += d;
      if (run >= next) { next += 0.17; const s = 1 - guide.count / 52; M.makeScale(s, 1, s).setPosition(path[i], heightAt(hole, path[i], path[i + 1]) + 0.014 + path[i + 2], path[i + 1]); guide.setMatrixAt(guide.count++, M); }
    }
    guide.instanceMatrix.needsUpdate = true;
  }

  // ---------- balls
  function setBalls(list) {
    for (const [id, b] of balls) if (!list.some((x) => x.id === id)) { scene.remove(b.g); b.mat.dispose(); b.mmat.dispose(); balls.delete(id); }
    for (const x of list) {
      let b = balls.get(x.id);
      if (!b) {
        const g = new THREE.Group(), mat = new THREE.MeshPhongMaterial({ color: x.color, shininess: 70, specular: 0x666666 });
        const mesh = new THREE.Mesh(ballGeo, mat), mmat = new THREE.MeshBasicMaterial({ color: x.color }), mark = new THREE.Mesh(markGeo, mmat);
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
        mesh.castShadow = true;
        g.add(mesh, mark, ring);
        scene.add(g);
        b = { g, mesh, mark, ring, mat, mmat, sink: 0, ready: false };
        balls.set(x.id, b);
      }
      const look = `${x.skin || 0}|${x.color}`;
      if (b.look !== look) {
        b.look = look; b.mat.map?.dispose(); b.mat.map = null;
        if (x.skin) { b.mat.map = new THREE.CanvasTexture(paintBall(x.skin, x.color)); b.mat.map.colorSpace = THREE.SRGBColorSpace; }
        b.mat.needsUpdate = true;
      }
      b.trail = TRAILS[x.trail || 0]?.cols || null;
      b.mat.color.set(x.skin ? '#ffffff' : x.color); b.mmat.color.set(x.mark || x.color);
      b.mark.visible = x.marker !== false;
    }
  }
  function placeBall(id, x, z, { visible = true, sink = 0, ready = false, lift = 0 } = {}) {
    const b = balls.get(id);
    if (!b || !hole) return;
    b.g.visible = visible;
    b.sink = sink; b.ready = ready;
    // Roll the ball the way it is moving.
    const dx = x - b.g.position.x, dz = z - b.g.position.z, d = Math.hypot(dx, dz);
    if (d > 1e-5 && d < 0.5) {
      b.mesh.rotateOnWorldAxis(axis.set(dz / d, 0, -dx / d), d / R);
      if (b.trail && visible && (b.run = (b.run || 0) + d) > 0.05) { b.run = 0; if (puffs.length >= TN) puffs.shift(); puffs.push({ x, y: heightAt(hole, x, z) + R + lift, z, t: 0, col: b.trail[(b.tc = (b.tc || 0) + 1) % b.trail.length] }); }
    }
    b.g.position.set(x, heightAt(hole, x, z) + R + lift - sink * (R * 2.4), z);
  }

  // ---------- aim
  function setAim(on, x, z, ang, pow) {
    arrow.visible = on;
    if (!on) return;
    const y = heightAt(hole, x, z) + 0.012, len = 0.25 + pow * 1.4;
    arrow.position.set(x, y, z);
    arrow.rotation.y = -ang;
    shaft.scale.x = len; shaft.position.x = R + 0.04;
    head.position.x = R + 0.04 + len;
    const c = new THREE.Color().setHSL(0.33 - pow * 0.33, 0.95, 0.6);
    arrowMat.color.copy(c);
    for (let i = 0; i < 14; i++) {
      const d = R + 0.3 + len + i * 0.17;
      m4tmp.makeTranslation(d, 0, 0);
      dots.setMatrixAt(i, m4tmp);
    }
    dots.count = Math.round(4 + pow * 10);
    dots.instanceMatrix.needsUpdate = true;
  }
  const m4tmp = new THREE.Matrix4();

  // ---------- effects
  const axis = new THREE.Vector3();
  function burst(x, z, colours, count = CONF) {
    const y = groundAt(hole, x, z) + 0.1, palette = colours.map((c) => new THREE.Color(c));
    bits.length = 0;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 1.8;
      bits.push({ x, y, z, vx: Math.cos(a) * s * 0.6, vy: 2.2 + Math.random() * 2.4, vz: Math.sin(a) * s * 0.6, r: Math.random() * 6, w: (Math.random() - 0.5) * 14 });
      confetti.setColorAt(i, palette[i % palette.length]);
    }
    confetti.instanceColor.needsUpdate = true;
    confetti.count = count;
    confetti.material.opacity = 1;
  }
  function splash(x, z) {
    splashRing.position.set(x, groundAt(hole, x, z) - 0.06, z);
    splashT = 0;
    burst(x, z, ['#bfe9ff', '#ffffff', '#7fd0f5']);
    for (const b of bits) { b.vy *= 0.6; b.vx *= 0.5; b.vz *= 0.5; }
  }
  function spring(x, z) { hole.springs.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) < 0.7) course.userData.springs[i].pulse = 1; }); }
  function bump(i) { const b = course?.userData.bumpers?.[i]; if (b) b.pulse = 1; }

  // ---------- camera control
  function follow(x, z, snap) {
    cam.gx = x; cam.gz = z; cam.gy = hole ? heightAt(hole, x, z) : 0;
    if (snap) { cam.tx = cam.gx; cam.ty = cam.gy; cam.tz = cam.gz; }
  }
  // A short flight from the flag back to the ball when a hole opens.
  function fly(on) { cam.fly = on ? 0.0001 : 0; }
  // A fixed camera beside the cup that watches a ball, for replays.
  function cinema(on) { cam.cine = on; }
  function face(x, z, tx, tz) { cam.yaw = Math.atan2(tz - z, tx - x); }
  function orbit(dy, dp) { cam.yaw += dy; cam.pitch = Math.min(1.2, Math.max(0.12, cam.pitch + dp)); }
  function zoom(f) { cam.dist = Math.min(7, Math.max(1.2, cam.dist * f)); }
  const pv = new THREE.Vector3();
  // Screen position of a point in the scene, for markers drawn over the view.
  function project(x, y, z) {
    pv.set(x, y, z).project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: (pv.x + 1) / 2 * rect.width, y: (1 - pv.y) / 2 * rect.height, ok: pv.z < 1 && Math.abs(pv.x) < 1.2 && Math.abs(pv.y) < 1.2 };
  }
  function overview(on) { cam.over = on; }
  function groundPoint(clientX, clientY, y) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -0.02) return null;
    const t = (y - o.y) / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  let last = performance.now(), slowSum = 0, slowN = 0, lastRaw = performance.now();
  const tint = new THREE.Color();
  // The flag fades out when your ball is close to the cup, so it never hides the putt.
  let flagGoal = 1;
  function flagFade(d) { flagGoal = d < 1.6 ? 0.18 : 1; }
  function frame(T, idle) {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!hole) { renderer.render(scene, camera); return; }
    // Obstacles follow the hole clock, so they match the physics exactly.
    for (const sp of course.userData.spinners) sp.rot.rotation.y = -spinAngle(sp.s, T);
    for (const sl of course.userData.sliders) { const [x, z] = slidePos(sl.s, T); sl.m.position.set(x, sl.s.y + 0.085, z); }
    for (const b of course.userData.bumpers) { if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 4); const s = 1 + b.pulse * 0.25; b.g.scale.set(s, 1, s); }
    for (const b of course.userData.springs) { b.pulse = Math.max(0, b.pulse - dt * 3.5); b.g.children[1].position.y = 0.04 + b.pulse * 0.16; }
    for (const p of course.userData.portals) p.rotation.y = now / 260;
    for (const c of coins) if (c.visible) c.rotation.y = now / 420;
    if (weather.visible && weather.userData.fall) { const w = weather.geometry.attributes.position; for (let i = 1; i < w.array.length; i += 3) { w.array[i] -= dt * (0.5 + (i % 7) * 0.09); if (w.array[i] < -0.4) w.array[i] = 8.6; } w.needsUpdate = true; }
    if (puffs.length || trail.count) {
      for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt) > 0.75) puffs.splice(i, 1);
      puffs.forEach((p, i) => { const s = R * 0.72 * (1 - p.t / 0.75); m4tmp.makeScale(s, s, s).setPosition(p.x, p.y, p.z); trail.setMatrixAt(i, m4tmp); trail.setColorAt(i, tint.set(p.col)); });
      trail.count = puffs.length; trail.instanceMatrix.needsUpdate = true; trail.instanceColor.needsUpdate = true;
    }
    // If frames are slow, draw fewer pixels.
    slowSum += now - lastRaw; lastRaw = now; if (++slowN >= 45) { const avg = slowSum / slowN; slowSum = slowN = 0; if (avg > 23 && avg < 400 && scale > 0.6) { scale = Math.max(0.6, scale * 0.85); resize(); } }
    course.userData.boostMat.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(now / 180));
    const flag = course.userData.flag, fp = flag.geometry.attributes.position, base = flag.userData.base;
    for (let i = 0; i < fp.count; i++) { const x = base[i * 3]; fp.array[i * 3 + 2] = Math.sin(now / 260 + x * 9) * 0.04 * x * 3; }
    fp.needsUpdate = true;
    const fo = flag.material.opacity + (flagGoal - flag.material.opacity) * Math.min(1, dt * 6);
    flag.material.opacity = course.userData.pole.material.opacity = fo;
    flag.castShadow = course.userData.pole.castShadow = fo > 0.6 && !low;
    for (const b of balls.values()) {
      b.mark.position.y = 0.32 + Math.sin(now / 300) * 0.03;
      b.ring.visible = b.ready;
      if (b.ready) { const s = 1 + 0.12 * Math.sin(now / 220); b.ring.scale.set(s, 1, s); b.ring.position.y = -R + 0.006; }
    }
    if (confetti.count) {
      let alive = 0;
      const e = new THREE.Euler();
      bits.forEach((b, i) => {
        b.vy -= 7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.w * dt;
        if (b.y > BASE_Y) alive++;
        m4tmp.compose(pos2.set(b.x, b.y, b.z), q2.setFromEuler(e.set(b.r, b.r * 0.7, 0)), one);
        confetti.setMatrixAt(i, m4tmp);
      });
      confetti.instanceMatrix.needsUpdate = true;
      if (!alive) confetti.count = 0;
    }
    if (splashT < 1) {
      splashT += dt * 1.6;
      const s = 1 + splashT * 4;
      splashRing.scale.set(s, 1, s);
      splashRing.material.opacity = 0.8 * (1 - splashT);
    } else splashRing.material.opacity = 0;

    // Camera
    let gx = cam.gx, gy = cam.gy, gz = cam.gz, dist = cam.dist, pitch = cam.pitch, yaw = cam.yaw;
    if (idle) {
      // Menus: turn slowly round the hole, framed to the right of the menu panel.
      cam.spin += dt * 0.1; yaw = cam.spin;
      const side = innerWidth > 700 ? Math.max(hole.w, hole.h) * 0.32 : 0;
      gx = hole.w / 2 + Math.sin(yaw) * side; gz = hole.h / 2 - Math.cos(yaw) * side; gy = 0;
      dist = Math.max(hole.w, hole.h) * 0.95 + 3.5; pitch = 0.5;
    }
    else if (cam.over) { gx = hole.w / 2; gz = hole.h / 2; gy = 0.2; dist = Math.max(hole.w, hole.h) * 0.95 + 2.5; pitch = 1.12; }
    else if (cam.cine) {
      const a = Math.atan2(hole.start.z - hole.cup.z, hole.start.x - hole.cup.x) + 0.7;
      camera.position.set(hole.cup.x + Math.cos(a) * 1.5, hole.cup.y + 1.1, hole.cup.z + Math.sin(a) * 1.5);
      cam.lx = cam.lx === undefined ? cam.gx : cam.lx + (cam.gx - cam.lx) * Math.min(1, dt * 8); cam.lz = cam.lz === undefined ? cam.gz : cam.lz + (cam.gz - cam.lz) * Math.min(1, dt * 8);
      camera.lookAt(cam.lx, cam.gy, cam.lz); renderer.render(scene, camera); return;
    }
    cam.lx = cam.lz = undefined;
    if (cam.fly && !idle) {
      cam.fly = Math.min(1, cam.fly + dt / 2.3); const e = cam.fly * cam.fly * (3 - 2 * cam.fly);
      gx = hole.cup.x + (gx - hole.cup.x) * e; gz = hole.cup.z + (gz - hole.cup.z) * e; gy = hole.cup.y + (gy - hole.cup.y) * e; yaw += (1 - e) * 1.5; dist = 3.4 + (dist - 3.4) * e + Math.sin(e * Math.PI) * 2.2; pitch = 0.42 + (pitch - 0.42) * e + Math.sin(e * Math.PI) * 0.35;
      cam.tx = gx; cam.ty = gy; cam.tz = gz; cam.d = dist; cam.p = pitch; if (cam.fly >= 1) cam.fly = 0;
    }
    const k = 1 - Math.exp(-dt * (cam.over || idle ? 5 : 9));
    cam.tx += (gx - cam.tx) * k; cam.ty += (gy - cam.ty) * k; cam.tz += (gz - cam.tz) * k;
    cam.d = cam.d === undefined ? dist : cam.d + (dist - cam.d) * k;
    cam.p = cam.p === undefined ? pitch : cam.p + (pitch - cam.p) * k;
    const fx = Math.cos(yaw), fz = Math.sin(yaw), cp = Math.cos(cam.p) * cam.d;
    camera.position.set(cam.tx - fx * cp, cam.ty + Math.sin(cam.p) * cam.d + 0.1, cam.tz - fz * cp);
    camera.lookAt(cam.tx, cam.ty + 0.1, cam.tz);
    renderer.render(scene, camera);
  }
  const pos2 = new THREE.Vector3(), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

  function setLow(v) {
    low = v;
    resize();
    if (hole) { const P = hole; build(P); }
  }

  return { setCoins, takeCoin, setGuide, spring, fly, cinema, project, flagFade, build, setBalls, placeBall, setAim, burst, splash, bump, follow, face, orbit, zoom, overview, groundPoint, frame, setLow, cam,
    get hole() { return hole; } };
}
