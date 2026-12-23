// node tools/stills.mjs <address of the running game>   Takes the pictures for the story that plays while the game loads, inside the game itself,
// and writes assets/story/*.avif. Needs playwright and sharp (set MODULES to a folder that has them in node_modules).
import { createRequire } from 'module'; import { fileURLToPath } from 'url'; import { mkdirSync, writeFileSync } from 'fs'; import { join } from 'path';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), need = createRequire(join(process.env.MODULES || ROOT, 'x.js')), { chromium } = need('playwright'), sharp = need('sharp'), OUT = join(ROOT, 'assets/story'), at = process.argv[2] || 'http://127.0.0.1:8771'; mkdirSync(OUT, { recursive: true });
const SHOTS = {
  // the whole mantelpiece, wide enough to walk along it
  mantel: [2200, 800, 54, (g, V) => ({ pos: V(-0.2, 0.92, -0.59), look: V(-0.2, 0.92, -1.94), fov: 34, sharp: true })],
  you: [1600, 1000, 50, (g, V) => { const o = g.props.glass.obj.position; return { pos: V(o.x + 0.3, o.y + 0.06, o.z + 0.42), look: V(o.x - 0.08, o.y + 0.1, o.z - 0.05), fov: 36 }; }],
  dog: [1600, 1000, 50, (g, V) => { const d = g.dog.pos, y = g.dog.yaw + 1.2; return { pos: V(d.x + Math.sin(y), 0.3, d.z + Math.cos(y)), look: V(d.x - 0.08, 0.27, d.z), fov: 42 }; }],
};
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
for (const [name, [width, height, quality, where]] of Object.entries(SHOTS)) {
  const p = await b.newPage({ viewport: { width, height } }); await p.goto(at + '/index.html?fixed&q=high'); await p.waitForFunction('window.ready', null, { timeout: 40000 }); await p.waitForTimeout(3000);
  await p.evaluate((where) => { const g = __g, R = g.R, V = (x, y, z) => new g.THREE.Vector3(x, y, z); g.paused = true; document.querySelectorAll('body > *:not(canvas)').forEach((x) => (x.style.visibility = 'hidden')); R.Q.dpr = 1; R.Q.mp = 9; R.size(); R.film.get('uGrain').value = 0; R.film.get('uVig').value = 0.2; const s = (0, eval)(where)(g, V); if (s.sharp) R.Q.dof = false; g.view.shot({ range: 0.6, ...s, hold: true, cut: true }); g.cat.look = R.camera.position; g.run(1.6, {}, 1 / 40); for (let i = 0; i < 5; i++) g.draw(0.016); }, String(where));
  const png = await p.screenshot(), out = await sharp(png).avif({ quality, effort: 9, chromaSubsampling: '4:2:0' }).toBuffer(); writeFileSync(join(OUT, name + '.avif'), out); if (process.env.PNG) writeFileSync(join(process.env.PNG, name + '.png'), png); console.log(name, (out.length / 1024).toFixed(0) + ' KB'); await p.close();
}
await b.close();
