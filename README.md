[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/imusic-487/best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/imusic-487/best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# VOID HARVEST — a neon arcade game

Pilot a lone harvest ship through a neon asteroid belt. Dodge and blast the
magenta void rocks, collect the gold energy cores, and chain pickups fast to
raise your combo up to ×8. Graze a rock for a bonus, grab S / R / M power-ups
(shield, rapid fire, core magnet), and survive wave after wave. You have
3 ships. One rule to learn, a hundred rounds to master.

## Play

Open `game/index.html` in a desktop browser, or serve the `game/` folder with
any static server (`node serve.ts`, then http://localhost:8080). No network
needed — all art is drawn on canvas and all sound is synthesized with WebAudio.

- **WASD / arrow keys** — fly · **SPACE** — fire · **Mouse** — steer, click to fire
- **P** — pause · **M** — sound on/off · **ENTER** — start · **R** — instant restart

Score is at the top, ships in the top-right corner, wave number top-left.
Game over shows your final score, best score and the wave you reached.

## Files

- `game/` — the game itself: `index.html`, `style.css`, `main.js` (boot/input),
  `game.js` (states, waves, collisions, scoring), `entities.js` (ship, rocks,
  cores, particles), `audio.js` (synthesized sound)
- `main.ts` — the make.fun entry program (Node 22, stdlib only)
- `screenshots/` — real renders of the game
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Built for the make.fun bounty
[Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).
