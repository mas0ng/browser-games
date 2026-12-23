// Card faces for Ditch. Paper cards with a big cut-out suit; trick cards are solid suit colour; wild cards are dark with all four suits.
import { KINDS, SUITS, WILD } from './engine.js';
const P = {
  sun: '<path d="M50 4l9 17 17-9-1 20 20 1-11 17 11 17-20 1 1 20-17-9-9 17-9-17-17 9 1-20-20-1 11-17L5 33l20-1-1-20 17 9z"/>',
  drop: '<path d="M50 3C66 27 84 44 84 64a34 34 0 0 1-68 0C16 44 34 27 50 3z"/>',
  moon: '<path d="M64 5A47 47 0 1 0 95 68 40 40 0 0 1 64 5z"/>',
  leaf: '<path d="M92 6C44 6 10 28 10 64c0 8 2 14 5 19L4 95l7 5 11-11c40 14 72-22 70-83zM26 76C38 54 52 42 70 32 56 48 44 60 34 80z" fill-rule="evenodd"/>'
};
export const SHAPES = [P.sun, P.drop, P.moon, P.leaf];
export const shape = (s, cls = '') => `<svg class="sh ${cls}" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${SHAPES[s]}</svg>`;
const line = (d) => `<svg class="ic" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  nap: line('<path d="M8 12h15L8 32h15"/><path d="M29 26h11L29 41h11" stroke-width="4"/>'),
  turn: line('<path d="M12 40V20a11 11 0 0 1 22 0v18"/><path d="M26 31l8 8 8-8"/>'),
  two: line('<rect x="7" y="13" width="19" height="27" rx="4"/><path d="M19 7h16a5 5 0 0 1 5 5v21"/>'),
  again: line('<path d="M39 24a15 15 0 1 1-5-11"/><path d="M36 4v10H26"/>'),
  swap: line('<path d="M8 17h30M30 8l9 9-9 9"/><path d="M40 34H12M19 26l-8 8 8 8" stroke-width="4"/>'),
  prism: '<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5L44 41H4z" fill="none" stroke="#fff6e4" stroke-width="4" stroke-linejoin="round"/><path d="M24 14l5 9H19z" fill="#ffab24"/><path d="M18 25h6v11h-12z" fill="#22b8dd"/><path d="M25 25h5l6 11H25z" fill="#9a6bff"/></svg>',
  storm: line('<path d="M14 28a9 9 0 0 1 1-18 12 12 0 0 1 22 4 7 7 0 0 1-2 14"/><path d="M26 21l-7 11h9l-6 11" stroke="#ffab24"/>'),
  boom: line('<circle cx="21" cy="29" r="13"/><path d="M31 19l5-5M36 14c2-4 5-4 7-3"/><path d="M41 4v3M45 17l-2-1" stroke="#ffab24"/>')
};
const BIG = { two: '+2', storm: '+3' };
export function cardName(c) { return typeof c.k === 'number' ? `${SUITS[c.s]} ${c.k}` : WILD.has(c.k) ? KINDS[c.k].name : `${KINDS[c.k].name}, ${SUITS[c.s]}`; }
export function face(c, suit = -1) {
  if (typeof c.k === 'number') return `<span class="num">${c.k}</span>${shape(c.s, 'big')}<span class="num low">${c.k}</span>`;
  const label = `<span class="lab">${KINDS[c.k].name}</span>`, big = BIG[c.k] ? `<span class="num plus">${BIG[c.k]}</span>` : '';
  if (WILD.has(c.k)) return `${ICONS[c.k]}${big}<span class="four">${[0, 1, 2, 3].map((i) => `<i class="c${i}${suit === i ? ' on' : ''}">${shape(i)}</i>`).join('')}</span>${label}`;
  return `${ICONS[c.k]}${big}${shape(c.s, 'big')}${label}`;
}
export const cls = (c) => (typeof c.k === 'number' ? `s${c.s}` : WILD.has(c.k) ? 'wild' : `s${c.s} trick`);
export const BACK = `<span class="bk">${[0, 1, 2, 3].map((i) => shape(i)).join('')}</span>`;

const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
// A small paper-cut face for each player, always the same for the same name.
export function avatar(name) {
  const h = hash(name), hue = h % 360, eyes = (h >>> 5) % 4, mouth = (h >>> 8) % 4, hat = (h >>> 11) % 4;
  const E = ['<circle cx="22" cy="31" r="3.4"/><circle cx="42" cy="31" r="3.4"/>', '<path d="M17 32q5-6 10 0M37 32q5-6 10 0" fill="none" stroke="#221b30" stroke-width="3" stroke-linecap="round"/>', '<rect x="15" y="26" width="14" height="9" rx="4"/><rect x="35" y="26" width="14" height="9" rx="4"/><path d="M28 29h8" stroke="#221b30" stroke-width="3"/>', '<circle cx="22" cy="31" r="5.5" fill="#fff"/><circle cx="42" cy="31" r="5.5" fill="#fff"/><circle cx="23.5" cy="32" r="2.7"/><circle cx="43.5" cy="32" r="2.7"/>'][eyes];
  const M = ['<path d="M25 43q7 7 14 0" fill="none" stroke="#221b30" stroke-width="3" stroke-linecap="round"/>', '<path d="M24 42h16q-2 9-8 9t-8-9z"/>', '<path d="M27 45h10" stroke="#221b30" stroke-width="3" stroke-linecap="round"/>', '<circle cx="32" cy="45" r="3.6"/>'][mouth];
  const H = ['', `<path d="M14 20L32 3l18 17z" fill="hsl(${(hue + 150) % 360} 75% 60%)"/>`, `<path d="M13 19q19-20 38 0z" fill="hsl(${(hue + 200) % 360} 70% 55%)"/><path d="M45 19h12" stroke="hsl(${(hue + 200) % 360} 70% 45%)" stroke-width="4" stroke-linecap="round"/>`, `<circle cx="16" cy="14" r="7" fill="hsl(${hue} 70% 52%)"/><circle cx="48" cy="14" r="7" fill="hsl(${hue} 70% 52%)"/>`][hat];
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="25" fill="hsl(${hue} 72% 66%)"/>${H}<g fill="#221b30">${E}${M}</g></svg>`;
}
