// The party server for every game in this repo. It hosts rooms, checks who may connect, and serves nothing else.
// Set-up steps are in README.md, under "Setting up party mode".
import { overLimit } from "./limits.js";
export { KartsRoom } from "./kart-rush.js";
export { CarsRoom } from "./car-soccer.js";
export { PaintRoom } from "./paint-blasters.js";
export { DitchRoom } from "./ditch.js";
export { GolfRoom } from "./random-mini-golf.js";

const ROOMS = { karts: "KARTS", cars: "CARS", paint: "PAINT", ditch: "DITCH", golf: "GOLF" };
const CODE = /^[A-Z]{6}$/, TOKEN = /^[a-f0-9]{32}$/;
// Names containing any of these are refused.
const BLOCKED = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'bitch', 'whore', 'slut', 'penis', 'vagina', 'porn', 'sex', 'rape', 'nazi', 'hitler', 'dick', 'cock', 'pussy', 'wank', 'twat', 'retard', 'nonce', 'paedo', 'pedo'];

function newCode() {
  let code = "";
  while (code.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(6))) { if (b < 234) code += String.fromCharCode(65 + (b % 26)); if (code.length === 6) break; }
  return code;
}
function nickname(raw) {
  const n = String(raw || "").replace(/\s+/g, " ").trim();
  if (!/^[A-Za-z0-9_ ]{2,16}$/.test(n)) return "";
  const flat = n.toLowerCase().replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/[^a-z]/g, "");
  return BLOCKED.some((w) => flat.includes(w)) ? "" : n;
}
// Only pages on your own site may connect. A copy running on your own computer always can.
function allowed(origin, env) {
  if (!origin) return false;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "").toLowerCase()).includes(origin.toLowerCase());
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("The party server is running.");
    if (!allowed(request.headers.get("Origin"), env)) return new Response("This site is not in ALLOWED_ORIGINS", { status: 403 });
    const [, game, raw = ""] = url.pathname.split("/"), target = raw.toUpperCase(), create = target === "NEW";
    if (!Object.hasOwn(ROOMS, game)) return new Response("No such game", { status: 404 });
    if (!create && !CODE.test(target)) return new Response("Invalid code", { status: 400 });

    const pass = new URLSearchParams();
    if (game === "golf") {
      const token = url.searchParams.get("token") || "";
      if (!TOKEN.test(token)) return new Response("Invalid request", { status: 400 });
      pass.set("token", token);
    } else {
      const name = nickname(url.searchParams.get("nick"));
      if (!name) return new Response("Pick a different name", { status: 400 });
      pass.set("name", name);
    }
    if (await overLimit(env, "JOIN_LIMIT", request.headers.get("CF-Connecting-IP") || "local")) return new Response("Too many attempts", { status: 429 });

    for (let attempt = 0; attempt < (create ? 5 : 1); attempt++) {
      const code = create ? newCode() : target;
      pass.set("code", code); pass.set("create", create ? "1" : "0");
      const res = await env[ROOMS[game]].getByName(code).fetch(new Request(`${url.origin}/?${pass}`, request));
      if (!create || res.status !== 409) return res;   // 409: that code is already in use, so try another
    }
    return new Response("Could not create a party", { status: 503 });
  }
};
