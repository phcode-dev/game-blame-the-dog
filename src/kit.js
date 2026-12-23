// Joinery: textured materials, and a builder that merges everything sharing a material into one mesh.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'; import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'; import { picture } from './load.js';
// anybody large who comes between the lens and the cat turns see-through along that line, and anything right against the lens
// dissolves. The camera never has to dodge them. SEE is the distance from lens to cat, 0 to switch the window off.
// Furniture only opens (OPEN goes to 1) while it really hides the cat, and opens wide (2) when the lens is inside it or right behind it
const seen = new Set(); export const SEE = { value: 0 }, OPEN = { value: 0 }, CUT = { value: new THREE.Vector4() }, CUTF = { value: 0 }, LOW = { value: 0.035 }, SEE_GLSL = `#include <clipping_planes_fragment>
{ float sd = length(vViewPosition), sr = length(vViewPosition.xy) / (0.07 + 0.27 * vViewPosition.z / max(uSee, 0.2)) / (1.0 + 5.0 * max(0.0, uOpen - 1.0)), hide = 1.0 - smoothstep(uHow.y, uHow.y * 2.3, sd); if (uSee > 0.0) hide = max(hide, (0.8 + 0.08 * uOpen) * min(uOpen, 1.0) * (1.0 - smoothstep(0.75, 1.25, sr)) * (1.0 - smoothstep(uSee - uHow.x - 0.16, uSee - uHow.x, vViewPosition.z)));
  if (hide > 0.02 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < hide) discard; }`;
// the room itself. CUT: how far each wall has gone (x+, x-, z+, z-), CUTF: the chimney breast. Nothing below LOW ever goes: the cat may be standing on it
let house = null; export const plan = (X, Z, FX, FZ) => { const f = (n) => n.toFixed(3); house = `#include <clipping_planes_fragment>
{ vec3 wp = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition; float gone = 1.0 - smoothstep(0.06, 0.15, length(vViewPosition));
  if (wp.y > (uLow < 0.04 ? 0.002 : uLow)) gone = max(gone, max(max(uCut.x * step(${f(X - 0.19)}, wp.x), uCut.y * step(wp.x, ${f(-X + 0.17)})), max(uCut.z * step(${f(Z - 0.17)}, wp.z), uCut.w * step(wp.z, ${f(-Z + 0.17)})))); 
  if (wp.y > uLow && abs(wp.x - ${f(FX)}) < 1.0 && wp.z < ${f(FZ + 0.46)}) gone = max(gone, uCutF);
  if (uCut.x + uCut.y + uCut.z + uCut.w > 0.5 && (abs(wp.x) > ${f(X + 0.02)} || abs(wp.z) > ${f(Z + 0.02)})) discard;
  if (gone > 0.02 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < gone) discard; }`; };
