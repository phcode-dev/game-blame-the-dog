// A few phoenixes about the house: one on top of the tree, one that rises out of the fire, and Dad's laptop, open at his website.
// The mark itself is read from the badge in index.html, so there is only one copy of it.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvas } from './kit.js'; import { FX, FZ } from './room.js';
const BOX = { x: 55, y: 53, w: 211, h: 231 }, FACETS = [...document.querySelectorAll('#made path')].map((p) => ({ d: p.getAttribute('d'), col: p.getAttribute('fill') }));

// draw the mark into a 2D canvas, h pixels tall
const stamp = (x, left, top, h) => { const k = h / BOX.h; x.save(); x.translate(left - BOX.x * k, top - BOX.y * k); x.scale(k, k); for (const f of FACETS) { x.fillStyle = f.col; x.fill(new Path2D(f.d)); } x.restore(); };

// the same facets, cut from amber glass and lit from inside, for the top of the tree
export function topper(h = 0.27) {
  const k = h / BOX.h, X = (v) => (v - BOX.x - BOX.w / 2) * k, Y = (v) => (BOX.y + BOX.h - v) * k, byCol = new Map(), g = new THREE.Group();
  FACETS.forEach((f, i) => { const s = new THREE.Shape(), t = f.d.match(/[MLCZ]|-?\d+\.?\d*/g); for (let j = 0, op = ''; j < t.length;) { if (/[MLCZ]/.test(t[j])) op = t[j++]; if (op === 'Z') { s.closePath(); continue; } const n = t.slice(j, (j += op === 'C' ? 6 : 2)).map((v, q) => (q % 2 ? Y(+v) : X(+v))); op === 'M' ? s.moveTo(...n) : op === 'L' ? s.lineTo(...n) : s.bezierCurveTo(...n); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012 + (i % 3) * 0.007, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 3 }); geo.translate(0, 0, -0.006 - (i % 3) * 0.0035); if (!byCol.has(f.col)) byCol.set(f.col, []); byCol.get(f.col).push(geo); });
  for (const [col, list] of byCol) { const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).multiply(new THREE.Color(0.6, 0.36, 0.2)), emissive: new THREE.Color(col).multiply(new THREE.Color(1, 0.62, 0.35)), emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.2, clearcoat: 1, envMapIntensity: 0.8 })); m.castShadow = true; g.add(m); } return g;
}

