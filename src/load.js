// Everything the night has to download. Each file gets several tries, so one dropped request never stops the game,
// and they come in three groups: what the first scenes need, then the rest of the house, then the other sounds. A group only starts when
// the one before it is in, so nothing that can wait slows down what cannot.
/* global __PACKED__, __BYTES__, __MORE__ */
const PACKED = typeof __PACKED__ !== 'undefined' ? __PACKED__ : '', TOTAL = [typeof __BYTES__ !== 'undefined' ? __BYTES__ : 5.6e6, typeof __MORE__ !== 'undefined' ? __MORE__ : 3.9e6];
const url = (p) => (PACKED ? new URL(`${PACKED}/${p}${/\.(glb|wasm)$/.test(p) ? '.gz' : ''}`, document.baseURI) : new URL('../assets/' + p, import.meta.url)).href, nap = (ms) => new Promise((f) => setTimeout(f, ms));
const files = new Map(), rows = [[], [], []], going = [0, 0, 0], bytes = [0, 0, 0]; let busy = 0, room = 12, open = false, report = () => {};
// report(how far along the group is, which group)
export const onProgress = (f) => { report = f; };
// everything the start needs has been asked for: the rest may follow
export const release = () => { open = true; next(); };

const fetchOnce = async (p, g) => {
  const stop = new AbortController(); let got = 0, idle = setTimeout(() => stop.abort(), 20000); const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(), 20000); };
  try {
    const r = await fetch(url(p), { signal: stop.signal, priority: g || !/wasm|room_light/.test(p) ? 'low' : 'high' }); if (!r.ok) throw new Error(`${r.status} ${p}`); const parts = [], reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(value); got += value.length; bytes[g] += value.length; if (g < 2) report(Math.min(1, bytes[g] / TOTAL[g]), g); }
    const all = new Blob(parts); if (!got) throw new Error('empty ' + p); const head = new Uint8Array(await all.slice(0, 2).arrayBuffer());
    return await (head[0] === 0x1f && head[1] === 0x8b ? new Response(all.stream().pipeThrough(new DecompressionStream('gzip'))) : all).arrayBuffer();
  } catch (e) { bytes[g] -= got; throw e; } finally { clearTimeout(idle); }
};
const run = async ({ p, yes, no }, g) => {
  busy++; going[g]++; let err; for (const wait of [0, 400, 1200, 3000, 6000]) { if (wait) await nap(wait); if (navigator.onLine === false) await Promise.race([nap(30000), new Promise((f) => addEventListener('online', f, { once: true }))]); try { yes(await fetchOnce(p, g)); err = null; break; } catch (e) { err = e; } }
  if (err) no(err); busy--; going[g]--; next();
};
const next = () => { while (busy < room) { let g = 0; while (g < 3 && !rows[g].length) { if (going[g] || !open) return; g++; } if (g > 2) return; run(rows[g].shift(), g); } };
export function grab(p, g = 0) { if (!files.has(p)) { files.set(p, new Promise((yes, no) => { rows[g].push({ p, yes, no }); queueMicrotask(next); })); files.get(p).catch(() => {}); } return files.get(p); }

// a picture as an <img>, decoded before anybody needs it
export async function picture(p) { const i = new Image(), src = URL.createObjectURL(new Blob([await grab(p)], { type: 'image/' + p.split('.').pop() })); const there = new Promise((yes, no) => { i.onload = yes; i.onerror = no; }); i.src = src; await there; /* a tab in the background may never finish decoding, so do not wait for it for long */ await Promise.race([i.decode().catch(() => {}), nap(document.hidden ? 0 : 2500)]); URL.revokeObjectURL(src); return i; }
// nothing can be built without the physics engine: until it is in, only the light in the room (the next file asked for) may share the line with it
if (PACKED) { room = 2; const all = () => { room = 12; next(); }; (globalThis.__wasm = grab('rapier.wasm')).then(all, all); }
