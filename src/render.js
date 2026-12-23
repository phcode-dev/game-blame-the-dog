// Renderer, lens and film: ambient occlusion, bloom, focus, grain. Reflections are corrected for the shape of the room.
import * as THREE from 'three'; import { EffectComposer, RenderPass, EffectPass, BloomEffect, DepthOfFieldEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, Effect } from 'postprocessing'; import { N8AOPostPass } from 'n8ao';

export const ROOM = { x: 3.4, z: 2.7, h: 2.75, probe: new THREE.Vector3(0.2, 1.0, 0) };
// one probe in the middle of the room, bent so that reflections line up with the real walls
{ const k = 'envmap_physical_pars_fragment', f = (n) => n.toFixed(3), c = THREE.ShaderChunk[k];
  THREE.ShaderChunk[k] = `vec3 roomBend( vec3 d ) { vec3 wp = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition; vec3 mn = vec3( ${f(-ROOM.x)}, 0.0, ${f(-ROOM.z)} ), mx = vec3( ${f(ROOM.x)}, ${f(ROOM.h)}, ${f(ROOM.z)} ); if ( any( lessThan( wp, mn - 0.3 ) ) || any( greaterThan( wp, mx + 0.3 ) ) ) return d; vec3 a = ( mx - wp ) / d, b = ( mn - wp ) / d, m = max( a, b ); return normalize( wp + d * min( min( m.x, m.y ), m.z ) - vec3( ${f(ROOM.probe.x)}, ${f(ROOM.probe.y)}, ${f(ROOM.probe.z)} ) ); }\n` + c.replace('envMapRotation * reflectVec', 'envMapRotation * roomBend( reflectVec )'); }

