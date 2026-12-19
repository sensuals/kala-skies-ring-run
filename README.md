# Kala Skies — Scoop & Douse

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/sensuals/kala-skies-ring-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/sensuals/kala-skies-ring-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original offline flight game for the desktop browser. Kala is the
island chain's little water-bomber seaplane: skim the bay to fill her
tank, climb to the burning hillside, and drop the water through the
target ring over each fire. Mind fuel and airframe, then put her down
on the home runway.

Three sorties: morning bay fires, a gusty volcano flank at golden
hour, and dusk embers with a crosswind landing. Keyboard and mouse,
no network, no build step: open `game/index.html` in Chrome and fly.

Controls: arrow keys or A/D to bank, arrows to pitch, Shift/W and
Ctrl/S for throttle, mouse drag to steer, Space to drop water,
C camera, P pause, R restart, M mute.

Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.
