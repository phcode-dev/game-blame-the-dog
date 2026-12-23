// What the house does when nobody expects it to. None of this is listed anywhere in the game, and nothing ever hints at it.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr, alike } from './kit.js'; import { DOOR } from './room.js'; import { wrap, lerp } from './rig.js'; import { makeOutside } from './outside.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

// Animals can speak on Christmas Eve. The second Christmas the dog has other things to say
const TALK = [
  ['One night a year, we get to talk.', 'So. I know it’s you.', 'Every year, it’s you.', 'I don’t mind. They always forgive me.', 'Merry Christmas, cat.'],
  ['You again.', 'I could tell them, you know.', 'I won’t.', 'Can I have my duck back, though?'],
];
// Jingle Bells, the chorus, in semitones above C. One tap, one note
const TUNE = [4, 4, 4, 4, 4, 4, 4, 7, 0, 2, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 2, 2, 4, 2, 7];

// a very small hat: a cone that has given up, a woolly rim and a bobble
function makeHat(head) {
  const wool = (color) => alike(pbr('wool_boucle', 0.05, { normal: 2, col: false, color })), red = wool('#9c1018'), white = wool('#e8e2d6'), N = 22, M = 14, P = [], U = [], I = [];
  for (let j = 0; j <= M; j++) { const k = j / M, r = lerp(0.03, 0.005, k ** 0.85); for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, f = 1 + 0.07 * Math.sin(a * 5 + k * 6) * (0.3 + k); P.push(Math.sin(a) * r * f + 0.05 * k * k * k, 0.082 * k * (1 - 0.3 * k * k), Math.cos(a) * r * f - 0.026 * k * k); U.push(i / N, k); } }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const cone = new THREE.BufferGeometry(); cone.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cone.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); cone.setIndex(I); cone.computeVertexNormals();
  // wool is mostly loose ends
  const tufts = [], q = new THREE.Quaternion(), tuft = (at, dir, s) => { q.setFromUnitVectors(UP, dir); tufts.push(new THREE.ConeGeometry(0.0025 * s, 0.0058 * s, 4).applyQuaternion(q).translate(at.x, at.y, at.z)); }, any = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
  for (let i = 0; i < 340; i++) { const a = any(i, 1) * Math.PI * 2, b = any(i, 2) * Math.PI * 2, out = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); tuft(V(Math.sin(a) * 0.03, 0, Math.cos(a) * 0.03).addScaledVector(out, 0.0082), out.add(V(any(i, 3) - 0.5, any(i, 4) - 0.5, any(i, 5) - 0.5).multiplyScalar(1.7)).normalize(), 0.8 + any(i, 6) * 0.6); }
  const tip = V(0.05, 0.0575, -0.026); for (let i = 0; i < 230; i++) { const y = 1 - (2 * (i + 0.5)) / 230, a = i * 2.4, r = Math.sqrt(1 - y * y), out = V(Math.cos(a) * r, y, Math.sin(a) * r); tuft(tip.clone().addScaledVector(out, 0.0112), out.add(V(any(i, 7) - 0.5, any(i, 8) - 0.5, any(i, 9) - 0.5).multiplyScalar(1.7)).normalize(), 0.9 + any(i, 3) * 0.5); }
  const trim = mergeGeometries([new THREE.TorusGeometry(0.03, 0.0078, 10, 30).rotateX(Math.PI / 2), new THREE.SphereGeometry(0.0112, 14, 10).translate(tip.x, tip.y, tip.z), ...tufts]);
  const hat = new THREE.Group(); for (const [g, m] of [[cone, red], [trim, white]]) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; hat.add(o); }
  // worn between the ears, a little to one side. The place is given as the cat stands in its file, then handed to the bone
  const at = new THREE.Matrix4().compose(V(0.004, 0.297, 0.163), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, -0.16)), V(1, 1, 1)).premultiply(head.userData.bind.clone().invert()); at.decompose(hat.position, hat.quaternion, hat.scale); hat.visible = false; head.add(hat); return hat;
}

