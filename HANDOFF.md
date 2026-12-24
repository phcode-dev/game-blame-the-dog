# Handoff

## The idea

One night in one room, played from a cat's height. Everything can be knocked over and has a price. Noise wakes Mum or Dad; they come down with a torch and decide who did it from what they see. The night ends at six with an insurance claim, or in the snow after three strikes.

## Where things are

| File | What it does |
| --- | --- |
| `index.html` | The page, every style, the story told while the game loads, captions, tags, the claim form, credits |
| `src/main.js` | The night itself: score, visits, verdicts, dares, Santa, the frame loop |
| `src/load.js` | Every download, with several tries each, in three groups |
| `src/waves.js` | Which files may arrive after the start |
| `src/homes.js` | Where every object comes to rest. Written by `tools/settle.mjs`, never by hand |
| `src/render.js` | Renderer, quality levels, what is given up when a computer cannot keep up, ambient light |
| `src/ready.js` | Gets the graphics card ready: compiles every material and rehearses it off screen, a little at a time |
| `src/view.js` | The camera, keys, mouse and touch |
| `src/world.js` | Physics, breaking things, who collides with what |
| `src/props.js` | Where every object stands and what it is worth |
| `src/room.js`, `src/tree.js` | The room, the fire, the tree |
| `src/cat.js`, `src/dog.js`, `src/people.js` | How each of them moves and behaves |
| `src/fur.js`, `src/eyes.js`, `src/animals.js` | Coats, eyes, loading the animals |
| `src/phoenix.js` | The amber mark on top of the tree, the bird of sparks in the fire, Dad's laptop |
| `src/mess.js` | Stains, paw prints, dust, baubles, garland, the robot vacuum |
| `src/sound.js` | Recordings placed in the room |
| `src/kit.js` | Materials, joinery, the walls that give way and the see-through window |
| `tools/shrink.mjs` | Full-size models and pictures in, small ones out |
| `tools/stills.mjs` | Photographs the three pictures in the loading story from the game itself |
| `tools/settle.mjs` | Drops everything in the room into place and writes down where it stops |
| `tools/build.mjs` | Packs the game into `dist/` |

## Rules worth keeping

- **The camera belongs to the player.** While somebody is in the room it never turns, cuts or closes in by itself. Nothing pushes the lens either.
- **The room is a doll's house.** When the lens goes through a wall or the chimney breast, that wall is left out of the picture (`openHouse` in `kit.js`, `walls` in `view.js`) and whatever hangs on it goes too. Furniture and the tree turn see-through when they hide the cat (`seeThrough`).
- **Leaving pauses, coming back carries on.** Changing tab or window rests the game and its sound; only a pause made by hand stays. A lost graphics context asks for a click to start again.
- **Nothing is prepared in the middle of the game.** `src/ready.js` prepares what the title needs first, then the rest while the title is up. A material that appears later has to be handed to it too, or its first appearance freezes the picture on a computer that has never run the game.
- **Few kinds of material.** Preparing them is most of a first visit, so plain materials go through `alike()` in `kit.js` and differ by numbers and pictures, not by program. Every lamp exists from the start: adding one later changes the program of everything it could light.
- **The story hides the wait and never adds to it.** It lives in `index.html`, needs only its three small pictures and moves with `transform` and `opacity`, so it stays smooth while the game loads. Once the game is ready the button appears and a click starts it. It plays once per browser, waits if the tab is hidden, and the introduction in the game skips whatever it already told.
- **Start with what the first scenes need.** Downloads come in three groups: the room, the animals and the furniture the introduction shows; then the rest of the furniture; then the other sounds. The physics engine goes first of all, because nothing can be built without it. A group starts when the one before it is in. Move a model into `LATER` in `src/waves.js` only if the introduction can do without it.
- **Nothing appears while somebody is looking.** Late furniture is prepared out of sight and shown at the next cut (`props.show`). If somebody skips the introduction before it is in, the game waits with a line about Dad's slippers and the percentage. If it never comes, the screen says so and a click tries again.
- **Every click counts, even too early.** A click or key during the story moves it on. On the waiting title the cat winks, the line says it was heard and the game starts by itself once it can.
- **A dead engine asks for a fresh start.** Thirty failed frames in a row show the same screen as a lost graphics context.
- **Loading must look alive.** The paw prints blink through a CSS animation, which keeps going while the page is busy, and heavy steps are split with `breathe()`.
- **Few words, no names.** Mum, Dad, the dog and you. Hints are two to four words, name the key and disappear once learned. One dare at a time.
- **Off screen is not invisible.** A tag at the edge says who is in the room and on which side.
- **Nothing moves until it is touched.** Every object is placed asleep where `src/homes.js` says it rests. After moving, adding or resizing anything in `src/props.js`, run `node tools/settle.mjs` (with the project served on port 8771, or give the address).
- **Smooth beats pretty.** The game guesses the graphics chip, times real frames while loading, then settles. If it falls behind it gives things up in this order: sharpness, contact shadows, edge smoothing, fur layers, some of the tree's needles and shadow updates, then a steady 30 frames a second.
- **About half the graphics chip at most**, so laptops stay cool. Never more than 60 frames a second.

