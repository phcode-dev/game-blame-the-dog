// Getting the picture ready without ever holding the page still. On a computer that has never run the game, every material costs
// 20 to 60 thousandths of a second the first time it is drawn, and there are over a hundred. So they are prepared a few at a time,
// what the first picture needs before anybody can start, everything else (people, broken pieces, Santa) while they watch.
import * as THREE from 'three'; import { ROOM } from './render.js';

const SIZE = 256, STEP = 64, TOP = Math.log2(1 + STEP * STEP), nap = (ms) => new Promise((f) => setTimeout(f, ms)), drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;
export const list = (root, keep = () => true) => { const out = []; root.traverse((o) => { if (drawable(o) && o.material && keep(o)) out.push(o); }); return out; };
export const shown = (o, scene) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; };

// ---------- the light in the room ----------
// The room lights itself: a photograph of it from the middle, in all six directions, is what everything reflects. The room is always
// the same, so the photograph is taken once (open the game with ?bake) and kept as a picture, one direction under the other.
export function ambient(R, img) {
  const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * 6; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const px = x.getImageData(0, 0, SIZE, SIZE * 6).data, half = new Uint16Array(256); for (let i = 0; i < 256; i++) half[i] = THREE.DataUtils.toHalfFloat((2 ** ((i / 255) * TOP) - 1) / STEP); const one = THREE.DataUtils.toHalfFloat(1);
  const faces = []; for (let f = 0; f < 6; f++) { const d = new Uint16Array(SIZE * SIZE * 4), at = f * SIZE * SIZE * 4; for (let i = 0; i < d.length; i += 4) { d[i] = half[px[at + i]]; d[i + 1] = half[px[at + i + 1]]; d[i + 2] = half[px[at + i + 2]]; d[i + 3] = one; } const t = new THREE.DataTexture(d, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; faces.push(t); }
  const cube = new THREE.CubeTexture(faces, THREE.CubeReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter, THREE.RGBAFormat, THREE.HalfFloatType); cube.generateMipmaps = false; cube.colorSpace = THREE.LinearSRGBColorSpace; cube.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(R.r); R.envTarget = pm.fromCubemap(cube); R.scene.environment = R.envTarget.texture; cube.dispose(); pm.dispose();
}
// take that photograph. Twice, so light bounces. Gives back a picture ready to be saved as assets/tex/room_light.webp
export function bake(R, hide = []) {
  const { r, scene } = R, rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.05, 40, rt), pm = new THREE.PMREMGenerator(r), was = [scene.environment, scene.environmentIntensity], seen = hide.map((h) => h.visible); cam.position.copy(ROOM.probe); scene.add(cam); for (const h of hide) h.visible = false; scene.environment = null; scene.environmentIntensity = 1;
  for (let i = 0; i < 2; i++) { scene.traverse((o) => { if (o.isLight && o.shadow) o.shadow.needsUpdate = true; }); cam.update(r, scene); if (!i) scene.environment = pm.fromCubemap(rt.texture).texture; }
  const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * 6; const x = c.getContext('2d'), buf = new Uint16Array(SIZE * SIZE * 4); [1, 0, 2, 3, 4, 5].forEach((from, f) => { r.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, buf, from); const im = x.createImageData(SIZE, SIZE); for (let v = 0; v < SIZE; v++) for (let u = 0; u < SIZE; u++) { const a = (v * SIZE + (SIZE - 1 - u)) * 4, b = (v * SIZE + u) * 4; for (let k = 0; k < 3; k++) im.data[b + k] = Math.round((Math.log2(1 + STEP * Math.max(0, THREE.DataUtils.fromHalfFloat(buf[a + k]))) / TOP) * 255); im.data[b + 3] = 255; } x.putImageData(im, 0, f * SIZE); });
  scene.remove(cam); [scene.environment, scene.environmentIntensity] = was; hide.forEach((h, i) => (h.visible = seen[i])); return c.toDataURL('image/png');
}

