// Shared by the 3D games: saved settings, sounds, party connections, and a 3D stage that
// lowers its own detail when a device struggles.
import * as THREE from '../vendor/three-0.170.0.module.min.js';
import { vault } from './vault.js';
import { partyUrl, kickHtml, onKick } from './party.js';
export { vault };
export { THREE };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export function setText(el, v) { v = String(v); if (el && el.dataset.v !== v) { el.dataset.v = v; el.textContent = v; } }
export function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800);
}
export const seg = (name, list, now) => `<div class="seg" role="group">${list.map(([v, l]) => `<button type="button" data-seg="${name}" data-v="${v}" class="${String(v) === String(now) ? 'on' : ''}" aria-pressed="${String(v) === String(now)}">${l}</button>`).join('')}</div>`;

// ---------- settings, encrypted on this device with a key the page can't read out

// ---------- sound, all made on the spot so nothing is downloaded
export const audio = {
  ctx: null, out: null, muted: false, buf: null, level: 0.5,
  unlock() {
    if (!this.ctx) try {
      this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : this.level; this.out.connect(this.ctx.destination);
      this.buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate); const d = this.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : this.level; },
  loud(v) { this.level = v; this.mute(this.muted); },
  tone(freq, dur, { type = 'sine', vol = 0.3, to = 0, at = 0 } = {}) {
    if (!this.ctx || this.muted || vol < 0.004) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, { vol = 0.3, freq = 1000, to = 0, q = 1, at = 0, type = 'bandpass' } = {}) {
    if (!this.ctx || this.muted || vol < 0.004) return;
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.buf; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, dur + 0.02);
  },
  // A sound that keeps going and is steered while it plays (engines, boost).
  hum(type, freq, filter) {
    if (!this.ctx) return null;
    const g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); let s;
    if (type === 'noise') { s = this.ctx.createBufferSource(); s.buffer = this.buf; s.loop = true; } else { s = this.ctx.createOscillator(); s.type = type; s.frequency.value = freq; }
    f.type = 'lowpass'; f.frequency.value = filter; g.gain.value = 0; s.connect(f).connect(g).connect(this.out); s.start();
    const T = () => this.ctx.currentTime;
    return { vol: (v) => g.gain.setTargetAtTime(this.muted ? 0 : v, T(), 0.05), pitch: (v) => s.frequency?.setTargetAtTime(v, T(), 0.05), stop: () => { g.gain.setTargetAtTime(0, T(), 0.03); setTimeout(() => { try { s.stop(); g.disconnect(); } catch {} }, 250); } };
  }
};

// ---------- merged coloured shapes: a whole building or car becomes one draw call
export class Shape {
  constructor() { this.p = []; this.c = []; this.n = []; this.k = new THREE.Color(); }
  tri(a, b, c, col, shade = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c); this.k.set(col);
    for (let i = 0; i < 3; i++) { const s = Array.isArray(shade) ? shade[i] : shade; this.c.push(this.k.r * s, this.k.g * s, this.k.b * s); this.n.push(nx, ny, nz); }
    return this;
  }
  quad(a, b, c, d, col, s = 1) { const g = Array.isArray(s) ? s : [s, s, s, s]; return this.tri(a, b, c, col, [g[0], g[1], g[2]]).tri(a, c, d, col, [g[0], g[2], g[3]]); }
  // A box, optionally narrower at the top (tx, tz are how far each top edge moves in).
  box(x, y, z, w, h, d, col, { tx = 0, tz = 0, sx = 0, foot = 1 } = {}) {
    const a = w / 2, b = d / 2, y0 = y, y1 = y + h, A = [x - a, y0, z - b], B = [x + a, y0, z - b], C = [x + a, y0, z + b], D = [x - a, y0, z + b], ta = a - tx, tb = b - tz;
    const E = [x - ta + sx, y1, z - tb], F = [x + ta + sx, y1, z - tb], G = [x + ta + sx, y1, z + tb], H = [x - ta + sx, y1, z + tb], f = [foot, foot, 1, 1];
    this.quad(E, H, G, F, col); this.quad(A, B, C, D, col);
    this.quad(D, C, G, H, col, f); this.quad(B, A, E, F, col, f); this.quad(C, B, F, G, col, f); this.quad(A, D, H, E, col, f);
    return this;
  }
  // A cylinder lying along an axis: 0 = x, 1 = y, 2 = z.
  tube(x, y, z, r, len, axis, col, sides = 12, r2 = r, cap = col) {
    const at = (k, e) => { const t = k / sides * Math.PI * 2, R = e < 0 ? r : r2, u = Math.cos(t) * R, v = Math.sin(t) * R, w = e * len / 2; return axis === 0 ? [x + w, y + u, z + v] : axis === 1 ? [x + v, y + w, z + u] : [x + u, y + v, z + w]; };
    const mid = (e) => (axis === 0 ? [x + e * len / 2, y, z] : axis === 1 ? [x, y + e * len / 2, z] : [x, y, z + e * len / 2]);
    for (let k = 0; k < sides; k++) { this.quad(at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1), col); this.tri(mid(1), at(k, 1), at(k + 1, 1), cap); this.tri(mid(-1), at(k + 1, -1), at(k, -1), cap); }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat) { return new THREE.Mesh(this.geo(), mat); }
}
export const lambert = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });

