// Sculpts a feline head from a signed distance field and grafts it onto the CC BY body from vinish.dev.
//   node sculpt-cat.mjs in.glb out.glb         (needs @gltf-transform/core, @gltf-transform/extensions, meshoptimizer)
// Units inside the sculpt are centimetres, in a frame centred on the head: x to the cat's left, y up, z out of the nose.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptSimplifier } from 'meshoptimizer';
const [, , IN, OUT] = process.argv, C = [0, 0.2535, 0.1905];   // head frame origin, in metres
const { sqrt, abs, max, min, hypot, cos, sin, exp, PI } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const px = x - cx, py = y - cy, pz = z - cz, k0 = hypot(px / rx, py / ry, pz / rz), k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return k0 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
const cone = (x, y, z, a, b, ra, rb) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az)); return hypot(px - ax * t, py - ay * t, pz - az * t) - mix(ra, rb, t); };
const norm = (v) => { const l = hypot(...v); return v.map((q) => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ------------------------------------------------------------------ eyes: where, how big, how they sit
export const EYE = { c: [1.84, 0.48, 2.52], r: 1.08, f: norm([0.24, 0.05, 1]) };
{ const up = [-0.3, 1, 0], f = EYE.f; EYE.u = norm(cross(up, f)); EYE.v = cross(f, EYE.u); }
const HW = 1.09;
const lidUp = (u) => 0.79 * max(0, 1 - (abs(u + 0.06) / HW) ** 2.3) ** 0.62, lidLo = (u) => -0.6 * max(0, 1 - (abs(u) / HW) ** 2.1) ** 0.72;
function almond(x, y, z) {   // <0 inside the opening
  const p = [x - EYE.c[0], y - EYE.c[1], z - EYE.c[2]], u = dot(p, EYE.u), v = dot(p, EYE.v), w = dot(p, EYE.f); if (w < 0) return 3; const q = clamp(u, -HW + 0.02, HW - 0.02);
  return max(max(v - lidUp(q), lidLo(q) - v), abs(u) - HW, 0.15 - w, hypot(...p) - 1.7);
}
// ------------------------------------------------------------------ ears: a thin cupped sheet, rounded at the tip
const EAR = { b: [2.45, 2.45, -0.55], a: norm([0.52, 1, 0.02]), n: norm([0.55, 0.02, 1]), H: 4.05 }; EAR.n = norm(EAR.n.map((q, i) => q - EAR.a[i] * dot(EAR.n, EAR.a))); EAR.s = cross(EAR.a, EAR.n);
export function earLocal(x, y, z) { const p = [x - EAR.b[0], y - EAR.b[1], z - EAR.b[2]]; return [dot(p, EAR.s), dot(p, EAR.a), dot(p, EAR.n)]; }
const earW = (t) => 2.12 * (1 - clamp(t) ** 1.7) ** 0.72 * (1 - 0.1 * t);
function ear(x, y, z) {
  const [s, h, d] = earLocal(x, y, z), t = clamp(h / EAR.H), W = max(earW(t), 0.04), k = clamp(abs(s) / W, 0, 1.2), cup = 1.35 * (1 - 0.72 * t), bow = -cup * (1 - k * k) + 0.25 * t + 0.35 * t * t, th = mix(0.2, 0.09, t);
  return max((abs(d - bow) - th) * 0.62, (abs(s) - W) * 0.8, h - EAR.H, -h - 1.3);
}
// ------------------------------------------------------------------ the whole head
const mouthY = (x, z) => -1.7 - 0.3 * sin((min(abs(x), 1.75) / 1.75) * PI * 0.86) - 0.05 * (z - 4);
function skull(X, y, z) {
  const x = abs(X); let d = ell(x, y, z, 0, 0.75, -0.75, 3.95, 3.35, 4.05);
  d = smin(d, ell(x, y, z, 2.35, -0.35, 0.55, 1.95, 1.75, 2.2), 1.5);               // cheekbones
  d = smin(d, ell(x, y, z, 0, -1.55, 1.2, 2.25, 1.6, 2.7), 1.3);                    // jaw
  d = smin(d, cone(x, y, z, [0, 1.35, 1.9], [0, -0.35, 4.35], 1.55, 0.86), 0.95);   // bridge of the nose
  d = smin(d, ell(x, y, z, 1.75, 1.42, 2.35, 1.35, 0.62, 1.0), 0.75);               // brow
  d = smin(d, ell(x, y, z, 0.86, -1.18, 3.95, 1.08, 0.86, 1.2), 0.55);              // whisker pads
  d = smin(d, ell(x, y, z, 0, -2.2, 3.45, 0.98, 0.68, 1.05), 0.55);                 // chin
  d = smin(d, cone(x, y, z, [0, -0.2, -2.4], [0, -0.55, -5], 3.9, 4.1), 1.2);       // into the neck
  d = smin(d, cone(x, y, z, [0, -1.3, -1.2], [0, -3.7, -4.4], 2.7, 3.5), 1.6);       // throat
  d = smax(d, -(hypot(x * 1.7, max(0, abs(y + 1.35) - 0.5), z - 5.45) - 0.42), 0.22); // philtrum
  return d;
}
function head(X, y, z) {
  const x = abs(X), my = mouthY(x, z); let d = skull(X, y, z);
// (no socket: the lids are a thin shell over the eyeball, opened by the almond below)
  d = smin(d, hypot(x - EYE.c[0], y - EYE.c[1], z - EYE.c[2]) - (EYE.r + 0.13), 0.42);                        // lids over the eyeball
  d = smax(d, -almond(x, y, z), 0.09);
  d = smin(d, ear(x, y, z), 0.55);
  const slit = max(abs(y - my) - 0.055 * ss(1.9, 1.2, x), x - 1.7 + (4.4 - z) * 0.35, 2.7 - z); return smax(d, -slit, 0.05);
}
const nose = (X, y, z) => { const k = 1.02, x = abs(X) / k, Y = (y + 0.42) / k, Z = (z - 4.79) / (k * 0.92); let d = smin(ell(x, Y, Z, 0.17, 0.07, 0, 0.47, 0.29, 0.44), ell(x, Y, Z, 0, -0.2, 0.01, 0.3, 0.36, 0.42), 0.34); d = smax(d, -ell(x, Y, Z, 0.33, -0.04, 0.42, 0.13, 0.095, 0.2), 0.05); d = smax(d, -max(abs(Y + 0.13 + (x - 0.33) * -0.35) - 0.03, 0.34 - x, 0.1 - Z), 0.04); return smax(d, -(hypot(x * 2.4, Z - 0.5) - 0.07) + ss(-0.1, 0.1, Y) * 0.3, 0.05); };

// ------------------------------------------------------------------ surface nets
function nets(f, lo, hi, h) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], T = [], ed = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) ed.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = []; let m = 0; for (let c = 0; c < 8; c++) { v[c] = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of ed) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); q++; } id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / q) * h, lo[1] + (j + y / q) * h, lo[2] + (k + z / q) * h); }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? T.push(a, c, b, a, d, c) : T.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = V[at(i, j, k)] < 0; if (s !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s); if (s !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (s !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  const N = new Float32Array(P.length), e = h * 0.6; for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; const g = norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)].map((q) => q || 1e-9)); N.set(g, i); }
  return { P: new Float32Array(P), T: new Uint32Array(T), N };
}

