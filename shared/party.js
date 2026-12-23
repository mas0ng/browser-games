// Party mode, shared by every game that has one: where the server is, the greyed-out button when there
// isn't one, the host's Kick button, and the link back to the list of games.
import { PARTY_SERVER } from '../config.js';

const server = String(PARTY_SERVER || '').trim().replace(/\/+$/, '');
export const partyReady = /^(https?|wss?):\/\/[^/]+/.test(server);
const OFF = 'Party mode is not set up. Ask the site admin to properly configure party mode.';

// partyUrl('karts', 'NEW', { nick: 'Sam' }) makes a party; a six-letter code in place of NEW joins one.
export const partyUrl = (game, target, params) => `${server.replace(/^http/, 'ws')}/${game}/${target}?${new URLSearchParams(params)}`;

// Added to any button that opens party mode.
export const partyAttr = partyReady ? '' : ' data-party-off aria-disabled="true"';
export const partyTab = (html) => html.replace('<button', '<button' + partyAttr);

const style = document.createElement('style');
style.textContent = `
[data-party-off]{opacity:.45!important;filter:grayscale(1)!important;cursor:not-allowed!important}
.kick-btn{height:30px;padding:0 12px;border:1px solid #ff5d6c88;border-radius:10px;background:#00000040;color:#ff9aa3;font-size:12.5px;font-weight:700;cursor:pointer}
.kick-btn.armed{background:#ff5d6c;color:#fff}`;
document.head.append(style);

let timer = 0;
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-party-off]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const t = document.getElementById('toast');
  t.textContent = OFF; t.classList.add('on', 'show');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on', 'show'), 4000);
}, true);

// Host only. The first press asks "Sure?", the second removes the player.
let kick = () => {};
export const onKick = (fn) => { kick = fn; };
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const kickHtml = (id, name) => `<button type="button" class="kick-btn" data-kick="${safe(id)}" aria-label="Remove ${safe(name)} from the party">Kick</button>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-kick]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.classList.contains('armed')) { b.disabled = true; kick(b.dataset.kick); return; }
  b.classList.add('armed'); b.textContent = 'Sure?';
  setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = 'Kick'; } }, 3000);
}, true);
