// node tools/banner-fonts.mjs LilitaOne-Regular.ttf PlusJakartaSans[wght].ttf   Run after changing WORDS in banner/index.html.
// Cuts the banner's two fonts down to the letters its words use and pastes them into the page, with the list of letters each
// one holds. A language with a letter the font lacks is left out of it, and the page sets those words in the system's font.
// Needs subset-font and fontkit (set MODULES to a folder that has them in node_modules). Both fonts are on github.com/google/fonts.
import { createRequire } from 'module'; import { fileURLToPath } from 'url'; import { readFileSync, writeFileSync } from 'fs'; import { join } from 'path';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), need = createRequire(join(process.env.MODULES || ROOT, 'x.js')), subset = need('subset-font'), fontkit = need('fontkit');
const [talkFile, tagFile] = process.argv.slice(2); if (!tagFile) throw new Error('give the two font files: Lilita One, then Plus Jakarta Sans');
const FILE = join(ROOT, 'banner/index.html'); let page = readFileSync(FILE, 'utf8');
const table = page.match(/const WORDS = (\{.*?\n\});/s); if (!table) throw new Error('banner: no WORDS'); const WORDS = Function(`return ${table[1]}`)();

// name in the page, file, the weight to keep, and the words of one language that have to be set in one font together
const FONTS = [['Talk', talkFile, null, (w) => w[0] + w[1] + w[2] + '.'], ['Tag', tagFile, 800, (w) => w[3]]], has = {};
for (const [name, file, weight, words] of FONTS) {
    const bytes = readFileSync(file), known = new Set(fontkit.create(bytes).characterSet), letters = new Set(name === 'Tag' ? 'Blame the Dog' : ''), left = [];
    for (const [lang, w] of Object.entries(WORDS)) { const text = [...words(w)]; if (text.every((ch) => known.has(ch.codePointAt(0)))) text.forEach((ch) => letters.add(ch)); else left.push(lang); }
    has[name] = [...letters].sort().join('');
    const small = await subset(bytes, has[name], { targetFormat: 'woff2', ...(weight ? { variationAxes: { wght: weight } } : {}) });
    const at = new RegExp(`(font-family: "${name}";[^}]*?base64,)[A-Za-z0-9+/=]+`); if (!at.test(page)) throw new Error(`banner: no font called ${name}`);
    page = page.replace(at, (m, before) => before + small.toString('base64'));
    console.log(`${name}: ${has[name].length} letters, ${small.length} bytes; the system's font for ${left.join(' ') || 'none'}`);
}
if (!/const HAS = .*?; \/\*HAS\*\//.test(page)) throw new Error('banner: no HAS'); page = page.replace(/const HAS = .*?; \/\*HAS\*\//, () => `const HAS = ${JSON.stringify(has)}; /*HAS*/`);
writeFileSync(FILE, page);