// Every kind of material costs a new computer time before the game can start. A plain colour and a textured surface can share one, if the plain
// one is given textures of a single neutral dot
const dot = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }, WHITE = dot(255, 255, 255), LEVEL = dot(128, 128, 255); export const alike = (m) => { if (m.isMeshStandardMaterial && !Object.hasOwn(m, 'onBeforeCompile')) { m.map ||= WHITE; m.normalMap ||= LEVEL; m.roughnessMap ||= WHITE; m.metalnessMap ||= WHITE; m.aoMap ||= WHITE; m.emissiveMap ||= WHITE; } return m; };
// a broken piece shows its inside
export const twoSided = (m) => m.side === THREE.DoubleSide ? m : (m.userData.two ||= alike(Object.assign(m.clone(), { side: THREE.DoubleSide })));
export const openHouse = (materials) => { for (const t of materials) { if (seen.has(t)) continue; seen.add(t); alike(t); const was = t.onBeforeCompile, own = was?.toString() || ''; t.onBeforeCompile = function (sh, r) { was?.call(this, sh, r); Object.assign(sh.uniforms, { uCut: CUT, uCutF: CUTF, uLow: LOW }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCut; uniform float uCutF, uLow;').replace('#include <clipping_planes_fragment>', house); }; t.customProgramCacheKey = () => own + 'house'; t.needsUpdate = true; } };
const ALWAYS = { value: 1 }, SOFT = { value: new THREE.Vector2(0.08, 0.075) }, FULL = { value: new THREE.Vector2(0.2, 0.26) }; export const seeThrough = (root, furniture = false) => root.traverse((m) => { for (const t of [m.material].flat()) { if (!t || seen.has(t) || !(t.isMeshStandardMaterial)) continue; seen.add(t); if (!m.isSkinnedMesh && !t.transparent && t.side === THREE.FrontSide && !Object.hasOwn(t, 'onBeforeCompile')) { t.side = THREE.DoubleSide; t.shadowSide ??= THREE.BackSide; } alike(t); const was = t.onBeforeCompile, key = t.customProgramCacheKey, own = was?.toString() || ''; t.onBeforeCompile = function (sh, r) { was?.call(this, sh, r); sh.uniforms.uSee = SEE; sh.uniforms.uOpen = furniture ? OPEN : ALWAYS; sh.uniforms.uHow = furniture ? SOFT : FULL; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSee, uOpen; uniform vec2 uHow;').replace('#include <clipping_planes_fragment>', SEE_GLSL); }; t.customProgramCacheKey = function () { return own + key.call(t) + 'see'; }; t.needsUpdate = true; } });
const pictures = [];
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
export const canvasTex = (w, h, draw, srgb = true, wrap = THREE.RepeatWrapping) => { const t = new THREE.CanvasTexture(canvas(w, h, draw)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = 4; return t; };

const cache = {};
export function map(name, srgb = false) { return cache[name] ||= (() => { const t = new THREE.Texture(); pictures.push(picture(`tex/${name}.avif`).then((i) => { t.image = i; t.needsUpdate = true; })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })(); }
// size: how many metres one tile covers (the builder writes metre UVs)
export function pbr(id, size, { normal = 1, col = true, Mat = THREE.MeshStandardMaterial, metal = false, ...o } = {}) {
  const c = (t) => { const k = t.clone(); k.repeat.setScalar(1 / size); if (!t.image) k.version = 0; waiting.push([t, k]); return k; }, m = new Mat({ ...o });
  if (col) m.map = c(map(id + '_col', true)); m.normalMap = c(map(id + '_nrm')); m.normalScale.setScalar(normal); m.roughnessMap = m.aoMap = c(map(id + '_arm')); if (metal) { m.metalnessMap = m.roughnessMap; m.metalness = 1; } m.roughness = o.roughness ?? 1; return m;
}
const waiting = []; export const hung = async () => { await Promise.all(pictures); for (const [t, k] of waiting) if (t.image) k.needsUpdate = true; waiting.length = 0; }; // every surface has its picture

const _n = new THREE.Vector3(), _p = new THREE.Vector3();
export function metreUV(g, off = 0) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); _n.fromBufferAttribute(n, i); const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z); if (ay > ax && ay > az) { uv[i * 2] = _p.x; uv[i * 2 + 1] = _p.z; } else if (ax > az) { uv[i * 2] = _p.z + off; uv[i * 2 + 1] = _p.y; } else { uv[i * 2] = _p.x + off; uv[i * 2 + 1] = _p.y; } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

export function builder(parent) {
  let frame = null; const parts = new Map(), solids = [], M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3();
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), one).clone();
  const add = (mat, geo, m, { keepUV = false } = {}) => { let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!keepUV) metreUV(g); if (frame) g.applyMatrix4(frame); g.groups.length = 0; if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(g); return g; };
  const hard = (w, h, d, m) => solids.push({ w, h, d, m: frame ? frame.clone().multiply(m) : m });
  return { add, at, solids, set frame(m) { frame = m; },
    // solid: also collides. r: edge radius, nothing in a real room has a razor edge
    box(mat, w, h, d, x, y, z, { r = 0.004, rot = [0, 0, 0], solid = false, uv } = {}) { const q = Math.min(r, w / 2.1, h / 2.1, d / 2.1), g = q > 0.0004 ? new RoundedBoxGeometry(w, h, d, 2, q) : new THREE.BoxGeometry(w, h, d); if (solid) hard(w, h, d, at(x, y, z, ...rot)); return add(mat, g, at(x, y, z, ...rot), { keepUV: uv }); },
    solid(w, h, d, x, y, z, rot = [0, 0, 0]) { hard(w, h, d, at(x, y, z, ...rot)); },
    // a moulding: profile [[out, up], ...] pulled along a length. Faces +z before turning by ry; starts at its left end
    mould(mat, prof, len, x, y, z, ry = 0, crease = 0.6) { const s = new THREE.Shape(prof.map((p) => new THREE.Vector2(p[0], p[1]))); let g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 }); g = toCreasedNormals(g, crease); g.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2)).translate(len, 0, 0); return add(mat, g, at(x, y, z, 0, ry, 0)); },
    done() { const out = {}; for (const [mat, list] of parts) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.userData.noCast; m.receiveShadow = true; m.name = mat.name; parent.add(m); out[mat.name || out.length] = m; } parts.clear(); return out; } };
}
// a curved profile from a few control points
export const curve = (pts, n = 14) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(n).map((p) => [p.x, p.y]);
export const noise2 = (seed = 1) => { const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }; };
export const heightNormal = (w, h, height, k = 2) => { const c = canvas(w, h, () => {}), x = c.getContext('2d'), d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = height((i + 1) % w, j) - height((i - 1 + w) % w, j), b = height(i, (j + 1) % h) - height(i, (j - 1 + h) % h), l = Math.hypot(a * k, b * k, 1), o = (j * w + i) * 4; d.data[o] = ((-a * k) / l * 0.5 + 0.5) * 255; d.data[o + 1] = ((b * k) / l * 0.5 + 0.5) * 255; d.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