// ---------- the stage
// quality: 'auto' watches how long frames take and trades resolution first, then effects, to stay smooth.
export function stage(canvas, { fov = 70, near = 0.1, far = 300 } = {}) {
  const weak = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !weak, alpha: true, powerPreference: weak ? 'default' : 'high-performance', stencil: false });
  renderer.setClearColor(0, 0); renderer.info.autoReset = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  const S = { renderer, scene, camera, scale: weak ? 0.8 : 1, lite: weak, quality: 'auto', fps: 60, onLite: null };
  const cap = () => Math.min(devicePixelRatio || 1, weak ? 1 : 1.5);
  const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(cap() * S.scale); renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
  addEventListener('resize', size); size();
  let sum = 0, n = 0, calm = 0;
  S.setQuality = (q) => { S.quality = q; S.scale = q === 'low' ? 0.55 : q === 'high' ? 1 : weak ? 0.8 : 1; S.lite = q === 'low' || (q === 'auto' && weak); size(); S.onLite?.(S.lite); };
  S.render = (ms) => {
    renderer.render(scene, camera);
    if (ms > 250) return;
    sum += ms; if (++n < 40) return;
    const avg = sum / n; S.fps = 1000 / avg; sum = 0; n = 0;
    if (S.quality !== 'auto') return;
    if (avg > 21 && S.scale > 0.5) { S.scale = Math.max(0.5, S.scale * (avg > 30 ? 0.75 : 0.87)); calm = 0; if (S.scale < 0.75 && !S.lite) { S.lite = true; S.onLite?.(true); } size(); }
    else if (avg < 17.6 && S.scale < (weak ? 0.9 : 1) && ++calm > 9) { S.scale = Math.min(1, S.scale * 1.08); calm = -14; size(); }
  };
  const v = new THREE.Vector3();
  S.toScreen = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; };
  return S;
}

// A small picture of one thing, drawn with the stage's own renderer.
export function portrait(S, thing, { w = 300, h = 200, from = [3, 1.4, 3], at = [0, 0, 0], fov = 32 } = {}) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 50), t = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), R = S.renderer, px = new Uint8Array(w * h * 4);
  sc.add(thing, new THREE.HemisphereLight('#ffffff', '#5b678f', 2.3)); const d = new THREE.DirectionalLight('#ffffff', 2.2); d.position.set(3, 6, 5); sc.add(d);
  cam.position.set(...from); cam.lookAt(...at); R.setRenderTarget(t); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(t, 0, 0, w, h, px); R.setRenderTarget(null); t.dispose(); thing.removeFromParent();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = (y * w + x) * 4; for (let i = 0; i < 3; i++) im.data[b + i] = 255 * Math.min(1, (px[a + i] / 255) ** (1 / 2.2)); im.data[b + 3] = px[a + 3]; }
  g.putImageData(im, 0, 0); return c.toDataURL();
}

// Many small coloured cubes in one draw call: sparks, smoke, paint drops, confetti.
export function particles(scene, max = 260) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), max), list = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), k = new THREE.Color();
  m.frustumCulled = false; m.count = 0; m.setColorAt(0, k); scene.add(m);
  return {
    max,
    add(x, y, z, vx, vy, vz, { size = 0.2, life = 0.6, col = '#fff', grav = 0, drag = 0, grow = -1 } = {}) { if (list.length >= this.max) list.shift(); list.push({ x, y, z, vx, vy, vz, size, life, t: 0, col, grav, drag, grow, r: Math.random() * 6 }); },
    burst(x, y, z, n, speed, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = speed * (0.35 + Math.random() * 0.65), h = Math.sqrt(1 - u * u); this.add(x, y, z, Math.cos(a) * h * s, u * s + (o.up || 0), Math.sin(a) * h * s, { ...o, col: Array.isArray(o.col) ? o.col[i % o.col.length] : o.col, size: (o.size || 0.2) * (0.6 + Math.random() * 0.8), life: (o.life || 0.6) * (0.6 + Math.random() * 0.6) }); } },
    step(dt) {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= list[i].life) list.splice(i, 1);
      for (const p of list) {
        p.vy -= p.grav * dt; const d = 1 - p.drag * dt; p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 5;
        const f = p.t / p.life, s = p.size * Math.max(0.01, p.grow < 0 ? 1 - f : 1 + p.grow * f) * (p.grow > 0 && f > 0.6 ? (1 - f) / 0.4 : 1);
        M.compose(P.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.r, p.r * 0.7, 0)), S.set(s, s, s)); m.setMatrixAt(n, M); m.setColorAt(n++, k.set(p.col));
      }
      m.count = n; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    clear() { list.length = 0; m.count = 0; }
  };
}
// Soft round shadows under things, in one draw call. Much cheaper than real shadows.
export function blobs(scene, max) {
  const g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max), M = new THREE.Matrix4();
  m.frustumCulled = false; m.count = 0; scene.add(m);
  return { start() { m.count = 0; }, put(x, y, z, r) { if (m.count >= max) return; M.makeScale(r, 1, r).setPosition(x, y, z); m.setMatrixAt(m.count++, M); }, end() { m.instanceMatrix.needsUpdate = true; } };
}

