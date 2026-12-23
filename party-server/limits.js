// True when this address has asked too often. The limits themselves are in wrangler.toml.
export async function overLimit(env, binding, key) {
  if (!env[binding]) return false;
  try { return !(await env[binding].limit({ key })).success; } catch { return false; }
}

// Caps how many messages one player can send.
export function makeThrottle(max, windowMs) {
  const seen = new WeakMap();
  return (socket) => {
    const now = Date.now();
    let entry = seen.get(socket);
    if (!entry || now - entry.start > windowMs) { entry = { start: now, count: 0 }; seen.set(socket, entry); }
    return ++entry.count <= max;
  };
}
