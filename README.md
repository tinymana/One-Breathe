# ONE BREATH

**One dive. One chance. One world record.**

A competitive freediving career game for phones, tablets and desktop browsers, by Tiny Mana Studios. Three.js, TypeScript, Vite, WebGL2 and hand-written GLSL. Every sound is synthesised in the browser.

> The body in this game runs on made-up numbers tuned for play. Nothing here is training advice. Never use it to practise breath-holding or freediving.

## Play it locally

Needs Node 20 or newer.

```bash
npm install
npm run dev        # opens http://localhost:5173/game.html, also on your network, so a phone can join
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and writes the production build to `docs/play/` |
| `npm run preview` | Serves the production build |
| `npm test` | Simulation, career, save and replay tests |
| `npm run test:browser` | Plays the built game in Chrome (run `build` first; set `CHROME_PATH` if needed) |

## GitHub Pages

Live at **https://tinymana.github.io/One-Breathe/**

Pages serves the `main` branch directly, so the built game is committed in `docs/play`. To update the live game:

```bash
npm run build      # rewrites docs/play
git add -A && git commit -m "Update game" && git push
```

It works with Pages set to either the repository root or the `/docs` folder. Asset paths are relative, so a custom domain needs no changes.

## What is in the game

- Seven disciplines with their own controls: bifins, monofin, free immersion, no fins, dynamic, static and a fictional No Limits sled
- Seven-phase dives: preparation, breathing rhythm, entry, descent, plate, ascent and surface protocol, judged with white, yellow and red cards
- Twelve venues with separate terrain, water, wildlife and landmarks, plus a training pool
- A multi-season career: 124 rivals who train, age, retire and take your records; calendar, coaches, gear, sponsors, news
- Records at personal, location, national, continental, championship and world level for every discipline
- Free exploration, 15 species to photograph, 36 relics to find
- Full replays with free camera, ghosts, slow motion and video capture where the browser allows it
- Keyboard and mouse, Xbox and PlayStation pads, and touch, all remappable

## Documents

- [Controls](docs/CONTROLS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Asset manifest](docs/ASSETS.md)
- [Progress checklist](docs/PROGRESS.md)
- [Test results](docs/TESTING.md)
- [Known limitations](docs/LIMITATIONS.md)
- [Adding an online leaderboard](docs/ONLINE.md)