## Handy addresses

`?skip` goes straight to the game. `?q=high`, `?q=mid` or `?q=low` picks a quality level, `?ease=4` forces the lightest picture, `?fixed` stops it adapting. `window.__g` holds the running game for testing. The loading story plays once per browser: clear `dog:told` from local storage to see it again. `?bake` recalculates the ambient light, needed after the room or its lamps change (`assets/tex/room_light.webp`).

## Analytics

Google Analytics, at the bottom of `index.html`. It only counts on blame-the-dog.phcode.io. To try it locally, run `localStorage.setItem('enable_ga', 'true')` and reload.

Events: `site_open`, `shared_open` (came from a shared link), `game_start`, `game_end`, `play_again`, `share_click`, `phoenix_click`.

## In-app banner

`banner/` is the Christmas banner for the Phoenix Code app, published at https://blame-the-dog.phcode.io/banner/. It is made for a frame 110 px tall at any width. `banner/banner-entry.json` is the entry for the app's `banner.json`; remove it from there after 6 January. The entry opens the game with a button, because the app catches clicks on links before the banner hears them, so a link neither closes the banner nor counts the click.

The banner speaks the languages in `WORDS` in `banner/index.html`. Add `?lang=de` (and so on) to the address to choose one; with none it follows the browser, then English. The game's name is not translated. Its two fonts hold only the letters those words use: after changing `WORDS`, run `node tools/banner-fonts.mjs <Lilita One .ttf> <Plus Jakarta Sans .ttf>` (needs `subset-font` and `fontkit`), which cuts the fonts again and pastes them in. Languages the fonts cannot write are set in the system's font. The translations were written by Claude and have not been read by native speakers.

## Assets

`assets/` has the small versions the game uses. The full-size originals live in `source/`, which is not in the repository. Surfaces are AVIF; mirrors keep finer normals and the furniture nearest the camera is simplified less (`STAGE`). To rebuild: `node tools/shrink.mjs source assets` (needs `@gltf-transform/core`, `extensions` and `functions`, `meshoptimizer` and `sharp`).

Cat and dog are CC BY 4.0 and must stay credited. Everything else is CC0. The credits are in the game. The banner's lettering is Lilita One (Juan Montoreano) and Plus Jakarta Sans (Tokotype), both SIL Open Font License 1.1.

## Invented

The household, the insurer, Dad's website, every price and every line of dialogue. The laptop's screen is drawn for the game; it is not a picture of the real editor. The Phoenix mark in the corner is the official one.

## Not done yet

- Not tried on a real phone or on a weak Windows laptop, only simulated.
- Only the start screen has had an automatic accessibility check. The game itself cannot be played without seeing it.
- The night always starts with the same water glass.