// sparks from the logs gather into a phoenix, beat their wings and go up the chimney
export function makeRiser(scene) {
  const S = 96, c = canvas(S, S, (x) => stamp(x, 4, 2, 90)), px = c.getContext('2d').getImageData(0, 0, S, S).data, spots = []; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (px[(y * S + x) * 4 + 3] > 140) spots.push([(x - S / 2) / 90, (S / 2 - y) / 90, (y * S + x) * 4]);
  const N = 1500, to = new Float32Array(N * 2), seed = new Float32Array(N * 3), col = new Float32Array(N * 3), C = new THREE.Color(); for (let i = 0; i < N; i++) { const s = spots[Math.floor((i / N) * spots.length)]; to.set([s[0] + (Math.random() - 0.5) * 0.012, s[1] + (Math.random() - 0.5) * 0.012], i * 2); seed.set([Math.random(), Math.random(), Math.random()], i * 3); C.setRGB(px[s[2]] / 255, px[s[2] + 1] / 255, px[s[2] + 2] / 255, THREE.SRGBColorSpace).toArray(col, i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('to', new THREE.BufferAttribute(to, 2)); g.setAttribute('s', new THREE.BufferAttribute(seed, 3)); g.setAttribute('col', new THREE.BufferAttribute(col, 3)); const u = { uK: { value: 0 }, uH: { value: 900 } };
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec2 to; attribute vec3 s, col; uniform float uK, uH; varying vec4 vC;
    void main(){ float a = smoothstep(0.0, 1.0, clamp((uK - s.x * 0.7) / 1.1, 0.0, 1.0)), b = clamp((uK - 3.3 - s.y * 0.5) / 1.5, 0.0, 1.0), beat = sin(uK * 7.0) * smoothstep(1.7, 2.3, uK);
      vec3 from = vec3((s.x - 0.5) * 0.46, 0.14 + s.z * 0.06, -0.2 + (s.y - 0.5) * 0.14), at = vec3(to.x * 0.66 * (1.0 - 0.13 * beat * abs(to.x) * 2.0), 0.46 + to.y * 0.6 + beat * 0.012, 0.12 + abs(to.x) * 0.1 * beat);
      vec3 p = mix(from, at, a); p.x += sin(uK * 5.0 + s.y * 40.0) * (0.05 * (1.0 - a) * a * 4.0 + 0.004 + b * 0.1); p.y += sin(a * 3.1416) * 0.12 * s.z + b * b * (0.9 + s.x * 0.7); p.z += b * 0.15;
      vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uH * (0.008 + 0.007 * s.z) * (1.0 - 0.6 * b) / -m.z; float fl = 0.7 + 0.3 * sin(uK * 23.0 + s.x * 60.0); vC = vec4(col * vec3(1.0, 0.8, 0.6) * (2.3 + 1.6 * (1.0 - a)) * fl, smoothstep(0.0, 0.15, uK - s.x * 0.7) * (1.0 - b)); }`, fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.1, d)); }' })); p.position.set(FX, 0, FZ); p.frustumCulled = false; p.visible = false; scene.add(p);
  return { mesh: p, on: false, /* how much the flames give up to it */ get dim() { return this.on ? 1 - 0.8 * Math.min(1, u.uK.value / 0.8) * Math.min(1, Math.max(0, (4.6 - u.uK.value) / 1.2)) : 1; }, rise() { if (this.on) return false; this.on = true; u.uK.value = 0; p.visible = true; return true; }, update(dt) { if (!this.on) return; u.uK.value += dt; u.uH.value = innerHeight * 1.1; if (u.uK.value > 5.4) { this.on = false; p.visible = false; } } };
}

// Dad's website, half finished. Whatever walks on the keyboard is typed into it, and shows on the page at once
export function makeLaptop() {
  const W = 800, H = 500, c = canvas(W, H, () => {}), x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; let typed = '';
  const code = [[['<html>', '#8fa3b0']], [['  <body>', '#8fa3b0']], [['    <h1>', '#e0846a'], ['Merry', '#e8e4da']], null, [['    </h1>', '#e0846a']], [['    <p>', '#e0846a'], ['Love, Dad', '#e8e4da'], ['</p>', '#e0846a']], [['  </body>', '#8fa3b0']]];
  const draw = () => {
    x.fillStyle = '#1c1c1e'; x.fillRect(0, 0, W, H); x.fillStyle = '#2a2a2d'; x.fillRect(0, 0, W, 46); stamp(x, 14, 8, 30); x.fillStyle = '#d9d6cf'; x.font = '600 21px system-ui, sans-serif'; x.fillText('dads-website.html', 54, 31); x.font = '500 23px ui-monospace, Menlo, monospace'; const last = typed.slice(-9);
    code.forEach((l, i) => { let X = 48; const y = 92 + i * 44; x.fillStyle = '#5a5a5e'; x.fillText(i + 1, 14, y); for (const [t, col] of l || [[`      Christmas${last}`, '#ffc07a']]) { x.fillStyle = col; x.fillText(t, X, y); X += x.measureText(t).width; } if (!l) { x.fillStyle = '#fe8515'; x.fillRect(X + 2, y - 21, 3, 27); } });
    const L = 430; x.fillStyle = '#f6f1e4'; x.fillRect(L, 46, W - L, H - 46); x.fillStyle = '#a5161d'; x.fillRect(L, 46, W - L, 16); x.fillStyle = '#1f4a35'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(L + 185, 330 + i * 34); x.lineTo(L + 185 + 42 + i * 16, 398 + i * 34); x.lineTo(L + 185 - 42 - i * 16, 398 + i * 34); x.fill(); }
    x.fillStyle = '#a5161d'; x.textAlign = 'center'; x.font = '700 58px Georgia, serif'; x.fillText('Merry', L + 185, 142); const words = 'Christmas' + typed.slice(-34); let y = 200, line = ''; x.font = '700 50px Georgia, serif'; for (const ch of words) { if (x.measureText(line + ch).width > 330) { x.fillText(line, L + 185, y); y += 48; line = ''; } line += ch; } x.fillText(line, L + 185, y); x.textAlign = 'left'; tex.needsUpdate = true;
  }; draw();
  const alu = new THREE.MeshStandardMaterial({ color: '#8d9096', metalness: 0.85, roughness: 0.42 }), keys = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.7 }), lit = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.25, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.62 }), w = 0.33, d = 0.225, t = 0.013, tilt = -0.3;
  const lid = (g) => g.rotateX(tilt).translate(0, t, -d / 2 + 0.004), deck = []; for (let r = 0; r < 5; r++) for (let k = 0; k < 13 - (r === 4 ? 6 : 0); k++) deck.push(new THREE.BoxGeometry(r === 4 && k === 3 ? 0.1 : 0.0185, 0.0022, 0.0165).translate(r === 4 ? (k < 3 ? -0.141 + k * 0.0222 : k === 3 ? -0.018 : 0.054 + (k - 4) * 0.0222) : -0.1332 + k * 0.0222, t + 0.0008, -0.078 + r * 0.0202));
  const parts = [{ geo: mergeGeometries([new RoundedBoxGeometry(w, t, d, 2, 0.004).translate(0, t / 2, 0), lid(new RoundedBoxGeometry(w, d, 0.006, 2, 0.0028).translate(0, d / 2, 0)), new THREE.BoxGeometry(0.1, 0.0012, 0.062).translate(0, t, 0.066)].map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; })), mat: alu }, { geo: mergeGeometries(deck), mat: keys }, { geo: lid(new THREE.PlaneGeometry(w - 0.014, d - 0.018).translate(0, d / 2 + 0.002, 0.0034)), mat: lit }];
  return { parts, w, d, t, tilt, get typed() { return typed; }, type() { typed += 'mrrpjkl;asdfuuuioghnbv'[Math.floor(Math.random() * 22)]; draw(); } };
}
