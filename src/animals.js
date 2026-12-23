// Loads an animal, grows its coat and gives it clips to play.
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { grab } from './load.js'; import { addFur, strandTexture, faceParts } from './fur.js'; import { makeEyes, makeHairs } from './eyes.js';
let strands; const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function loadAnimal(file, { layers = 26, length = 0.011, density = 9, fur = true, furOpts = {}, eyes = false } = {}) {
  const g = await loader.parseAsync(await grab(file), ''), root = g.scene, meshes = []; let coat = null, shell = null; strands ||= strandTexture();
  // positions and directions travel as whole numbers (tools/shrink.mjs), but the fur is measured in metres
  const back = (g, k, by) => { const a = g.attributes[k]; if (a.array instanceof Float32Array || a.data?.array instanceof Float32Array) return; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i) / by; f[i * 3 + 1] = a.getY(i) / by; f[i * 3 + 2] = a.getZ(i) / by; } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); g.boundingBox = g.boundingSphere = null; };
  root.traverse((o) => { if (!o.isMesh) return; back(o.geometry, 'position', 8192); back(o.geometry, 'normal', 1); meshes.push(o); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; const n = o.material.name; if (n === 'Shell') shell = o; else if (!coat && /fur|coat/i.test(n)) coat = o; if (/whisker/i.test(n)) o.castShadow = false; });
  const bones = {}, skel = coat.skeleton; skel.bones.forEach((b, i) => { bones[b.name] = b; b.userData.bind = skel.boneInverses[i].clone().invert(); b.userData.rest = { p: b.position.clone(), q: b.quaternion.clone() }; });
  if (coat) { coat.material = coat.material.clone(); coat.material.color.setScalar(0.62); }
  let hair = null; if (fur) hair = addFur(shell || coat, { strands, layers, length, density, ...(shell?.geometry.attributes._fur ? {} : faceParts(root)), ...furOpts }); for (const m of meshes) m.castShadow = m === (shell || coat); if (shell) shell.layers.set(1);
  const spec = g.parser.json.extras?.eye || g.parser.json.asset?.extras?.eye || g.userData?.eye, eye = eyes && spec ? makeEyes(bones.Head, spec, eyes === true ? {} : eyes) : null;
  const hairs = eye && spec.hairs ? makeHairs(bones.Head, spec) : null;
  const mixer = new THREE.AnimationMixer(root), acts = {};
  // the mixer only rewrites bones whose value changed, so anything the game turned on top of a still bone would pile up frame after frame. Hand it back a clean skeleton first.
  { const L = Object.values(bones).map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() })), step = mixer.update.bind(mixer); mixer.update = (dt) => { for (const o of L) { o.b.quaternion.copy(o.q); o.b.position.copy(o.p); } step(dt); for (const o of L) { o.q.copy(o.b.quaternion); o.p.copy(o.b.position); } return mixer; }; } for (const c of g.animations) { acts[c.name] = mixer.clipAction(c); }
  let cur = null; const play = (name, fade = 0.2, speed = 1) => { const a = acts[name]; if (!a) return; a.timeScale = speed; if (cur === a) return; a.reset().setEffectiveWeight(1).play(); if (cur) a.crossFadeFrom(cur, fade, false); cur = a; };
  return { root, bones, coat, hair, eye, mixer, acts, play, clips: g.animations, get current() { return cur; }, json: g.parser.json };
}
