// Shell fur for any skinned glTF animal: copies of the coat pushed out along the normal, each layer cut into strands.
import * as THREE from 'three';

export function strandTexture(size = 512, n = 10500, seed = 7) {   // R strand height, G tint, tiles
  let s = seed; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const h = new Float32Array(size * size), t = new Float32Array(size * size);
  for (let i = 0; i < n; i++) {
    const x = r() * size, y = r() * size, top = 0.4 + 0.6 * Math.pow(r(), 0.6), tint = r(), rad = 1.9 + r() * 1.1;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const fx = Math.floor(x) + dx, fy = Math.floor(y) + dy, d = Math.hypot(fx + 0.5 - x, fy + 0.5 - y) / rad; if (d >= 1) continue;
      const k = ((fy + size) % size) * size + ((fx + size) % size), v = top * (1 - d * d * 0.85); if (v > h[k]) { h[k] = v; t[k] = tint; }
    }
  }
  const a = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) { a[i * 4] = h[i] * 255; a[i * 4 + 1] = t[i] * 255; a[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(a, size, size); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true; return tex;
}

// how long the coat is on each part of the animal
const LEN = [[/ear/i, 0.32], [/paw/i, 0.3], [/pastern/i, 0.42], [/lower/i, 0.6], [/upper/i, 1.05], [/jaw/i, 0.42], [/head/i, 0.62], [/neck/i, 1.3], [/chest/i, 1.25], [/tail/i, 1.5], [/hips|spine|root/i, 1.1]];
export function furLengths(mesh, { eyes = [], nose = null } = {}) {
  const g = mesh.geometry, p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight, out = new Float32Array(p.count), per = mesh.skeleton.bones.map((b) => (LEN.find(([re]) => re.test(b.name)) || [0, 1])[1]), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    let L = 0, W = 0; for (let k = 0; k < 4; k++) { const q = w.getComponent(i, k); L += q * per[j.getComponent(i, k)]; W += q; } L /= W || 1;
    v.fromBufferAttribute(p, i); for (const e of eyes) L *= THREE.MathUtils.smoothstep(v.distanceTo(e.c), e.r * 1.02, e.r * 2.6) * 0.92 + 0.08; if (nose) L *= THREE.MathUtils.smoothstep(v.distanceTo(nose.c), nose.r, nose.r * 6) * 0.8 + 0.2;
    out[i] = L;
  }
  return out;
}

