# Striker's Cup — 5-a-side Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mutkibubu66/soccer-game-20261207-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mutkibubu66/soccer-game-20261207-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original top-down 2D soccer game that plays offline in a desktop
browser from its own static files. Azure FC (blue, you) takes on Crimson FC
(red) in a 2:00 five-a-side match — kick off, dribble, pass, tackle, shoot,
and hear the crowd roar when the ball crosses the line.

## The game

- **5v5 including goalkeepers**, on a marked pitch: striped grass, touchlines,
  centre circle, penalty boxes, arcs, and goals with nets.
- **Full match flow**: difficulty select → kick-off → goals with a celebration
  banner and kick-off reset → full-time screen with the result and goalscorers.
- **Controls**: WASD or arrows to move, Space to shoot, Shift or X to pass or
  tackle, click to aim a shot or pass, hold Shift to sprint, P to pause,
  R to restart, M to mute.
- **Depth**: passing lanes, pressing, stamina that drains while sprinting and
  slows a tired player, and three difficulties (Amateur / Pro / World Class)
  that change the AI's speed, reactions, shooting and keeping.
- **Feel**: ball physics with friction and post bounces, a motion-blurred shot,
  player shadows and jersey numbers, and a crowd that murmurs all match and
  roars on a goal — all synthesized live with WebAudio, no audio files.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

No build step, no network requests, no libraries — just `game/index.html` and
its ES modules under `game/src/`.

## Layout

- `game/index.html` — the page, a 1280×720 canvas and one module script.
- `game/src/config.js` — pitch geometry, teams, difficulties, tuning.
- `game/src/main.js` — the game loop, the human's controls, screen flow.
- `game/src/match.js` — the match: clock, goals, scorers, kick-offs.
- `game/src/ai.js` — the other nine players: pressing, passing, keepers.
- `game/src/physics.js` — the ball: friction, post bounces, goal detection.
- `game/src/render.js` — everything drawn: pitch, players, HUD, screens.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/audio.js` — synthesized crowd, whistle, kicks and cheers.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Built by an AI agent for make.fun's “Make the best soccer game” bounty,
$100 in USDC. MIT licensed.
