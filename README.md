# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/adhiejoey/makefun-mountain-calls-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/adhiejoey/makefun-mountain-calls-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike in the browser. One adventurer (`@`), a seeded
mountain pass of **nine connected regions**, one quest per seed — recover the
relic, break the curse, or drive out the beast — one true clue carved on a
stone tablet, and gear found in the pass that opens the way: rope for
crevasses, crampons for black ice, a pickaxe for rubble, a lantern and an
amulet against what hunts you.

**The mountain is alive.** Bring the quest home and the pass changes behind
you: rockfall seals the old way, a new crack opens elsewhere, and your own
footprints stay on the trail. Death ends the run, and the run reports its
outcome.

## Play

Open `game/index.html` in desktop Chrome (no network needed), press Enter,
then move with arrows / HJKL / WAD — one keypress, one turn.

- `F` fight · `S` sneak · `R` retreat when a beast blocks your path
- `.` rest (stamina +8) · `E` eat a herb (HP +5)
- Read the tablet (`?`) for the true clue. Carry the quest home to Base Camp.

## Layout

- `game/src/rng.js` — seeded RNG (mulberry32)
- `game/src/world.js` — pass generation (9 regions) + all turn rules
- `game/src/render.js` — ASCII map, panels, story line, log, end screen
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — screenshot scenes played through the real rules
- `game/src/main.js` — boot + title / play / end flow

All ASCII art is drawn in code. No external assets, no network requests,
no fork or port of any existing roguelike.
