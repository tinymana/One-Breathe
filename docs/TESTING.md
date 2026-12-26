# Test results

Last full run: 26 December 2026, on the production build.

## Unit tests: 42 passed

- dive outcomes: Constant Weight Bifins: a well-judged dive earns a white card
- dive outcomes: Constant Weight Monofin: a well-judged dive earns a white card
- dive outcomes: Free Immersion: a well-judged dive earns a white card
- dive outcomes: Constant Weight No Fins: a well-judged dive earns a white card
- dive outcomes: Dynamic Apnea: a well-judged dive earns a white card
- dive outcomes: Static Apnea: a well-judged dive earns a white card
- dive outcomes: No Limits: a well-judged dive earns a white card
- dive outcomes: early return: yellow card, reduced points, not valid for records
- dive outcomes: missed tag: the result does not count
- dive outcomes: a missed tag can still be fetched before leaving the plate
- dive outcomes: ignoring equalization blocks the ears and forces a return
- dive outcomes: spamming equalize fails the dive
- dive outcomes: announcing far beyond ability ends in a safety intervention and a red card
- dive outcomes: skipping the surface protocol disqualifies
- dive outcomes: the diver always reaches an end state
- very shallow plates can still be reached against buoyancy
- skill matters: button mashing burns more reserve than rhythm
- skill matters: two players at the same depth finish differently
- skill matters: attributes and gear both help
- skill matters: worn gear loses its advantage
- skill matters: the last part of a hard dive brings contractions and falling reserve
- skill matters: freefall happens without strokes and speed is never constant
- skill matters: the same seed and inputs always give the same dive
- skill matters: automatic swimming and equalization can complete a modest dive
- balance: reachable depth grows steadily with attributes
- world: starts with at least 100 distinct opponents who have full profiles
- world: world records belong to real athletes in the field
- world: runs eight seasons: opponents age, retire, are replaced and break records
- progression: attributes improve with diminishing returns and never pass 100
- progression: drills cost money, add fatigue and favour the coach focus
- progression: reputation raises the career level
- progression: opponents' ability curve stays close to the playable simulation
- competition: enter, travel to the day, dive, get ranked, paid and logged
- competition: a modest white card beats an ambitious red one
- competition: results are identical however often they are read
- competition: only white cards under judges set official records
- competition: the career continues after a world record, and it can be taken away
- competition: sponsors pay out when the goal is met
- saves: round-trips a career exactly
- saves: rejects damaged, foreign and newer files
- saves: migrates older schemas
- replays: records and plays back position, pose and events

## Browser playthroughs: 17 passed, 0 failed

Run in Chrome at phone size with touch, and at desktop size with keyboard and a simulated controller.

- first launch shows the safety notice
- every main menu entry opens a working screen and returns 9 screens
- create an athlete
- every career screen renders
- buy, wear and service equipment
- touch controls drive a live dive
- pause freezes the dive and resumes
- seven disciplines finish and show results CWTB CWT FIM CNF DYN STA NLT
- career event: enter, dive, placement, records, log and autosave placed 6
- replay plays, seeks, rewinds, switches camera and exits
- export, reload and import keep the career intact
- a corrupted save falls back to the backup
- exploration, camera and journal
- keyboard: menu navigation, play, camera, computer, pause, remap
- gamepad: buttons, sticks and menu navigation
- HUD modes and accessibility switches apply
- no console errors in the whole run

## Not covered

Real phones, physical controllers, Safari, and human play. See [known limitations](LIMITATIONS.md).