// ------------------------------------------------------------------ colour: a ginger tabby, linear RGB
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ss(0, 1, x - i), v = ss(0, 1, y - j), w = ss(0, 1, z - k); let r = 0; for (let a = 0; a < 8; a++) r += hash(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2)) * (a & 1 ? u : 1 - u) * (a & 2 ? v : 1 - v) * (a & 4 ? w : 1 - w); return r; };
const GINGER = [0.6, 0.225, 0.052], DARK = [0.235, 0.056, 0.011], CREAM = [0.8, 0.56, 0.33], WHITE = [0.86, 0.72, 0.54], PINK = [0.56, 0.24, 0.17], LINER = [0.09, 0.03, 0.018], MOUTH = [0.16, 0.03, 0.03];
const cm = (a, b, t) => a.map((q, i) => mix(q, b[i], clamp(t))), line = (d, w) => exp(-((d / w) ** 2));
function paint(X, y, z, n) {
  const x = abs(X), w = noise(X * 0.9, y * 0.9, z * 0.9) - 0.5, wx = x + w * 0.5; let c = cm(GINGER, [0.68, 0.29, 0.08], noise(X * 0.6 + 9, y * 0.6, z * 0.6));
  const top = ss(0.9, 2.0, y) * ss(3.6, 2.6, z);                                          // the M, then stripes running back over the crown
  c = cm(c, DARK, 0.85 * top * max(line(wx - 0.42, 0.2), line(wx - 1.25 - 0.15 * (y - 2), 0.24), line(wx - 2.25 - 0.1 * (y - 2), 0.26)) * ss(-5, -2, z));
  c = cm(c, DARK, 0.8 * ss(1.7, 2.6, x) * ss(2.4, 1.2, z) * max(line(y - 0.35 + (z - 1) * 0.28 + w * 0.5, 0.24), line(y + 0.75 + (z - 1) * 0.34 + w * 0.5, 0.26)) * ss(-3.4, -1.5, z));   // cheek stripes
  c = cm(c, CREAM, 0.75 * ss(2.4, 1.5, hypot(x - EYE.c[0], (y - EYE.c[1]) * 1.15, (z - 3.2) * 0.8)));                    // pale spectacles
  c = cm(c, WHITE, ss(-0.75, -1.25, y + w * 0.4) * ss(1.7, 3.0, z + max(0, 1.6 - x) * 0.3)); c = cm(c, WHITE, 0.85 * ss(-1.6, -2.6, y + w * 0.5) * ss(-3, 0, z));
  if (x < 1.7 && y < -0.7 && y > -1.75 && z > 3.6) c = cm(c, DARK, 0.55 * max(...[[0.75, -1.0], [1.05, -1.2], [0.8, -1.42], [1.3, -0.95], [1.3, -1.42]].map(([a, b]) => line(hypot(x - a, y - b), 0.085))));   // whisker spots
  const al = almond(x, y, z); if (al < 0.6) { c = cm(c, LINER, ss(0.3, 0.12, al)); c = cm(c, CREAM, 0.6 * line(al - 0.5, 0.13)); }
  { const a = [0.86, 0.12], b = [0.66, -0.42], t = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / 0.33); if (z > 2.2) c = cm(c, LINER, 0.62 * line(hypot(x - mix(a[0], b[0], t), y - mix(a[1], b[1], t)), 0.12) * (1 - t * 0.6)); }                 // the tear line
  if (z > 4) { const q = nose(X, y, z); c = cm(c, LINER, 0.6 * ss(0.2, 0.02, q)); if (y < -0.8 && y > -1.8) c = cm(c, LINER, 0.75 * line(x, 0.055)); }
  const [s, h, d] = earLocal(x, y, z); let inner = 0; if (h > 0.1) { const t = clamp(h / EAR.H), W = max(earW(t), 0.05); if (dot(n.map((q, i) => (i === 0 ? q * Math.sign(X || 1) : q)), EAR.n) > 0.15 && abs(s) < W * 1.05) { inner = ss(1.0, 0.72, abs(s) / W) * ss(0.1, 0.9, h); c = cm(c, PINK, inner * 0.9); c = cm(c, CREAM, 0.5 * line(abs(s) / W - 0.92, 0.12)); } else c = cm(c, DARK, 0.35 * ss(0.6, 1, t)); }
  const my = mouthY(x, z), m = z > 2.6 && x < 1.95 ? ss(0.12, 0.05, abs(y - my)) : 0; c = cm(c, z > 4.1 ? LINER : MOUTH, m * 0.9);
  // how long the coat grows here (1 = 11 mm)
  let L = mix(0.5, 1.15, ss(1.4, -2.6, z)) * mix(1, 1.45, ss(2.3, 3.6, x) * ss(1.8, 0, y)); L = mix(L, 0.95, ss(-1.8, -2.8, y) * ss(3.4, 1.5, z)); L *= mix(0.24, 1, ss(4.9, 2.2, z - (y < -1.7 ? 0.8 : 0))); L *= mix(0.03, 1, ss(0.2, 1.15, al)); L *= mix(0.03, 1, ss(0.72, 1.6, hypot(x * 0.8, y + 0.42, (z - 4.95) * 0.8)));
  if (h > 0.4) L = mix(0.34, inner > 0.1 ? 0.12 + 0.8 * ss(0.45, 0.95, abs(s) / max(earW(clamp(h / EAR.H)), 0.05)) * ss(3.6, 0.6, h) : 0.34, inner > 0.1 ? 1 : 0); L *= 1 - m * 0.9;
  return { c, L };
}