// most of a frame goes on lighting. A lamp that is off, out of reach or behind the surface adds nothing, so do not work it out
{ const k = 'lights_fragment_begin', C = THREE.ShaderChunk, need = 'if ( directLight.visible && dot( directLight.color, vec3( 1.0 ) ) > 0.002 && ( dot( geometryNormal, directLight.direction ) > 0.0 || dot( geometryClearcoatNormal, directLight.direction ) > 0.0 ) ) ', re = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  C[k] = C[k].replaceAll(re, need + '{ ' + re + ' }').replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;', need.replace('visible &&', 'visible && receiveShadow &&') + 'directLight.color *= getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] );');
  // a lamp mirrored in the polished floor should glint, not blind
  C.lights_fragment_end += '\nreflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 1.6 ) );\n';
  // the same soft edge from 9 looks at the shadow map instead of 16
  const s = 'shadowmap_pars_fragment', a = C[s].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = C[s].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )'); C[s] = C[s].slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 tx = vec2( 1.0 ) / shadowMapSize, f = fract( shadowCoord.xy * shadowMapSize ), uv = shadowCoord.xy + ( 0.5 - f ) * tx; vec3 wx = vec3( 1.0 - f.x, 1.0, f.x ) * 0.5, wy = vec3( 1.0 - f.y, 1.0, f.y ) * 0.5; float z = shadowCoord.z;
      shadow = wy.x * ( wx.x * texture2DCompare( shadowMap, uv + vec2( -tx.x, -tx.y ), z ) + wx.y * texture2DCompare( shadowMap, uv + vec2( 0.0, -tx.y ), z ) + wx.z * texture2DCompare( shadowMap, uv + vec2( tx.x, -tx.y ), z ) )
        + wy.y * ( wx.x * texture2DCompare( shadowMap, uv + vec2( -tx.x, 0.0 ), z ) + wx.y * texture2DCompare( shadowMap, uv, z ) + wx.z * texture2DCompare( shadowMap, uv + vec2( tx.x, 0.0 ), z ) )
        + wy.z * ( wx.x * texture2DCompare( shadowMap, uv + vec2( -tx.x, tx.y ), z ) + wx.y * texture2DCompare( shadowMap, uv + vec2( 0.0, tx.y ), z ) + wx.z * texture2DCompare( shadowMap, uv + tx, z ) );
    ` + C[s].slice(b); }

// film: contrast, colour, vignette and grain worked out in display space, where the eye judges them
class Film extends Effect { constructor() { super('Film', `uniform float uCon, uSat, uVig, uGrain, uFlash;
  float hsh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c = pow(clamp(i.rgb, 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), uCon); float l = dot(c, vec3(0.2627, 0.678, 0.0593)); c = max(vec3(0.0), mix(vec3(l), c, uSat));
    vec2 q = uv - 0.5; q.x *= mix(1.0, resolution.x / resolution.y, 0.5); c *= 1.0 - uVig * smoothstep(0.25, 0.95, length(q)); float g = hsh(floor(uv * resolution / max(1.0, resolution.y / 1000.0)) + fract(time) * 517.0) + hsh(floor(uv * resolution / max(1.0, resolution.y / 1000.0)) + fract(time * 1.3) * 311.0 + 7.0) - 1.0; c += g * uGrain * (0.35 + l) * (1.0 - l * 0.6); c = mix(c, vec3(1.0), uFlash); o = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), 1.0); }`, { uniforms: new Map([['uCon', 0.3], ['uSat', 1.08], ['uVig', 0.5], ['uGrain', 0.05], ['uFlash', 0]].map(([k, v]) => [k, new THREE.Uniform(v)])) }); } }
export const TIERS = { high: { dpr: 1.3, mp: 1.25, layers: 24, ao: 'Low', shadow: 2048, msaa: 4, dof: true, tree: 1 }, mid: { dpr: 1, mp: 0.95, layers: 16, ao: 'Performance', shadow: 1536, msaa: 4, dof: false, tree: 0.75 }, low: { dpr: 1.4, mp: 0.6, layers: 9, ao: 'Performance', shadow: 1024, msaa: 2, dof: false, tree: 0.45 } };

// a first guess from the name of the graphics chip. How fast it really is gets measured once the room is built
export function guess(phone) { const g = document.createElement('canvas').getContext('webgl2'); if (!g) throw new Error('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); const soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n);
  return { soft, tier: phone || soft || /u?hd graphics|intel\(r\) graphics|mali|adreno|powervr|videocore|geforce (gt |mx|9\d\dm|8\d\dm)/i.test(n) ? 'low' : /iris|vega|radeon(\(tm\))? graphics|intel/i.test(n) ? 'mid' : 'high' }; }

export function makeRenderer(canvas, tier) {
  const Q = TIERS[tier], r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
  // layer 1 is only ever seen by lights: one plain stand-in shape there throws the shadow for a whole object
  const shadows = r.shadowMap.render; r.shadowMap.render = (lights, s, c) => { const k = c.layers.mask; c.layers.mask = k | 2; shadows.call(r.shadowMap, lights, s, c); c.layers.mask = k; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.03, 60), comp = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: Q.msaa }); comp.addPass(new RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, 2, 2); ao.configuration.aoRadius = 0.32; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 2.6; ao.configuration.color = new THREE.Color('#05030a'); ao.configuration.halfRes = true; ao.configuration.depthAwareUpsampling = true; ao.configuration.gammaCorrection = false; ao.setQualityMode(Q.ao); comp.addPass(ao);
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.4, intensity: 0.85, radius: 0.72 }), dof = new DepthOfFieldEffect(camera, { focusDistance: 1, focusRange: 0.6, bokehScale: 3, resolutionScale: 0.6 }), tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX }), film = new Film();
  const dofPass = new EffectPass(camera, dof); dofPass.enabled = false; comp.addPass(dofPass); comp.addPass(new EffectPass(camera, bloom, tone, film)); if (tier === 'low') comp.addPass(new EffectPass(camera, new SMAAEffect()));
  const api = { r, scene, camera, comp, ao, bloom, dof, dofPass, tone, film: film.uniforms, Q, tier, scale: 1, exposure: 2.3, gap: 14, hair: 1, eased: 0, onEase: null,
    // what can be given up, least missed first. Nothing here rebuilds a model or a shader, so it can happen in the middle of the game
    ease() { if (api.eased >= 4) return false; const n = ++api.eased; if (n === 1) ao.enabled = false; else if (n === 2) { comp.multisampling = 0; Q.dof = false; } else if (n === 3) api.hair = 0.45; api.onEase?.(n); return true; },
    size() { const w = innerWidth, h = innerHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr, Math.sqrt((Q.mp * 1e6) / (w * h))) * api.scale); r.setSize(w, h, false); comp.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 58 : 42; camera.updateProjectionMatrix(); },
    focus(d, range = 0.5, bokeh = 3) { if (!Q.dof || d == null) { dofPass.enabled = false; return; } dofPass.enabled = true; const m = dof.cocMaterial; m.focusDistance = Math.max(0, (d - camera.near) / (camera.far - camera.near)); m.focusRange = range / (camera.far - camera.near); dof.bokehScale = bokeh; },
    // how long one picture really takes, waiting for the graphics chip to finish
    time(n = 4) { const gl = r.getContext(), px = new Uint8Array(4), done = () => { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; api.render(0.016); done(); const t = performance.now(); for (let i = 0; i < n; i++) api.render(0.016); done(); return (performance.now() - t) / n; },
    render(dt) { r.info.reset(); r.toneMappingExposure = api.exposure; comp.render(dt); } };
  return api;
}

// build every shader once, before anybody is looking: same lights, same reflections and same colour space as the real picture
export async function warm(R, twins, tick) {
  const { r, scene, camera } = R, cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), pm = new THREE.PMREMGenerator(r); R.envTarget = pm.fromCubemap(cube.texture); scene.environment = R.envTarget.texture; cube.dispose(); pm.dispose();
  const flat = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), extra = new THREE.Group(), g = new THREE.PlaneGeometry(0.001, 0.001); for (const m of twins) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = !m.transparent; o.receiveShadow = true; o.position.y = -5; extra.add(o); }
  // shadows are drawn with one shared material whose program depends on what was drawn just before: have every kind ready, or the first of each stops the game for a moment
  const dot = new THREE.DataTexture(new Uint8Array(4), 1, 1); let bones = null; scene.traverse((o) => { if (o.isSkinnedMesh) bones ||= o; }); for (const side of [THREE.BackSide, THREE.DoubleSide]) for (const map of [null, dot]) for (const kind of ['one', 'many', 'tinted', 'bones']) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map }); let o; if (kind === 'one') o = new THREE.Mesh(g, m); else if (kind === 'bones') { if (!bones) continue; o = new THREE.SkinnedMesh(bones.geometry, m); o.bind(bones.skeleton, bones.bindMatrix); o.visible = false; } else { o = new THREE.InstancedMesh(g, m, 1); if (kind === 'tinted') o.setColorAt(0, new THREE.Color()); } o.position.y = -5; extra.add(o); } scene.add(extra);
  r.setRenderTarget(flat); r.compile(scene, camera); r.setRenderTarget(null); const L = r.info.programs, t = performance.now(); while (performance.now() - t < 60000) { let k = 0; for (const p of L) if (p.isReady()) k++; tick(k / L.length); if (k === L.length) break; await new Promise((f) => setTimeout(f, 40)); }
  flat.dispose(); return () => { scene.remove(extra); g.dispose(); };
}

// photograph the finished room from its middle and use that as its own ambient light and reflections. Twice, so light bounces.
export async function probe(R, hide = [], breathe = () => {}) {
  const { r, scene } = R, rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.05, 40, rt), pm = new THREE.PMREMGenerator(r); cam.position.copy(ROOM.probe); scene.add(cam); for (const h of hide) h.visible = false;
  let out = R.envTarget; R.envTarget = null; for (let i = 0; i < 2; i++) { await breathe(); cam.update(r, scene); const t = pm.fromCubemap(rt.texture); scene.environment = t.texture; out?.dispose(); out = t; } for (const h of hide) h.visible = true; scene.remove(cam); rt.dispose(); pm.dispose(); R.envTarget?.dispose(); R.envTarget = out; return out;
}
