// Cat eyes: a real ball with a wet cornea, fibres in the iris, a pupil that opens in the dark, and the mirror behind it that flashes in torchlight.
import * as THREE from 'three';

export function makeEyes(headBone, spec, { iris = '#b8862b', outer = '#5d6b1e' } = {}) {
  const S = 0.01, inv = new THREE.Vector3(spec.origin[0], spec.origin[1], spec.origin[2]).sub(new THREE.Vector3().setFromMatrixPosition(headBone.userData.bind)), R = spec.r * S, eyes = [], u = { uPupil: { value: 0.72 }, uShine: { value: 0 }, uLook: { value: new THREE.Vector2() }, uIris: { value: new THREE.Color(iris) }, uOuter: { value: new THREE.Color(outer) } };
  const mat = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vVO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = normalize(position); vVO = normalize((inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO, vVO; uniform float uPupil, uShine; uniform vec3 uIris, uOuter; float eGlow = 0.0;
      float h1(float n){ return fract(sin(n) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }`)
      .replace('#include <color_fragment>', `
      vec3 d = refract(-vVO, vO, 0.75); float k = 0.16 / max(0.25, dot(-d, vec3(0.0, 0.0, 1.0)));      // look through the cornea to the iris behind it
      vec2 p = (vO + d * k).xy / 0.82; float r = length(p), a = atan(p.y, p.x);
      float slit = mix(0.12, 1.0, uPupil), pr = length(vec2(p.x / (slit * 0.86), p.y / mix(0.8, 0.86, uPupil)));
      float fib = n1(a * 26.0 + 7.0 * n1(r * 5.0)) * 0.55 + n1(a * 61.0 + r * 3.0) * 0.45;
      vec3 c = mix(uIris * 1.25, uOuter, smoothstep(0.35, 1.0, r)) * (0.55 + 0.75 * fib); c = mix(c, uIris * 1.7, (1.0 - smoothstep(0.02, 0.22, abs(pr - 1.12))) * 0.4);
      c *= 1.5; c *= mix(1.0, 0.1, smoothstep(0.76, 0.98, r)); c = mix(c, vec3(0.012, 0.008, 0.006), smoothstep(1.02, 1.12, r) );
      float pupil = 1.0 - smoothstep(0.94, 1.02, pr); c = mix(c, vec3(0.002), pupil); eGlow = pupil * uShine;
      diffuseColor.rgb = c * 0.95;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += mix(vec3(0.55, 1.0, 0.45), vec3(1.0, 0.85, 0.35), smoothstep(0.0, 0.8, length(vO.xy))) * eGlow * 1.6;');
  };
  const geo = new THREE.SphereGeometry(R, 40, 28); { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const z = v.z / R; if (z > 0.55) v.multiplyScalar(1 + 0.05 * ((z - 0.55) / 0.45) ** 2); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); }
  const lidGeo = new THREE.SphereGeometry(R * 1.055, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }); { const p = lidGeo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0.02, 0.009, 0.006), b = new THREE.Color(0.42, 0.22, 0.1), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { q.copy(a).lerp(b, THREE.MathUtils.smoothstep(p.getY(i) / R, 0.3, 0.62)); c.set([q.r, q.g, q.b], i * 3); } lidGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(spec.c[0] * S * s, spec.c[1] * S, spec.c[2] * S).add(inv); const f = new THREE.Vector3(spec.f[0] * s, spec.f[1], spec.f[2]), upv = new THREE.Vector3(spec.v[0] * s, spec.v[1], spec.v[2]), m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(upv, f), upv, f); pivot.quaternion.setFromRotationMatrix(m);
    const ball = new THREE.Mesh(geo, mat); ball.receiveShadow = true; const lid = new THREE.Mesh(lidGeo, lidMat), low = new THREE.Mesh(lidGeo, lidMat); pivot.add(ball, lid, low); headBone.add(pivot); eyes.push({ pivot, ball, lid, low, s });
  }
  const st = { open: 1, blink: 0, next: 2, look: new THREE.Vector2(), target: new THREE.Vector2(), pupil: 0.42, wantPupil: 0.42, wantOpen: 1 };
  return { u, st, blink() { st.blink = 1; }, update(dt) {
    st.next -= dt; if (st.next < 0) { st.blink = 1; st.next = 2 + Math.random() * 5; } st.blink = Math.max(0, st.blink - dt * 5.5); st.open += (st.wantOpen - st.open) * (1 - Math.exp(-dt * 7)); st.pupil += (st.wantPupil - st.pupil) * (1 - Math.exp(-dt * 4)); st.look.lerp(st.target, 1 - Math.exp(-dt * 12)); u.uPupil.value = st.pupil;
    const o = st.open * (1 - Math.sin(Math.min(1, st.blink) * Math.PI)); for (const e of eyes) { e.ball.rotation.set(-st.look.y, st.look.x, 0); e.lid.rotation.x = THREE.MathUtils.lerp(0.28, -1.02, o); e.low.rotation.x = Math.PI + THREE.MathUtils.lerp(0.22, 0.98, o); }
  } };
}

// Whiskers and brows: ribbons that turn to face the camera. They never get thinner than a pixel, they only fade, so they do not break into dots.
export function makeHairs(headBone, spec) {
  const inv = new THREE.Vector3(...spec.origin).sub(new THREE.Vector3().setFromMatrixPosition(headBone.userData.bind)), P = [], D = [], A = [], I = [], n = 18, d = new THREE.Vector3();
  for (const h of spec.hairs) for (const s of [-1, 1]) { const jit = () => (Math.random() - 0.5) * 0.09; d.set(h[3] * s, h[4] + jit(), h[5] + jit()).normalize(); const L = h[6] * (0.92 + Math.random() * 0.16), at = (t) => [h[0] * s + d.x * L * t, h[1] + d.y * L * t - h[7] * t * t * L, h[2] + d.z * L * t - 0.18 * t * t * L], b0 = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), q = at(t + 0.02), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; for (const e of [-1, 1]) { P.push(p[0] * 0.01 + inv.x, p[1] * 0.01 + inv.y, p[2] * 0.01 + inv.z); D.push(...v); A.push(e, t, Math.random()); } if (i < n) { const k = b0 + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
  const u = { uH: { value: 900 }, uT: { value: 0 } }, m = new THREE.MeshStandardMaterial({ color: '#fffaf2', emissive: '#fff1dc', emissiveIntensity: 0.05, roughness: 0.4, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aDir, aK; uniform float uH, uT; varying float vA;').replace('#include <project_vertex>', `vec3 w0 = transformed; w0.y += sin(uT * 2.1 + aK.x * 0.0 + position.x * 60.0) * 0.0006 * aK.y * aK.y; vec4 mvPosition = modelViewMatrix * vec4(w0, 1.0); vec3 td = normalize((modelViewMatrix * vec4(aDir, 0.0)).xyz), sd = normalize(cross(td, normalize(mvPosition.xyz)));
      float rad = 0.00015 * (1.0 - 0.88 * aK.y), px = -mvPosition.z / (projectionMatrix[1][1] * uH * 0.5); float wide = max(rad, px * 0.62); vA = clamp(rad / wide, 0.0, 1.0) * smoothstep(0.0, 0.05, aK.y); mvPosition.xyz += sd * aK.x * wide; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = vA * 0.9;'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; headBone.add(mesh); mesh.onBeforeRender = (r) => { u.uH.value = r.domElement.height; u.uT.value = performance.now() / 1000; }; return mesh;
}