const stack = (src, layers, fur) => { const geo = new THREE.InstancedBufferGeometry(); geo.index = src.index; for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]); geo.setAttribute('aFur', fur); const lay = new Float32Array(layers); for (let i = 0; i < layers; i++) lay[i] = (layers - i) / layers; /* outside first: what it hides is never lit */ geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(lay, 1)); geo.instanceCount = layers; return geo; };
// far away the coat is only a few pixels deep, so it needs fewer layers
export function layers(fur, px) { const g = fur.geometry, a = g.attributes.aLayer, n = Math.min(a.count, Math.max(7, Math.round(px * 1.25))); if (Math.abs(n - g.instanceCount) < (n === a.count ? 1 : 2)) return; for (let i = 0; i < n; i++) a.array[i] = (n - i) / n; a.needsUpdate = true; g.instanceCount = n; }
function pile(base, { strands, length, density, root, tip, comb, rim, tint }) {
  const mat = base.clone(); mat.normalMap = null; mat.roughness = 0.7; mat.alphaToCoverage = true;
  const u = { uStr: { value: strands }, uLen: { value: length }, uDen: { value: density }, uComb: { value: new THREE.Vector3(...comb) }, uWind: { value: new THREE.Vector3() }, uRoot: { value: root }, uTip: { value: tip }, uRim: { value: rim }, uTint: { value: new THREE.Color(tint) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLayer; attribute float aFur; uniform float uLen; uniform vec3 uComb, uWind; varying float vL, vF; varying vec3 vBind, vBN;`)
      .replace('#include <begin_vertex>', `vL = aLayer; vF = aFur; vBind = position; vBN = normal;
      vec3 lay = uComb - normal * dot(uComb, normal);
      vec3 transformed = position + (normal * (1.0 - 0.3 * aLayer) + (lay + uWind) * aLayer) * uLen * aFur * aLayer;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uStr; uniform float uDen, uRoot, uTip, uRim; uniform vec3 uTint; varying float vL, vF; varying vec3 vBind, vBN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 bw = abs(vBN); vec2 suv = bw.x > bw.y && bw.x > bw.z ? vBind.zy : (bw.y > bw.z ? vBind.xz + 0.37 : vBind.xy + 0.71);
      vec4 st = texture2D(uStr, suv * uDen * (vF < 0.62 ? 1.55 : 1.0)); vec4 cl = texture2D(uStr, suv * uDen * 0.13);
      float cover = st.r * (0.86 + 0.28 * cl.r) - vL, aa = max(fwidth(cover), 0.03); diffuseColor.a = smoothstep(-aa * 0.6, aa * 0.6, cover);
      if (diffuseColor.a < 0.1) discard;
      float sh = smoothstep(0.1, 0.9, vF); diffuseColor.rgb *= uTint * mix(1.0, mix(uRoot, uTip, pow(vL, 0.75)) * (0.74 + 0.52 * st.g), 0.3 + 0.7 * sh);`)
      .replace('#include <opaque_fragment>', `float fr = pow(1.0 - saturate(abs(dot(normalize(vViewPosition), normal))), 2.0);
      outgoingLight *= 1.0 + fr * uRim * 3.0 * vL;
      #include <opaque_fragment>`);
  }; return { mat, u };
}

// slippers, trimmings, towelling: a coat for a mesh that does not bend
export function addPile(mesh, { strands, layers = 13, length = 0.012, density = 16, root = 0.5, tip = 1.12, comb = [0, -0.35, 0], rim = 0.3, tint = '#ffffff', map = null } = {}) {
  const src = mesh.geometry, one = new Float32Array(src.attributes.position.count).fill(1), base = mesh.material.clone(); base.side = THREE.FrontSide; if (!map) base.map = null; const { mat, u } = pile(base, { strands, length, density, root, tip, comb, rim, tint }), m = new THREE.Mesh(stack(src, layers, new THREE.BufferAttribute(one, 1)), mat); m.receiveShadow = true; m.userData.u = u; mesh.add(m); return m;
}

export function addFur(mesh, { strands, layers = 26, length = 0.011, density = 9, root = 0.34, tip = 1.3, comb = [0, -0.25, -0.8], rim = 0.35, eyes, nose, tint = '#ffffff' } = {}) {
  const src = mesh.geometry, geo = stack(src, layers, src.attributes._fur || new THREE.BufferAttribute(furLengths(mesh, { eyes, nose }), 1)), { mat, u } = pile(mesh.material, { strands, length, density, root, tip, comb, rim, tint });
  const fur = new THREE.SkinnedMesh(geo, mat); fur.bind(mesh.skeleton, mesh.bindMatrix); fur.frustumCulled = false; fur.castShadow = false; fur.receiveShadow = true; fur.userData.u = u;
  mesh.parent.add(fur); fur.position.copy(mesh.position); fur.quaternion.copy(mesh.quaternion); fur.scale.copy(mesh.scale); return fur;
}

// where the eyes and nose are, in bind space, so the coat can thin out around them
export function faceParts(root) {
  const eyes = []; let nose = null; const v = new THREE.Vector3();
  root.traverse((o) => { if (!o.isSkinnedMesh) return; const n = o.material.name, p = o.geometry.attributes.position; if (/eye/i.test(n)) for (const s of [-1, 1]) { const b = new THREE.Box3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.x * s > 0) b.expandByPoint(v); } if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3()); eyes.push({ c, r: Math.max(d.x, d.y, d.z) / 2 }); } } if (/nose/i.test(n)) { const b = new THREE.Box3().setFromBufferAttribute(p), d = b.getSize(new THREE.Vector3()); nose = { c: b.getCenter(new THREE.Vector3()), r: Math.max(d.x, d.y, d.z) / 2 }; } });
  return { eyes, nose };
}