export function makeSecrets({ S, H, W, G, cat, dog, props, room, tree, bits, head, dogHead, sound, ui, view, R, folk, calm }) {
  const X = { get away() { return out.away; }, playing: 0 }, say = (who, t, s) => ui.say(who, t, s), quiet = () => S.on && H.state === 'off' && S.santa !== 'here';

  // ---------- the hat Santa leaves behind, once he has taken the blame ----------
  const hat = makeHat(head); hat.visible = kept('dog:hat') === '1'; let hatT = 0;
  const dress = (dt) => { if (hat.visible || !S.dares.has('santa')) return; if (!hatT) { hatT = 0.001; keep('dog:hat', '1'); } if (S.santa !== 'been' || H.state !== 'off' || (hatT += dt) < 1.4) return; hat.visible = true; const p = V().setFromMatrixPosition(head.matrixWorld).add(V(0, 0.07, 0)); bits.puff(p, 7, 0.05, 0.12); sound.play('bells', { at: p, gain: 0.45, rate: 1.3 }); say('', 'He left you his hat.', 3); };

  // ---------- sit with the dog for a while, when the house is quiet ----------
  const D = { on: false, wait: 0, i: 0, next: 0, done: false, lines: TALK[kept('dog:talked') === '1' ? 1 : 0] };
  const hush = (left) => { D.on = false; D.wait = 0; cat.look = null; if (dog.state === 'talk') dog.talk(false, left); };
  const chat = (dt) => {
    if (D.done) return; const near = cat.sitting && cat.grounded && cat.pos.y < 0.3 && Math.hypot(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z) < 1.15;
    if (!D.on) { D.wait = near && quiet() && !S.first && /^(sleep|huh|stay)$/.test(dog.state) ? D.wait + dt : 0; if (D.wait > 5) { D.on = true; D.next = 1.3; dog.talk(true); } return; }
    if (dog.state !== 'talk') return hush(); if (H.state !== 'off') { say('DOG', 'Act natural.', 2); return hush(true); } if (!near) return hush();
    S.quiet = Math.min(S.quiet || 0, 6); cat.look = V().setFromMatrixPosition(dogHead.matrixWorld); if ((D.next -= dt) > 0) return;
    if (D.i >= D.lines.length) { D.done = true; keep('dog:talked', '1'); return hush(); }
    const t = D.lines[D.i++], s = 1.5 + t.length * 0.045; dog.saying = s * 0.7; D.next = s + 0.7; say('DOG', t, s); sound.play('sigh', { at: dog.pos, gain: 0.45, rate: 0.62 });
  };

  // ---------- the stone cat only moves when nobody is looking ----------
  const C = { out: 0, back: -1, rest: 0 }, see = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(V(), 0.24), turn = new THREE.Quaternion(), stone = () => { const it = props.byName['Stone cat']; return it?.body && !it.broken && !it.held && !it.wait && it.obj.visible ? it : null; };
  const statue = (dt) => {
    C.rest -= dt; const it = stone(); if (!it || !S.on) return; const p = it.obj.position; if (C.back >= 0 && (C.back -= dt) < 0) { sound.play('meow', { at: p, gain: 0.7, rate: 0.52, vary: 0.02 }); say('STONE CAT', 'Meow.', 2); }
    ball.center.set(p.x, p.y + 0.14, p.z); see.setFromProjectionMatrix(m4.multiplyMatrices(R.camera.projectionMatrix, R.camera.matrixWorldInverse)); C.out = see.intersectsSphere(ball) ? 0 : C.out + dt; if (C.out < 0.6 || W.time - it.touchT < 2 || UP.clone().applyQuaternion(it.obj.quaternion).y < 0.97) return;
    const f = V(0, 0, 1).applyQuaternion(it.obj.quaternion), a = wrap(Math.atan2(cat.pos.x - p.x, cat.pos.z - p.z) - Math.atan2(f.x, f.z)), d = Math.hypot(cat.pos.x - p.x, cat.pos.z - p.z); if (Math.abs(a) < 0.3 || d < 0.3) return;
    turn.setFromAxisAngle(UP, a).multiply(it.obj.quaternion); it.obj.quaternion.copy(turn); it.body.setRotation(turn, false); C.out = 0; X.turned = (X.turned || 0) + 1; if (d < 2.6) sound.play('thud', { at: p, gain: 0.07, rate: 1.9 });
  };

  // ---------- the ukulele knows one song ----------
  const T = { i: 0, idle: 9 };
  X.strum = (it, at) => { if (T.idle > 7) T.i = 0; T.idle = 0; X.playing = 0.7; sound.pluck(at, TUNE[T.i++]); if (it.body) { /* played, not pushed: holding the paw still pushes it off */ it.body.setLinvel({ x: 0, y: 0, z: 0 }, true); it.body.setAngvel({ x: 0, y: 0, z: 0 }, true); } if (T.i > 11 && !tree.S.down) T.glow = 1; if (T.i === 11) say('', 'Jingle all the way.', 2); if (T.i >= TUNE.length) { T.i = 0; T.end = 1.1; } };
  const song = (dt) => { T.idle += dt; X.playing = Math.max(0, X.playing - dt); if (T.glow && !tree.S.down) { T.glow = Math.max(0, T.glow - dt * 2.2); tree.S.lit = 1 + T.glow * 0.9; } if (T.end && (T.end -= dt) <= 0) { T.end = 0; if (H.state === 'off') { say('DAD', 'Is that… a ukulele?', 2.6); sound.play('groan', { gain: 0.5, muffle: 1000 }); S.alert = Math.max(S.alert, 0.7); } } };

  // ---------- the door is only ever open while somebody is in the room ----------
  let armed = true; const out = makeOutside({ S, H, G, cat, folk, room, sound, ui, view, R, calm });
  const door = () => { if (cat.pos.x > -2.7) armed = true; if (!armed || !S.on || !H.P?.present || room.doorOpen < 0.6 || cat.mode !== 'ground' || cat.pos.y > 0.3 || cat.pos.x > -3.12 || cat.pos.z < DOOR.z0 + 0.04 || cat.pos.z > DOOR.z1 - 0.04 || cat.speed < 0.15 || Math.sin(cat.yaw) > -0.5) return; armed = false; out.go(); };
  X.outside = (dt) => out.update(dt); X.out = out;

  X.meow = () => { const it = stone(); if (!it || !S.on || C.rest > 0) return; const p = it.obj.position, dx = p.x - cat.pos.x, dz = p.z - cat.pos.z, l = Math.hypot(dx, dz); if (l < 1.5 && (dx * Math.sin(cat.yaw) + dz * Math.cos(cat.yaw)) / l > 0.4) { C.back = 1.2; C.rest = 5; } };
  X.update = (dt) => { dress(dt); chat(dt); statue(dt); song(dt); door(); }; X.hat = hat; X.dog = D; return X;
}
