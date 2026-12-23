// Encrypted preferences and best scores (AES-GCM, non-extractable key kept in IndexedDB), in this browser only.
import { HOLES } from './course.js';
import { SKINS, TRAILS } from './looks.js';
const DB_NAME = 'browser-games', STORE = 'keys', STORE_KEY = 'browser-games:random-mini-golf', VAULT_KEY = 'random-mini-golf';
// best: fewest strokes per hole. rd: best round against par, stored as 100 + difference (0 means none yet).
export const P = { mute: false, low: false, best: HOLES.map(() => 0), rd: 0, played: 0, coins: 0, skins: [0, 1], trails: [0], skin: 1, trail: 0, day: '', dayBest: 0, dayDone: false, wins: 0, rivals: 3, level: 1, len: 9 };
let keyPromise = null, chain = Promise.resolve();

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function key() {
  if (!keyPromise) keyPromise = (async () => {
    const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE), req = store.get(VAULT_KEY);
        let found;
        req.onsuccess = () => { found = req.result || made; if (!req.result) store.put(found, VAULT_KEY); };
        tx.oncomplete = () => resolve(found);
        tx.onerror = tx.onabort = () => reject(tx.error || new Error('storage unavailable'));
      });
    } finally { db.close(); }
  })().catch((err) => { keyPromise = null; throw err; });
  return keyPromise;
}
const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const whole = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;

export async function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const env = JSON.parse(raw);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(env.i) }, await key(), fromB64(env.d));
    const data = JSON.parse(new TextDecoder().decode(plain));
    P.mute = !!data.mute;
    P.low = !!data.low;
    if (Array.isArray(data.best)) P.best = HOLES.map((_, i) => (whole(data.best[i], 10) ? data.best[i] : 0));
    if (whole(data.rd, 200)) P.rd = data.rd;
    for (const k of ['played', 'coins', 'wins']) if (whole(data[k], 1e9)) P[k] = data[k];
    const list = (v, n, base) => [...new Set([...base, ...(Array.isArray(v) ? v.filter((x) => whole(x, n - 1)) : [])])];
    P.skins = list(data.skins, SKINS.length, [0, 1]); P.trails = list(data.trails, TRAILS.length, [0]);
    if (P.skins.includes(data.skin)) P.skin = data.skin;
    if (P.trails.includes(data.trail)) P.trail = data.trail;
    if (typeof data.day === 'string' && data.day.length < 12) { P.day = data.day; P.dayBest = whole(data.dayBest, 200) ? data.dayBest : 0; P.dayDone = !!data.dayDone; }
    if ([1, 3, 5].includes(data.rivals)) P.rivals = data.rivals;
    if ([0, 1, 2].includes(data.level)) P.level = data.level;
    if ([3, 6, 9].includes(data.len)) P.len = data.len;
  } catch {}
}
export function savePrefs() {
  const snapshot = JSON.stringify(P);
  chain = chain.then(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(snapshot));
    localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, i: toB64(iv), d: toB64(new Uint8Array(cipher)) }));
  }).catch(() => {});
}
