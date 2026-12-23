# Handoff

## The idea

One night in one room, played from a cat's height. Everything can be knocked over and has a price. Noise wakes somebody; they come down with a torch and decide who did it from what they see. The night ends at six with an insurance claim, or in the snow after three strikes.

## Where things are

| File | What it does |
| --- | --- |
| `index.html` | The page, every style, captions, tags, the claim form, credits |
| `src/main.js` | The night itself: score, visits, verdicts, dares, Santa, the frame loop |
| `src/load.js` | Every download, with several tries each. Sounds wait at the back of the queue |
| `src/render.js` | Renderer, quality levels, what is given up when a computer cannot keep up, ambient light |
| `src/view.js` | The camera, keys, mouse and touch |
| `src/world.js` | Physics, breaking things, who collides with what |
| `src/props.js` | Where every object stands and what it is worth |
| `src/room.js`, `src/tree.js` | The room, the fire, the tree |
| `src/cat.js`, `src/dog.js`, `src/people.js` | How each of them moves and behaves |
| `src/fur.js`, `src/eyes.js`, `src/animals.js` | Coats, eyes, loading the animals |
| `src/mess.js` | Stains, paw prints, dust, baubles, garland, the robot vacuum |
| `src/sound.js` | Recordings placed in the room |
| `src/kit.js` | Materials, joinery, and the see-through window |
| `tools/shrink.mjs` | Full-size models and pictures in, small ones out |
| `tools/build.mjs` | Packs the game into `dist/` |

## Rules worth keeping

- **The camera belongs to the player.** While somebody is in the room it never turns, cuts or closes in by itself. Anything between the lens and the cat turns see-through (`seeThrough` in `kit.js`); only walls, the floor and the fireplace stop the lens. Sofas, chairs and cushions hold it on the near side while that leaves at least 95 cm.
- **Off screen is not invisible.** A tag at the edge says who is in the room and on which side.
- **Nothing moves until it is touched.** Every object is set down, settled and put to sleep before the game starts.
- **Smooth beats pretty.** The game guesses the graphics chip, times real frames while loading, then settles. If it falls behind it gives things up in this order: sharpness, contact shadows, edge smoothing, fur layers, some of the tree's needles and shadow updates, then a steady 30 frames a second.
- **About half the graphics chip at most**, so laptops stay cool. Never more than 60 frames a second.

## Handy addresses

`?skip` goes straight to the game. `?q=high`, `?q=mid` or `?q=low` picks a quality level, `?ease=4` forces the lightest picture, `?fixed` stops it adapting. `window.__g` holds the running game for testing.

## Assets

`assets/` has the small versions the game uses. The full-size originals live in `source/`, which is not in the repository. To rebuild: `node tools/shrink.mjs source assets` (needs `@gltf-transform/core`, `extensions` and `functions`, `meshoptimizer` and `sharp`).

Cat and dog are CC BY 4.0 and must stay credited. Everything else is CC0. The credits are in the game.

## Invented

The household, the insurer, every price and every line of dialogue.

## Not done yet

- Not tried on a real phone or on a weak Windows laptop, only simulated.
- No accessibility audit of the whole game.
- The night always starts with the same water glass.
