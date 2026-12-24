# Blame the Dog

Three in the morning, Christmas Eve. You are the cat. Push things off shelves, look innocent, let the dog take the blame.

A small 3D game for the browser: vanilla JavaScript modules, three.js, Rapier for the physics. No framework, and no build step while you work on it.

## Run it

Serve this folder with anything and open `index.html`:

    python3 -m http.server 8771

## Put it on the web

Every push to the `prod` branch is built and published to https://blame-the-dog.phcode.io by GitHub Pages (`.github/workflows/pages.yml`).

To put it on Cloudflare instead:

    npm install --no-save esbuild wrangler
    node tools/build.mjs
    npx wrangler deploy --config wrangler.jsonc --dry-run
    npx wrangler deploy --config wrangler.jsonc

`tools/build.mjs` packs everything into `dist/`. Always pass `--config` and read the dry run first: it must say it reads files from this project's `dist`.

## Controls

Arrow keys or WASD to walk, Space to jump, E to paw things and pick them up, M to meow, C to sit, drag to look. On a phone: left thumb walks, right thumb looks, buttons do the rest.

More about how it is put together in [HANDOFF.md](HANDOFF.md).
