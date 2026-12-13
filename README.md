# wick-and-tide-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/canikmega/wick-and-tide-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/canikmega/wick-and-tide-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Wick & Tide — The Marrowgate Maze: a complete, original maze game for make.fun's `best-maze-game-20261212-1200` bounty. Pip the tide-lamplighter walks 120 seeded mazes across 12 districts of Marrowgate to reach the gold EXIT in each one. All art is drawn in code and all sounds are synthesized; no external assets, no network.

## Play it

Open `game/index.html` in a desktop browser, or serve `game/` with any static server (`node serve.ts`, then http://localhost:8080). Controls: WASD or arrow keys move, click a neighbouring cell to step there, L lantern, C compass, T thread, B tide bell, G swift boots, M mute, R restart, Esc pause, H help.

## The game

Every maze is generated from a fixed seed and checked solvable by breadth-first search, with a computed par. The chart (minimap) fills as you walk; unvisited corridors stay dark. Each run is timed and counted: steps against par, lantern oil, tide crystals and score.

**TIDEWALLS** — the signature mechanic: teal dashed walls open at high tide and close at low tide, so the route to the exit must be re-charted while you walk. The tide shifts every 16–30 steps (by district), or at once when you ring the Tide Bell. A wrong turn costs lantern oil, and a dead end tolls 6 more. Locked gates (district 4 onward) need the skeleton key hidden in the maze.

120 mazes · 12 districts (9×9 up to 21×21) · 6 route tools · 360 tide crystals · 120 medals — one per maze, gold/silver/bronze by steps vs par · 3 endings by crystals gathered · 5 wall kinds (stone, tide, gate, outer, thread-marked).

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes `dossier.json` there. Running it twice writes the same bytes.

---

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>

## License

MIT. See `LICENSE`.
