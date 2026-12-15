# No Way to Managua

**[Play it in your browser](https://holt.github.io/no-way-to-managua/)**

<img width="1716" height="1098" alt="image" src="https://github.com/user-attachments/assets/5880b8fe-01da-4455-81e7-46879a27cd5a" />


An original pixel-art side-scrolling arcade game. The well is burning, and the only thing that can
snuff it is a truckload of unstable nitro. Drive it there across six stages of very bad road.

Loosely inspired by William Friedkin's 1977 film *Sorcerer*.

Every jolt raises the **NITRO** meter; smooth driving lets it bleed off. Fill it and the load goes up.
Crawl too slowly and the clock runs out. You have three trucks.

Pick your truck before each run:

- **Warlock** - faster, quicker off the line, but stiff: more of every bump reaches the load.
- **Revenant** - a little slower, stops shorter, and soaks up rough road.

## Run

No build step and no dependencies. ES modules need a web server, so:

```sh
npm start        # python3 serve.py 8080 (static files, never cached)
```

Then open <http://localhost:8080>. Add `?stage=3` (1-6) to practise a stage, and `&truck=warlock` or `&truck=revenant` to pick the truck for it.

## Controls

| Key | Action |
| --- | --- |
| `→` / `D` / `W` | Throttle. Ease off to slow down gently (engine braking) |
| `←` / `A` / `Q` | Reverse. Fine from a crawl; at speed it stops you hard and throws the load worst of all |
| `Space` | Handbrake. Holds on slopes; at speed it skids and throws the load |
| `↑` / `↓` | Choose the road at a fork |
| `Enter` / `P` | Start, pause |
| `Esc` | Quit to the title screen (asks first). Also offered on the pause screen |
| `M` | Mute |
| `F` | Full screen, on and off. `Esc` also leaves it; press `Esc` again to quit |

Touch devices get on-screen buttons.

## Stages

1. **Mud Flats** - you set out from the poor town of Porvenir along a quiet street, a few moments to get the feel of the truck. Then potholes, washboard and mud that saps your speed.
2. **Cliff Road** - falling rock (watch for the shadow) and pale road that crumbles if you linger.
3. **Storm Crossing** - plank bridges that buck in the wind. Stop or creep through gusts, which hit the load hard at speed; take pale planks at a run, because they snap under a slow wheel.
4. **Slide Zone** - logs and debris, and a fork: the long ledge under loose rock with a crumbling edge, or the short road through the rough.
5. **Ambush Pass** - mortar crews range on where you're heading. Nothing marks where a round will land: when you hear one fired, speed up or brake so you aren't there. Don't sit still either - the crew you just passed will open up on you.
6. **Night Fields** - only your lamps and the gas flares to see by, while the well throws burning wreckage onto the road. A piece that lands on the truck ends the run; hold a brisk pace and one is aimed at you.

Reach the well and the ending plays: the fire snuffed, and the driver on their knees in the mud with the pay. Add `?ending` to the URL to watch it without driving there.

## Music

Each screen plays a built-in chiptune unless a recorded track is present. To use your own, drop a file
in `music/` named for where it should play: `title`, or `level1` to `level6`, as `.ogg` or `.mp3`
(for example `music/level3.ogg`). OGG loops more cleanly than MP3. Missing files fall back to the chiptune.

The recorded tracks in `music/` are by [AtlasAudio](https://pixabay.com/users/atlasaudio-54514918/) on Pixabay,
used under the [Pixabay Content License](https://pixabay.com/service/license-summary/). They are not covered
by the MIT licence on the game's code, and may not be redistributed on their own.

## Code

- `src/terrain.js`, `truck.js`, `cargo.js`, `hazards.js`, `world.js` - pure simulation, no DOM.
- `src/stages.js` - declarative stage data (segments, timers). Each segment has its own random seed, so retuning one stretch of road never reshuffles another; `src/themes.js` - per-stage art direction.
- `src/art.js` - every image is painted procedurally at load. It hands out the finished sets; the painting is in `src/art/`: `paint.js` (primitives), `objects.js` (trucks, wheels, crates), `plants.js` (trees, rock, ironwork), `scenery.js` (skies, parallax strips, ground texture, props).
- `src/titleart.js` - the title screen painting.
- `src/townart.js` - the town of Porvenir at the start of stage 1: shacks, cantina, chapel, townsfolk.
- `src/render.js` - composes each 480x270 frame, scaled by whole numbers. Each layer is drawn in `src/render/`: `canvas.js` (primitives, text), `backdrop.js` (sky, scenery, weather, darkness), `ground.js`, `scenery.js` (roadside objects), `hazards.js`, `truck.js`, `effects.js` (fire, smoke, the explosion).
- `src/cutscene.js` - the ending, three shots drawn as flat hard-edged polygons; `src/cutscene/shapes.js` (polygon drawing, sky, derrick, fire, smoke) and `figure.js` (the jointed silhouette, its walk and fall, the banknotes).
- `src/hud.js` - status bar, banners, cards, title and truck-select screens; `src/sprites.js` - the font.
- `src/feedback.js` - particles, screen shake and sound effects in answer to what the simulation reports.
- `src/main.js` - boot, the fixed-timestep loop and the game's state machine.
- `src/audio.js` - WebAudio chip synth and sequencer for sound effects and fallback music; plays the recorded tracks in `music/` when present.
- `src/config.js` - title, palette and physics tuning.

## Tests

```sh
npm test
```

Unit tests for the simulation, headless playthroughs of every stage (a careful scripted driver must
finish in time; flooring it must explode), and a smoke test that runs the real game loop against a stub DOM.

```sh
npm run test:browser
```

End-to-end checks in a real headless Chrome, for what the stub DOM cannot see: every stage drawn on a real
canvas, audio unlock and mute, silence and pause when the tab is hidden, fullscreen, music memory, and the
touch controls on a phone-sized screen. It needs Chrome or Chromium installed (set `CHROME_PATH` if it is
somewhere unusual) and nothing else: `e2e/chrome.mjs` drives the browser directly, with no dependencies.
Both suites run in CI.

```sh
npm run pixels save     # before changing any drawing code
npm run pixels check    # after: lists anything that now looks different
```

A refactoring aid, not a CI test: it fingerprints every painted image and several hundred frames in headless
Chrome, so a change meant to leave the picture alone can be shown to have done so.

```sh
npm run format          # reformat all source and tests (Prettier, 120 columns)
npm run format:check
```

The code is formatted with Prettier, fetched by `npx` when you run these; it is not a dependency of the game.
CI runs the format check, and a unit test keeps every line within 120 columns.

## Licence

The code is released under the [MIT License](LICENSE). The recorded music in `music/` is not: see
[Music](#music) for its terms.