// ---------- materials ----------
// things that are not in the room yet but will be: two-sided pieces of what can break, and every kind of shadow. Shadows are drawn with one
// shared material whose program depends on what was drawn just before, so each kind needs its own example
export function understudies(R, twins) {
  const extra = new THREE.Group(), g = new THREE.PlaneGeometry(0.001, 0.001), dot = new THREE.DataTexture(new Uint8Array(4), 1, 1), shadows = []; extra.position.y = -5; let bones = null; R.scene.traverse((o) => { if (o.isSkinnedMesh) bones ||= o; });
  const add = (o) => { o.visible = false; extra.add(o); return o; }; for (const m of twins) { const o = add(new THREE.Mesh(g, m)); o.castShadow = !m.transparent; o.receiveShadow = true; }
  for (const side of [THREE.BackSide, THREE.DoubleSide]) for (const map of [null, dot]) for (const kind of ['one', 'many', 'tinted', 'bones']) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map }); let o; if (kind === 'one') o = new THREE.Mesh(g, m); else if (kind === 'bones') { if (!bones) continue; o = new THREE.SkinnedMesh(bones.geometry, m); o.bind(bones.skeleton, bones.bindMatrix); } else { o = new THREE.InstancedMesh(g, m, 1); if (kind === 'tinted') o.setColorAt(0, new THREE.Color()); } shadows.push(add(o)); }
  R.scene.add(extra); return { group: extra, shadows, done() { R.scene.remove(extra); g.dispose(); dot.dispose(); } };
}
// hand the browser every shader at once, to be worked on in the background, and send the pictures to the graphics chip one by one meanwhile
export async function compile(R, objects, tick = () => {}, { scene = R.scene, screen = false } = {}) {
  const { r, camera } = R, flat = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); r.setRenderTarget(screen ? null : flat); r.compile({ traverse: (f) => objects.forEach(f), traverseVisible() {} }, camera, scene); r.setRenderTarget(null); flat.dispose();
  const mine = new Set(), maps = new Set(); for (const o of objects) for (const m of [o.material].flat()) { for (const p of r.properties.get(m).programs?.values() || []) mine.add(p); for (const v of Object.values(m)) if (v?.isTexture && v.image && !v.isRenderTargetTexture) maps.add(v); }
  const t0 = performance.now(), wait = [...maps]; let t = t0; while (performance.now() - t0 < 60000) { while (wait.length && performance.now() - t < 10) r.initTexture(wait.pop()); let k = 0; for (const p of mine) if (p.isReady() !== false) k++; /* null: thrown away meanwhile, so nothing to wait for */ tick(k / mine.size); if (k === mine.size && !wait.length) break; await nap(wait.length ? 0 : 30); t = performance.now(); }
}
// The first time a shader meets a new shape layout or a new kind of blending, the graphics chip stops to build the pair. Draw one example of
// each pair into a picture nobody sees, more at a time when it goes fast and one by one when it does not, so the screen keeps moving
const layout = (g) => Object.entries(g.attributes).map(([n, a]) => n + a.itemSize + (a.array || a.data?.array)?.constructor.name + (a.normalized ? 'n' : '') + (a.data?.stride || '')).join();
export async function rehearse(R, objects, tick = () => {}) {
  const { r, scene, camera } = R, gl = r.getContext(), had = (R.drawn ||= new Set()), todo = []; for (const o of objects) for (const m of [o.material].flat()) { const k = [[...(r.properties.get(m).programs?.values() || [])].map((p) => p.id).join('+'), m.side, m.transparent, m.blending, m.depthWrite, o.castShadow, o.layers.mask, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, layout(o.geometry)].join('|'); if (!had.has(k)) { had.add(k); todo.push(o); } }
  const lamp = []; scene.traverse((o) => { if (o.isLight && o.castShadow) lamp.push(o); }); let n = 1, at = 0;
  while (at < todo.length) {
    const some = new Set(todo.slice(at, at + (document.hidden ? 40 : n))), back = [], put = (o, k, v) => { if (o[k] !== v) { back.push([o, k, o[k]]); o[k] = v; } }; at += some.size;
    scene.traverse((o) => { if (drawable(o) && !some.has(o)) { back.push([o.layers, 'mask', o.layers.mask]); o.layers.mask = 0; } }); for (const o of some) { put(o, 'frustumCulled', false); for (let p = o; p && p !== scene; p = p.parent) put(p, 'visible', true); }
    const t = performance.now(); if (lamp[0]) lamp[0].shadow.needsUpdate = true; r.setRenderTarget(R.comp.inputBuffer); r.render(scene, camera); r.setRenderTarget(null); while (back.length) { const [o, k, v] = back.pop(); o[k] = v; } if (lamp[0]) lamp[0].shadow.needsUpdate = true;
    tick(at / todo.length); if (document.hidden) continue; await drawn(gl); const ms = performance.now() - t; n = ms < 14 ? Math.min(24, n * 2) : ms > 45 ? Math.max(1, n >> 1) : n;
  }
}
// everything goes through one line, so two groups never fight over the graphics chip. The shaders of the next group are already being made while the last one is drawn
export function queue(R) { let last = Promise.resolve(); return (objects, tick) => { const c = compile(R, objects); c.catch(() => {}); return (last = last.then(() => c).then(() => rehearse(R, objects, tick))); }; }
// the finishing effects are shaders too: find them wherever their makers keep them, and have them made in the background with the rest
export function finish(R) {
  const g = new THREE.PlaneGeometry(), last = R.comp.passes.at(-1).fullscreenMaterial, found = new Set(), been = new Set(), dig = (o, d) => { if (!o || typeof o !== 'object' || been.has(o) || d > 5 || o.isScene && d > 1 || o.isCamera || o.isTexture || o.isWebGLRenderer || ArrayBuffer.isView(o)) return; been.add(o); if (o.isMaterial) return found.add(o); for (const v of o instanceof Map ? o.values() : Object.values(o)) dig(v, d + 1); };
  R.comp.passes.forEach((p) => { if (p.constructor.name !== 'RenderPass' && p !== R.comp.passes[0]) dig(p, 0); }); found.delete(last); const empty = () => ({ scene: new THREE.Scene() }), as = (m) => new THREE.Mesh(g, m);
  return Promise.all([compile(R, [...found].map(as), undefined, empty()), compile(R, [as(last)], undefined, { ...empty(), screen: true })]);
}
const drawn = async (gl) => { if (document.hidden) return; const t = performance.now(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await nap(3); while (!document.hidden && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t < 4000); gl.deleteSync(s); };
// the whole picture for the first time, one stage at a time
export async function develop(R) { const all = R.comp.passes; for (const p of all) { R.comp.passes = [p]; try { R.comp.render(0.016); } finally { R.comp.passes = all; } await drawn(R.r.getContext()); } }