// ---------- parties
export const goodName = (n) => /^[A-Za-z0-9_ ]{2,16}$/.test(n);
export function party(slug, on) {
  const P = { ws: null, me: 0, host: 0, code: '', lobby: null, leaving: false,
    async join(target, nick) {
      P.leave(); P.leaving = false; P.lobby = null;
      on.wait(target === 'NEW' ? 'Making your party' : 'Joining');
      let opened = false;
      const sock = P.ws = new WebSocket(partyUrl(slug, target, { nick }));
      sock.onopen = () => { opened = true; };
      sock.onmessage = (e) => {
        if (sock !== P.ws) return;
        const m = JSON.parse(e.data);
        if (m.t === 'hello') { P.me = m.you; P.code = m.code; P.host = m.host; on.hello?.(); }
        else if (m.t === 'lobby') { P.host = m.host; P.lobby = m; on.lobby(m); }
        else on.message(m);
      };
      sock.onclose = (e) => {
        if (sock !== P.ws) return;
        P.ws = null; if (P.leaving) return;
        on.closed(e.code === 4001 ? 'The host removed you from the party.' : e.code === 4002 ? 'You joined from somewhere else, so this tab left.' : opened ? 'The connection to the party was lost.' : target === 'NEW' ? 'Could not connect. Try again in a moment.' : 'Could not join. Check the code: the party may be full or finished.');
      };
    },
    send(m) { if (P.ws?.readyState === 1) P.ws.send(JSON.stringify(m)); },
    leave() { P.leaving = true; const w = P.ws; P.ws = null; try { w?.close(); } catch {} },
    get boss() { return P.me === P.host; }
  };
  onKick((id) => P.send({ t: 'kick', id: Number(id) }));
  return P;
}
// Controls people can change. list: [id, label, [first key, second key]]. Mouse buttons count as keys called Mouse0 to Mouse4.
const NAMES = { ShiftLeft: 'Shift', ControlLeft: 'Ctrl', Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Side button 1', Mouse4: 'Side button 2', Backquote: 'Top left', Minus: 'Minus', Equal: 'Equals', BracketLeft: 'Left bracket', BracketRight: 'Right bracket', Semicolon: 'Semicolon', Quote: 'Quote', Backslash: 'Backslash', IntlBackslash: 'Backslash', Comma: 'Comma', Period: 'Full stop', Slash: 'Slash', CapsLock: 'Caps lock' };
export const keyCode = (c) => ({ ShiftRight: 'ShiftLeft', ControlRight: 'ControlLeft', NumpadEnter: 'Enter' }[c] || c);
export const keyName = (c) => (!c ? 'None' : NAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Pad '));
export function binder(list, prefs, save) {
  const held = new Set(), map = new Map(), first = Object.fromEntries(list.map(([id, , d]) => [id, [d[0] || '', d[1] || '']]));
  let stop = null;
  const get = (id) => prefs.binds[id] || first[id], build = () => { map.clear(); for (const [id] of list) for (const c of get(id)) if (c) map.set(c, id); };
  const B = {
    held, on: (c) => map.get(keyCode(c)), is: (id) => get(id).some((c) => c && held.has(c)), name: (id) => get(id).filter(Boolean).map(keyName).join(' or ') || 'None', one: (id) => keyName(get(id).find(Boolean)),
    check() { const old = prefs.binds, ok = {}; if (old && typeof old === 'object') for (const [id] of list) if (Array.isArray(old[id]) && old[id].length === 2 && old[id].every((c) => typeof c === 'string' && c.length < 20)) ok[id] = old[id]; prefs.binds = ok; build(); },
    // What a key or mouse event says is really still down. Some releases are never reported on their own.
    sync(e) { if (!e.shiftKey) held.delete('ShiftLeft'); if (!e.ctrlKey) held.delete('ControlLeft'); if (e.buttons !== undefined) [1, 4, 2, 8, 16].forEach((b, i) => { if (!(e.buttons & b)) held.delete('Mouse' + i); }); },
    html: () => `<div class="binds">${list.map(([id, label]) => `<div><span>${label}</span>${[0, 1].map((s) => `<button type="button" data-bind="${id}" data-slot="${s}" class="${get(id)[s] ? '' : 'none'}" aria-label="${label}, ${s ? 'second' : 'first'} key">${keyName(get(id)[s])}</button>`).join('')}</div>`).join('')}</div><div class="bindfoot"><p class="note">Press a box, then the key or mouse button you want. Esc cancels and Backspace empties it.</p><button class="btn quiet small" type="button" data-unbind>Reset all</button></div>`,
    wire(root) {
      const box = $('.binds', root).parentElement, draw = () => { const t = document.createElement('div'); t.innerHTML = B.html(); $('.binds', box).replaceWith($('.binds', t)); B.wire(root); };
      $('[data-unbind]', root).onclick = () => { stop?.(); prefs.binds = {}; build(); save(); draw(); };
      $$('[data-bind]', root).forEach((b) => b.onclick = () => {
        stop?.(); const id = b.dataset.bind, s = Number(b.dataset.slot); b.classList.add('wait'); b.textContent = 'Press a key';
        const quiet = (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, done = (code) => {
          stop(); if (code !== undefined) {
            if (code) for (const [o] of list) if (get(o).includes(code)) prefs.binds[o] = get(o).map((c) => (c === code ? '' : c));   // one key does one thing
            const v = get(id).slice(); v[s] = code; prefs.binds[id] = v; build(); save();
          } if (box.isConnected) draw();
        };
        const key = (e) => { quiet(e); if (e.code === 'Escape') return done(); if (e.code === 'Backspace') return done(''); if (!e.code || /^(Alt|Meta|OS|F\d|Context|Print|Browser|Audio|Launch)/.test(e.code)) { toast('That key is needed by your device. Try another.'); return; } done(keyCode(e.code)); };
        const press = (e) => { quiet(e); const eat = (x) => quiet(x), off = () => { removeEventListener('click', eat, true); removeEventListener('contextmenu', eat, true); removeEventListener('auxclick', eat, true); }; for (const t of ['click', 'contextmenu', 'auxclick']) addEventListener(t, eat, true); addEventListener('mouseup', () => setTimeout(off, 60), { once: true, capture: true }); done('Mouse' + e.button); };
        addEventListener('keydown', key, true); addEventListener('mousedown', press, true); stop = () => { removeEventListener('keydown', key, true); removeEventListener('mousedown', press, true); stop = null; };
      });
    },
  };
  B.check(); return B;
}
export function partyPanel(name) {
  return `<div class="pgrid"><div class="pcol"><label class="field"><span>Your name</span><input id="nick" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(name)}"></label>
    <button class="btn alt" id="create" type="button">Create a party</button></div>
    <div class="or">or</div>
    <div class="pcol"><label class="field"><span>Party code</span><input id="code" maxlength="6" autocomplete="off" spellcheck="false" placeholder="CODE"></label><button class="btn quiet" id="join" type="button">Join</button></div></div>
    <p class="note">Create a party to get a code, then share it with your friends.</p>`;
}
// The code as six tiles that copy themselves when pressed.
export const codeTiles = (code) => `<button class="codes" id="copy" type="button" aria-label="Copy the party code"><span>Code</span>${[...code].map((c) => `<b>${esc(c)}</b>`).join('')}<em>Copy</em></button>`;
export function wireCode(code) { $('#copy').onclick = () => navigator.clipboard?.writeText(code).then(() => toast('Code copied'), () => toast(code)); }
export function wirePartyPanel(P, prefs, save) {
  const nick = () => { const n = $('#nick').value.replace(/\s+/g, ' ').trim(); if (!goodName(n)) { toast('Pick a name first: 2 to 16 letters or numbers.'); $('#nick').focus(); return ''; } prefs.name = n; save(); return n; };
  $('#nick').onchange = (e) => { prefs.name = e.target.value.trim().slice(0, 16); save(); };
  $('#create').onclick = () => { const n = nick(); if (n) P.join('NEW', n); };
  const code = $('#code');
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); };
  const go = () => { if (code.value.length !== 6) { toast('A party code is 6 letters.'); code.focus(); return; } const n = nick(); if (n) P.join(code.value, n); };
  $('#join').onclick = go; code.onkeydown = (e) => { if (e.key === 'Enter') go(); };
}
export const kickButton = (P, p) => (P.boss && p.id !== P.me ? kickHtml(p.id, p.name) : '');
