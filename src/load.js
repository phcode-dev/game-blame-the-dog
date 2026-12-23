// Everything the night has to download. Each file gets several tries, so one dropped request never stops the game,
// and sounds wait at the back of the queue so they do not hold up the picture.
/* global __PACKED__, __BYTES__ */
const PACKED = typeof __PACKED__ !== 'undefined' ? __PACKED__ : '', TOTAL = typeof __BYTES__ !== 'undefined' ? __BYTES__ : 13e6;
const url = (p) => (PACKED ? new URL(`${PACKED}/${p}${/\.(glb|wasm)$/.test(p) ? '.gz' : ''}`, document.baseURI) : new URL('../assets/' + p, import.meta.url)).href, nap = (ms) => new Promise((f) => setTimeout(f, ms));
const files = new Map(), first = [], later = []; let busy = 0, bytes = 0, report = () => {};
export const onProgress = (f) => { report = f; };

const fetchOnce = async (p) => {
  const stop = new AbortController(); let got = 0, idle = setTimeout(() => stop.abort(), 20000); const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(), 20000); };
  try {
    const r = await fetch(url(p), { signal: stop.signal }); if (!r.ok) throw new Error(`${r.status} ${p}`); const parts = [], reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(value); got += value.length; if (!/^sfx/.test(p)) { bytes += value.length; report(Math.min(1, bytes / TOTAL)); } }
    const all = new Blob(parts); if (!got) throw new Error('empty ' + p); const head = new Uint8Array(await all.slice(0, 2).arrayBuffer());
    return await (head[0] === 0x1f && head[1] === 0x8b ? new Response(all.stream().pipeThrough(new DecompressionStream('gzip'))) : all).arrayBuffer();
  } catch (e) { if (!/^sfx/.test(p)) bytes -= got; throw e; } finally { clearTimeout(idle); }
};
const run = async ({ p, yes, no }) => {
  busy++; let err; for (const wait of [0, 400, 1200, 3000, 6000]) { if (wait) await nap(wait); if (navigator.onLine === false) await Promise.race([nap(30000), new Promise((f) => addEventListener('online', f, { once: true }))]); try { yes(await fetchOnce(p)); err = null; break; } catch (e) { err = e; } }
  if (err) no(err); busy--; next();
};
const next = () => { while (busy < 12 && (first.length || later.length)) run(first.shift() || later.shift()); };
export function grab(p, wait = false) { if (!files.has(p)) { files.set(p, new Promise((yes, no) => { (wait ? later : first).push({ p, yes, no }); queueMicrotask(next); })); files.get(p).catch(() => {}); } return files.get(p); }

// a picture as an <img>, decoded before anybody needs it
export async function picture(p) { const i = new Image(), src = URL.createObjectURL(new Blob([await grab(p)], { type: 'image/' + p.split('.').pop() })); const there = new Promise((yes, no) => { i.onload = yes; i.onerror = no; }); i.src = src; await there; /* a tab in the background may never finish decoding, so do not wait for it for long */ await Promise.race([i.decode().catch(() => {}), nap(document.hidden ? 0 : 2500)]); URL.revokeObjectURL(src); return i; }
if (PACKED) globalThis.__wasm = grab('rapier.wasm');