// ------------------------------------------------------------------ graft
console.time('sculpt'); const H = nets(head, [-6, -7.6, -4.6], [6, 8.2, 6], 0.105), NO = nets(nose, [-1.1, -1.4, 4.1], [1.1, 0.4, 5.7], 0.035); console.timeEnd('sculpt'); console.log('head', H.P.length / 3, 'verts', H.T.length / 3, 'tris; nose', NO.T.length / 3);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(IN), root = doc.getRoot(), skin = root.listSkins()[0], J = skin.listJoints().map((j) => j.getName()), ji = (n) => J.indexOf(n), mesh = root.listMeshes()[0], buf = root.listBuffers()[0]; mesh.setName('Cat');
const HEAD = ji('Head'), NECK = ji('Neck2'), JAW = ji('Jaw'), EL = ji('Ear_L'), ER = ji('Ear_R'), toW = (P) => { const o = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { o[i] = P[i] * 0.01 + C[0]; o[i + 1] = P[i + 1] * 0.01 + C[1]; o[i + 2] = P[i + 2] * 0.01 + C[2]; } return o; };
const BODY = [[/paw/i, 0.3], [/pastern/i, 0.42], [/lower/i, 0.6], [/upper/i, 1.05], [/jaw/i, 0.42], [/head/i, 0.9], [/neck/i, 1.35], [/chest/i, 1.25], [/tail/i, 1.55], [/./, 1.1]], lenOf = J.map((n) => BODY.find(([re]) => re.test(n))[1]);
const fur = mesh.listPrimitives().find((p) => p.getMaterial().getName() === 'Fur'), A = (s) => fur.getAttribute(s).getArray(), ci = fur.getAttribute('COLOR_0'), cn = ci.getElementSize(), oP = A('POSITION'), oN = fur.getAttribute('NORMAL'), oJ = A('JOINTS_0'), oW = fur.getAttribute('WEIGHTS_0'), oI = fur.getIndices().getArray(), cnt = oP.length / 3;
const headW = (i) => { let h = 0; const w = oW.getElement(i, []); for (let k = 0; k < 4; k++) if ([HEAD, JAW, EL, ER].includes(oJ[i * 4 + k])) h += w[k]; return h; }, drop = new Uint8Array(cnt); for (let i = 0; i < cnt; i++) drop[i] = headW(i) > 0.45 && oP[i * 3 + 2] > 0.1575 ? 1 : 0;
const keep = []; for (let t = 0; t < oI.length; t += 3) if (!(drop[oI[t]] || drop[oI[t + 1]] || drop[oI[t + 2]])) keep.push(oI[t], oI[t + 1], oI[t + 2]);
const remap = new Int32Array(cnt).fill(-1), out = { p: [], n: [], c: [], j: [], w: [], f: [], i: [] }; const tmp = [];
for (const i of keep) { if (remap[i] < 0) { remap[i] = out.p.length / 3; out.p.push(oP[i * 3], oP[i * 3 + 1], oP[i * 3 + 2]); out.n.push(...oN.getElement(i, tmp)); const c = ci.getElement(i, []), w = oW.getElement(i, []); out.c.push(c[0], c[1], c[2]); let L = 0; for (let k = 0; k < 4; k++) L += w[k] * lenOf[oJ[i * 4 + k]]; out.f.push(L); out.j.push(...oJ.slice(i * 4, i * 4 + 4)); out.w.push(...w); } out.i.push(remap[i]); }
// repaint the body to match: warmer base, narrower broken mackerel stripes, pale underside
for (let i = 0; i < out.p.length / 3; i++) { const x = out.p[i * 3], y = out.p[i * 3 + 1], z = out.p[i * 3 + 2], ny = out.n[i * 3 + 1], X = x * 100, Y = y * 100, Z = z * 100, isTail = [0, 1, 2, 3].reduce((a, k) => a + (/Tail/.test(J[out.j[i * 4 + k]]) ? out.w[i * 4 + k] : 0), 0), leg = Y < 13 && !(isTail > 0.4); const w = noise(X * 0.35, Y * 0.35, Z * 0.35) - 0.5, w2 = noise(X * 0.9 + 5, Y * 0.9, Z * 0.9); let c = cm(GINGER, [0.68, 0.29, 0.08], noise(X * 0.5 + 9, Y * 0.5, Z * 0.5)); let s; if (isTail > 0.4) s = 0.5 + 0.5 * sin((Z * 0.8 - Y * 0.75) * 1.15 + w * 2); else if (leg) s = 0.5 + 0.5 * sin(Y * 1.5 + w * 3); else s = 0.5 + 0.5 * sin(Z * 1.42 + w * 5.2 + (Y - 20) * 0.12); s = ss(0.6, 0.86, s) * ss(0.12, 0.45, w2 + 0.12); const spine = !leg && isTail < 0.4 ? line(X + w, 0.75) * ss(0.5, 0.9, ny) : 0; c = cm(c, DARK, 0.8 * max(s * ss(-0.75, 0.0, ny + (leg ? 1 : 0)), spine)); const belly = isTail < 0.4 ? ss(-0.25, -0.85, ny) * ss(8, 12, Y) : 0, bib = ss(6.5, 9.5, Z) * ss(21.5, 17.5, Y + abs(X) * 0.8) * ss(8, 12, Y), sock = ss(3.4, 2.4, Y) * ss(0.4, 0, isTail); c = cm(c, WHITE, max(belly * 0.85, bib, sock)); out.c[i * 3] = c[0]; out.c[i * 3 + 1] = c[1]; out.c[i * 3 + 2] = c[2]; }
const base = out.p.length / 3, W = toW(H.P);
for (let i = 0; i < H.P.length / 3; i++) { const [x, y, z] = [H.P[i * 3], H.P[i * 3 + 1], H.P[i * 3 + 2]], n = [H.N[i * 3], H.N[i * 3 + 1], H.N[i * 3 + 2]], { c, L } = paint(x, y, z, n); out.p.push(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); out.n.push(...n); out.c.push(...c); out.f.push(L); const e = clamp(ss(0.2, 1.9, earLocal(abs(x), y, z)[1]) * (y > 2 ? 1 : 0)), nk = ss(-1.9, -4.4, z), jw = z > 1.2 && y < mouthY(abs(x), z) ? ss(1.4, 2.8, z) * ss(2.4, 1.7, abs(x)) : 0, a = [[HEAD, (1 - e) * (1 - nk) * (1 - jw)], [x > 0 ? EL : ER, e], [NECK, nk * (1 - e)], [JAW, jw * (1 - nk)]]; const sum = a.reduce((q, r) => q + r[1], 0); for (const [b, v] of a) { out.j.push(v > 0 ? b : 0); out.w.push(v / sum); } }
for (const t of H.T) out.i.push(base + t);
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf); const furMat = fur.getMaterial(); furMat.setBaseColorTexture(null).setNormalTexture(null).setRoughnessFactor(0.85);
const prim = (o, mat) => { const p = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint32Array(o.i))).setAttribute('POSITION', acc('VEC3', new Float32Array(o.p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(o.n))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(o.j))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(o.w))); if (o.c) p.setAttribute('COLOR_0', acc('VEC3', new Float32Array(o.c))); if (o.f) p.setAttribute('_FUR', acc('SCALAR', new Float32Array(o.f))); return p; };
for (const p of mesh.listPrimitives()) if (!/Pad/.test(p.getMaterial().getName())) mesh.removePrimitive(p);
mesh.addPrimitive(prim(out, furMat));
// a lighter copy of the coat for the fur layers
await MeshoptSimplifier.ready; { const P = new Float32Array(out.p), idx = new Uint32Array(out.i), at = new Float32Array(base * 4 + (H.P.length / 3) * 4); for (let i = 0; i < at.length / 4; i++) { at[i * 4] = out.c[i * 3]; at[i * 4 + 1] = out.c[i * 3 + 1]; at[i * 4 + 2] = out.c[i * 3 + 2]; at[i * 4 + 3] = out.f[i] * 0.6; } const [ni, err] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, at, 4, [0.5, 0.5, 0.5, 0.5], null, 3 * 15000, 0.02, []); const m = new Map(), o = { p: [], n: [], c: [], j: [], w: [], f: [], i: [] }; for (const i of ni) { if (!m.has(i)) { m.set(i, o.p.length / 3); for (const [k, s] of [['p', 3], ['n', 3], ['c', 3], ['j', 4], ['w', 4], ['f', 1]]) for (let q = 0; q < s; q++) o[k].push(out[k][i * s + q]); } o.i.push(m.get(i)); } console.log('shell', ni.length / 3, 'tris, err', err.toFixed(4)); mesh.addPrimitive(prim(o, doc.createMaterial('Shell').setRoughnessFactor(0.8).setMetallicFactor(0))); }
const rigid = (P, N, T, joint) => { const n = P.length / 3, o = { p: P, n: N, i: T, j: new Uint8Array(n * 4), w: new Float32Array(n * 4) }; for (let i = 0; i < n; i++) { o.j[i * 4] = joint; o.w[i * 4] = 1; } return o; };
mesh.addPrimitive(prim(rigid(toW(NO.P), NO.N, NO.T, HEAD), doc.createMaterial('Nose').setBaseColorFactor([0.4, 0.13, 0.1, 1]).setRoughnessFactor(0.38).setMetallicFactor(0)));
// whiskers are drawn as hairs at run time; only where they start and which way they go is stored: x y z, direction, length, droop
const HAIRS = [[0.95, -0.92, 4.75, 1, 0.38, 0.12, 5.6, 0.2], [1.2, -0.98, 4.55, 1, 0.3, -0.02, 6.6, 0.2], [1.42, -1.02, 4.25, 1, 0.2, -0.12, 6, 0.2], [0.98, -1.18, 4.85, 1, 0.18, 0.2, 6.8, 0.22], [1.25, -1.24, 4.65, 1, 0.1, 0.02, 7.6, 0.24], [1.5, -1.28, 4.3, 1, 0.02, -0.1, 6.2, 0.2], [0.95, -1.44, 4.75, 1, -0.02, 0.22, 5.6, 0.24], [1.22, -1.5, 4.5, 1, -0.1, 0.04, 6, 0.24], [1.45, -1.52, 4.15, 1, -0.16, -0.1, 4.8, 0.2], [1.08, -1.1, 4.7, 1, 0.26, 0.24, 4.2, 0.18], [1.36, -1.4, 4.45, 1, -0.05, 0.14, 4.4, 0.22], [1.55, 1.72, 3.05, 0.35, 1, 0.35, 3.4, 0.12], [1.95, 1.72, 3.05, 0.6, 1, 0.35, 3.7, 0.12], [2.25, 1.72, 3.05, 0.85, 1, 0.35, 2.8, 0.12]];
root.setExtras({ eye: { ...EYE, origin: C, hairs: HAIRS }, credit: 'Body, skeleton and animation: "Orange Tabby" by vinish.dev, CC BY 4.0 (modified: head, coat, eyes and whiskers remade)' });
for (const m of root.listMaterials()) if (!m.listParents().some((p) => p.propertyType === 'Primitive')) m.dispose(); const { prune, dedup } = await import('@gltf-transform/functions'); await doc.transform(dedup(), prune({ keepAttributes: true }));
await io.write(OUT, doc); console.log('wrote', OUT);
