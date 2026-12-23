// Past the door there is a painted hall, nine stairs and nothing else. Anybody who gets out finds the others waiting for their cue,
// and then sees the whole house for what it is: one lit room, hanging in the dark.
import * as THREE from 'three'; import { SEE, OPEN, LOW } from './kit.js'; import { clamp, damp, dampAngle, lerp } from './rig.js';
// One button, officially. The name is a way out too, but only says so to a pointer, a Tab or a tap that lands on it.
const NAME = 'Krrish', HOME = 'https://krisby.in';
const WORDS = { title: 'That’s the whole house, I’m afraid.', text: 'One room, nine stairs and nothing at the top. I’m Krrish. I built it, and you just walked out.', back: 'Back to the crime' };
// who says what in the hall. X is whoever is not on, Y is whoever is
const TALK = {
  first: [['SANTA', 'Am I on yet?'], ['X', 'Not yet. Y’s still in there.'], ['SANTA', 'The cat can see us.'], ['X', 'Stay in character.']],
  after: [['SANTA', 'How was I?'], ['X', 'Shh. Y’s still in there.'], ['SANTA', 'The cat can see us.'], ['X', 'Stay in character.']],
  alone: [['X', 'You can’t be out here.'], ['X', 'I’m not on yet.']], again: [['X', 'It’s back.'], ['SANTA', 'Don’t look at it.']],
};
const STYLE = `
.outside > :not(canvas, script, style, #say, #fade, #rest, #hall) { visibility: hidden !important; }
#hall { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: none; box-shadow: none; color: #f6ead0; }
#hall::backdrop { background: none; }
#hall article { position: absolute; right: clamp(24px, 5vw, 84px); bottom: calc(clamp(22px, 6vh, 64px) + env(safe-area-inset-bottom)); width: min(41vw, 640px); outline: 0; }
#hall h2 { margin: 0 0 .14em; font: 400 min(clamp(62px, 8vw, 138px), 17vh)/.76 var(--hand); text-wrap: balance; }
#hall p { margin: 0 0 clamp(14px, 3vh, 28px); max-width: 23em; font: 400 min(clamp(27px, 2.5vw, 38px), 5.4vh)/1.02 var(--scrawl); text-wrap: pretty; }
#hall button { padding: 17px 26px 16px 50px; font: 700 21px/1 var(--form); color: #1b130c; border: 0; border-radius: 0; text-decoration: none; cursor: pointer; rotate: -2deg; background: radial-gradient(circle at 25px 50%, #0a0605 0 5px, #8a6a40 5.5px 8px, transparent 8.5px), linear-gradient(170deg, #f0d7a8, #d2ab70); clip-path: polygon(20px 0, 100% 0, 100% 100%, 20px 100%, 0 74%, 0 26%); transition: rotate .2s; }
#hall button:hover { rotate: 0deg; } #hall button:focus-visible { outline: 0; box-shadow: inset 0 0 0 4px #a5161d; }
#hall a { position: relative; display: inline-block; color: inherit; text-decoration: none; outline: 0; -webkit-tap-highlight-color: transparent; }
#hall a span { position: absolute; left: 50%; bottom: 92%; padding: 9px 14px 8px; font: 700 19px/1 var(--form); color: #1b130c; background: linear-gradient(170deg, #f0d7a8, #d2ab70); translate: -50% 8px; rotate: 5deg; scale: .7; opacity: 0; visibility: hidden; transition: .22s cubic-bezier(.3, 1.6, .5, 1); transition-property: translate, rotate, scale, opacity, visibility; }
#hall a:is(:focus-visible, .found) { color: #ffd58a; } #hall a:is(:focus-visible, .found) span { translate: -50% 0; rotate: -3deg; scale: 1; opacity: 1; visibility: visible; }
@media (hover: hover) { #hall a:hover { color: #ffd58a; } #hall a:hover span { translate: -50% 0; rotate: -3deg; scale: 1; opacity: 1; visibility: visible; } }
#hall a:focus-visible span { box-shadow: 0 0 0 3px #a5161d; }
#hall[open] :is(h2, p, button) { animation: up .7s cubic-bezier(.2, .8, .3, 1) backwards; } #hall[open] p { animation-delay: .5s; } #hall[open] button { animation-delay: .9s; }
@keyframes up { from { opacity: 0; transform: translateY(22px); } }
@media (max-aspect-ratio: 1/1) { #hall article { left: 24px; right: 24px; width: auto; max-width: 640px; } #hall h2 { font-size: min(clamp(66px, 17vw, 128px), 13vh); } #hall p { font-size: clamp(27px, 7vw, 40px); } }
@media (max-height: 520px) { #hall h2 { font-size: 16vh; } #hall article { width: 43vw; right: 20px; bottom: 16px; } #hall p { margin-bottom: 8px; } #hall button { padding-block: 12px 11px; } }
@media (prefers-reduced-motion: reduce) { #hall[open] :is(h2, p, button) { animation: none; } #hall a span { transition: none; } }`;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (k) => { const x = clamp(k, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const SPOT = V(-4.62, 0, 1.12), FEET = V(-5.28, 0.34, 0.6), THERE = V(-4.02, 0.28, 1.9), IN = 3, FLY = 5.6, LAMP = [V(-5.25, 1.5, 0), V(-3.9, 0.1, 1.45), 0.5];

export function makeOutside({ S, H, G, cat, folk, room, sound, ui, view, R, calm }) {
  const X = { away: false, t: 0, times: 0 }, cam = R.camera, spin = { x: 0, y: 0, tx: 0, ty: 0 }; let box = null, path = null, lines = [], pull = 0, was0 = null, mate = null, saint = null, open = false;
  const build = () => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
    const el = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text, ...more });
    box = el('dialog', '', { id: 'hall' }); box.setAttribute('aria-labelledby', 'hallw'); const card = el('article', '', { tabIndex: -1, autofocus: true }), text = el('p', ''), name = el('a', NAME, { href: HOME, target: '_blank', rel: 'noopener' }), [before, after] = WORDS.text.split(NAME);
    // a finger finds the address first and follows it second
    let finger = false; name.append(el('span', new URL(HOME).host)); text.append(before, name, after); box.addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch'; if (!name.contains(e.target)) name.classList.remove('found'); }); name.addEventListener('click', (e) => { if (finger && !name.classList.contains('found')) { e.preventDefault(); name.classList.add('found'); } });
    card.append(el('h2', WORDS.title, { id: 'hallw' }), text, el('button', WORDS.back, { type: 'button', onclick: () => box.close() })); box.append(card); document.body.append(box); box.addEventListener('close', back);
    addEventListener('pointermove', (e) => { spin.tx = (e.clientX / innerWidth) * 2 - 1; spin.ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
    // a fresh click, tap, Space or Enter hurries things along. The key that walked the cat out does not
    for (const k of ['pointerdown', 'keydown']) addEventListener(k, (e) => { if (X.away && !open && !document.body.classList.contains('paused') && (k === 'pointerdown' || (!e.repeat && /^(Space|Enter|Escape)$/.test(e.code)))) X.skip = true; });
  };
  // the whole house, from where nobody was meant to stand. It turns a little under the pointer, and leaves room for the words
  const far = () => {
    const tall = cam.aspect < 1, fov = tall ? 34 : 30, a = -0.8 + spin.x * 0.34, e = 0.62 + spin.y * 0.12, d = tall ? 16.4 / cam.aspect : 18.4 * Math.max(1, 1.5 / cam.aspect), c = V(-1.25, 0.75, 0.3), dir = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), half = d * Math.tan((fov * Math.PI) / 360);
    const right = V(dir.z, 0, -dir.x).normalize(), up = V().crossVectors(dir, right); c.addScaledVector(right, tall ? 0 : half * cam.aspect * clamp(0.32 + (cam.aspect - 1.7) * 0.24, 0.28, 0.44)).addScaledVector(up, -half * (tall ? 0.47 : 0.1)); return { p: c.clone().addScaledVector(dir, d), l: c, fov };
  };
  const wire = (...p) => new THREE.CatmullRomCurve3(p, false, 'centripetal');
  X.go = () => {
    if (!box) build(); X.away = true; X.t = 0; X.times++; open = false; X.skipped = false; view.shot(null); document.body.classList.add('outside'); ui.hud(false); ui.suspicion(0); ui.where(null, cam); ui.labels(null, null, cam); ui.say('', '', 0); cat.look = null; const L = room.landing; was0 ||= [L.position.clone(), L.target.position.clone(), L.angle];
    mate = H.P === folk.dad ? folk.mum : folk.dad; saint = folk.santa.present ? null : folk.santa; const set = X.times > 1 && saint ? 'again' : !saint ? 'alone' : S.santa === 'been' ? 'after' : 'first', name = (n) => n[0] + n.slice(1).toLowerCase();
    let at = IN + 0.35; lines = TALK[set].map(([who, t]) => { const s = 1.05 + t.length * 0.042, o = { at, s, who: who === 'X' ? mate.L.name : who, t: t.replace('Y', name(H.P.L.name)) }; at += s + 0.25; return o; }); pull = at - 0.5;
    mate.show(true); mate.pos.set(-4.08, 0, 1.6); saint?.show(true); saint?.pos.set(-4.02, 0, 2.27); for (const P of [mate, saint]) if (P) { P.yaw = -Math.PI / 2 - 0.12; P.path = []; P.face = null; P.speed = 0; P.want.set(-5.4, 0.3, P.pos.z); P.aim.copy(P.want); P.hi0 ||= P.hi.clone(); P.hi.set(0.5, 1.05); } mate.lamp.visible = false;
    const l = V(); cam.getWorldDirection(l); l.multiplyScalar(1.2).add(cam.position); X.fov = cam.fov; path = { p: wire(cam.position.clone(), V(-3.05, 0.5, 0.92), V(-4.3, 0.48, 0.5), FEET), l: wire(l, V(-4.5, 0.2, 0.95), V(-4.5, 0.22, 1.25), THERE) }; if (calm) { ui.fade(1); X.t = -0.8; }
  };
  const lamp = (k) => { const L = room.landing; L.position.lerpVectors(was0[0], LAMP[0], k); L.target.position.lerpVectors(was0[1], LAMP[1], k); L.target.updateMatrixWorld(); L.angle = lerp(was0[2], LAMP[2], k); };
  const back = () => {
    if (!X.away) return; box.querySelector('a').classList.remove('found'); lamp(0); for (const P of [mate, saint]) if (P) P.hi.copy(P.hi0); open = false; X.away = false; document.body.classList.remove('outside'); ui.hud(true); mate.show(false); mate.lamp.visible = true; saint?.show(false); G.lantern.intensity = 0; H.red = 0; H.P.face = X.face || H.P.face;
    cat.look = null; cat.place(-3.02, 0, 0.92, Math.PI / 2); cat.speed = 0; view.yaw = Math.PI / 2; view.pitch = 0.24; view.drag = 0; view.at.copy(cat.pos).setY(0.2); view.last = calm ? null : { p: cam.position.clone(), l: X.at.clone() }; view.k = calm ? 0 : 1; ui.fade(0);
  };
  const said = (t) => { const now = lines.find((o) => t >= o.at && t < o.at + o.s); if (now && !now.done) { now.done = true; ui.say(now.who, now.t, now.s); sound.play('sigh', { at: (now.who === 'SANTA' ? saint : mate).pos.clone().setY(1.3), gain: 0.25, rate: now.who === 'SANTA' ? 0.8 : 1.15 }); } return now; };
  X.update = (dt) => {
    X.t += dt; const t = X.t, was = cat.pos.clone(); SEE.value = 0; OPEN.value = 0; LOW.value = 0.035; if (X.skip && t > IN && t < pull) { pull = t; lines = []; } X.skip = false;
    // the cat wanders out, sees them and sits down to look
    const go = V().subVectors(SPOT, cat.pos).setY(0), left = go.length(), walk = t < 2.4 && left > 0.05, face = walk ? Math.atan2(go.x, go.z) : 0.62; cat.pos.y = damp(cat.pos.y, 0, 10, dt); if (walk) cat.pos.addScaledVector(go.normalize(), Math.min(left, 0.82 * dt)); cat.yaw = dampAngle(cat.yaw, face, walk ? 6 : 5, dt); cat.speed = walk ? was.distanceTo(cat.pos) / Math.max(dt, 1e-3) : 0;
    const who = said(t), up = t > pull + 1.2 ? X.at && cam.position : who ? (who.who === 'SANTA' ? saint : mate).pos.clone().setY(1.3) : t > 1.9 ? mate.pos.clone().setY(1.2) : null; cat.look = up ? up.clone() : null; cat.puppet(dt, walk ? 'Walk' : 'Sit', walk ? cat.speed / cat.REF.Walk : 1);
    // waiting for their cue
    /* the light keeps to their legs, and comes up as the house gets small */ const lit = calm ? +(t > pull) : ease((t - pull - FLY * 0.42) / (FLY * 0.5)); lamp((calm ? 1 : ease((t - 0.5) / 1.9)) * (1 - lit)); for (const P of [mate, saint]) if (P) P.hi.set(0.5, 1.05).lerp(P.hi0, lit); const seen = lines[2] && t > lines[2].at, eyes = cat.pos.clone().setY(0.2); for (const P of [saint, mate]) if (P) { const other = P === mate ? saint : mate; if (seen && t < (lines[3]?.at || 1e9)) P.want.copy(eyes); else if (who && other && who.who === other.L.name) P.want.copy(other.pos).setY(0.7); else P.want.set(P.pos.x - 1.6, 0.3, P.pos.z + Math.sin(t * 0.5 + P.pos.z) * 0.3); P.update(dt); }
    if (saint) { G.lantern.intensity = damp(G.lantern.intensity, 0.35 + lit * 0.8, 3, dt); }
    // and the one who is on goes on looking
    const P = H.P; if (!P.path.length) { P.face = null; P.want.set(P.pos.x + Math.sin(P.yaw + Math.sin(t * 0.7) * 0.85) * 2.1, 0.15 + 0.25 * Math.sin(t * 0.43), P.pos.z + Math.cos(P.yaw + Math.sin(t * 0.7) * 0.85) * 2.1); if (t > pull && (X.rest = (X.rest || 0) - dt) < 0) { X.rest = 4.2; const q = [[-1.6, 0.4], [0.9, 0.3], [1.5, 1.4], [-1.9, 1.5]][Math.floor(t / 4.2) % 4]; P.go(q[0], q[1], 0.25); } } P.update(dt);
    // one shot: through the door, round to the two of them, then back and up until the house runs out
    for (const k of ['x', 'y']) spin[k] = damp(spin[k], t > pull + FLY * 0.6 ? spin['t' + k] : 0, 2.2, dt); const f = far(), portrait = cam.aspect < 0.8; let p, l, fov; const near = portrait ? 58 : 46;
    if (t < pull) { const k = calm ? 1 : ease(t / IN), h = clamp((t - IN) / 5, 0, 1); p = path.p.getPoint(k); l = path.l.getPoint(k); l.y += h * 0.1; p.x += h * 0.12; fov = lerp(X.fov, near, k); X.from = { p: p.clone(), l: l.clone(), fov }; }
    else { const k = calm ? 1 : ease((t - pull) / FLY); const a = X.from; p = wire(a.p, V(-6.7, 0.95, 1.5), V(-9, 3.4, 4.2), f.p).getPoint(k); l = wire(a.l, V(-3.9, 0.8, 1.5), V(-2.7, 0.9, 0.9), f.l).getPoint(k); fov = lerp(a.fov, f.fov, k); }
    if (calm) { if (t > -0.05 && !X.lit) { X.lit = 1; ui.fade(0); } if (t > pull - 0.8 && t < pull && X.lit < 2) { X.lit = 2; ui.fade(1); } if (t > pull + 0.1 && X.lit < 3) { X.lit = 3; ui.fade(0); } }
    cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l); X.at = l; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    if (!open && t > pull + (calm ? 0.6 : FLY * 0.8)) { open = true; X.lit = 0; ui.say('', '', 0); box.showModal(); }
  };
  X.shown = () => open; return X;
}
