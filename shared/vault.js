// Settings kept on this device, encrypted.
export function vault(name, data) {
  let keyP = null, chain = Promise.resolve();
  const open = () => new Promise((ok, no) => { const r = indexedDB.open('browser-games', 1); r.onupgradeneeded = () => r.result.createObjectStore('keys'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const key = () => keyP || (keyP = (async () => {
    const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), db = await open();
    try {
      return await new Promise((ok, no) => {
        const tx = db.transaction('keys', 'readwrite'), st = tx.objectStore('keys'), r = st.get(name); let found;
        r.onsuccess = () => { found = r.result || made; if (!r.result) st.put(found, name); };
        tx.oncomplete = () => ok(found); tx.onerror = tx.onabort = () => no(tx.error || new Error('storage'));
      });
    } finally { db.close(); }
  })().catch((e) => { keyP = null; throw e; }));
  const from = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), to = (b) => btoa(String.fromCharCode(...b));
  return {
    async load() {
      try {
        const env = JSON.parse(localStorage.getItem('browser-games:' + name) || 'null'); if (!env) return;
        const got = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: from(env.i) }, await key(), from(env.d))));
        for (const k of Object.keys(data)) if (typeof got[k] === typeof data[k]) data[k] = got[k];
      } catch {}
    },
    save() {
      const text = JSON.stringify(data);
      chain = chain.then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12)), d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(text));
        localStorage.setItem('browser-games:' + name, JSON.stringify({ v: 1, i: to(iv), d: to(new Uint8Array(d)) }));
      }).catch(() => {});
    }
  };
}
