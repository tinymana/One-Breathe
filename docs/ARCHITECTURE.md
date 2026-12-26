# Architecture

The simulation knows nothing about rendering, the interface or the browser. That is why bots can play it in tests, rivals can be watched, and replays are cheap.

| Folder | Responsibility |
| --- | --- |
| `src/sim` | Physics, physiology, equalization, strokes, breathing, surface protocol, disciplines, bots, free swimming. Fixed 60 Hz step, seeded. |
| `src/career` | Athletes, seasons, events, results, records, news, training, sponsors, achievements |
| `src/data` | Venues, species, equipment, nations, coaches, sponsors |
| `src/render` | Water optics, ocean, terrain, props, diver rig, marine life, cameras, post effects, menu backdrop |
| `src/audio` | Synthesised, spatial sound and music |
| `src/input` | Keyboard, mouse, gamepad and touch merged into one input state |
| `src/replay` | Frame capture, playback, replay and graph storage |
| `src/save` | IndexedDB, slots, checksums, backups, migrations, settings |
| `src/online` | Leaderboard adapter interface and the local implementation |
| `src/ui` | HUD, touch controls, menus, charts |
| `src/app` | Game loop and modes: dive, free swim, replay |
| `tools` | Python scripts that generate the meshes and textures in `public` |

## How a dive flows

`Input` produces a `SimInput`. `DiveSim.step` advances the dive and emits events. `capture` turns the state into a `Frame`. `DiveView` poses the diver, rope, safety team and camera from that frame. A replay feeds stored frames to the same `DiveView`, so nothing is drawn twice in two ways.

## Water

`src/render/glsl.ts` holds one set of optics used by every material, the sky, particles and light shafts: per-channel absorption, single scattering in closed form, a refracted sun and photon-mapped caustics. A venue is a handful of measured-looking constants in `src/data/locations.ts`, not a tint.

## Terrain

Each venue is a hand-written solid field in `src/render/terrain.ts`, meshed at load with surface nets. Overhangs, arches, the blue hole and the cenote are real geometry, and the same grid is used for collision.

## Balance

`tests/sim.test.ts` prints the depth a competent bot reaches at several attribute levels. Opponents use a curve fitted to those numbers (`capacity` in `src/career/athletes.ts`), so a rival's announcement means what it would mean for you.

## Test hook

`window.__game` and `window.__Bot` are exposed for the browser tests.
