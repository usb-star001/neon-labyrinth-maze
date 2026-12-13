# Neon Labyrinth — 24 levels, 4 worlds, 6 hunters, 5 traps, 8 power-ups, 12 achievements

[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/usb-star001/neon-labyrinth-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/usb-star001/neon-labyrinth-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

**▶ [Play Neon Labyrinth in your browser](https://usb-star001.github.io/neon-labyrinth-maze/)**

[![Neon Labyrinth gameplay](screenshots/2-play.jpg)](https://usb-star001.github.io/neon-labyrinth-maze/)

Outrun the hunters. Steal every key. Unseal the exit.

Neon Labyrinth is a complete maze game: **24 levels** across **4 worlds** (Verdant Ruins, Ember Foundry, Frost Vault, Void Nexus), mazes growing from 15×11 to 31×23 tiles. Every run is timed, scored and star-rated, and the minimap fills in as you explore.

## What's inside

- **6 hunter types**, each with its own AI: the Wanderer drifts, the Chaser takes the shortest path to you, the Ambusher cuts to where you're heading, the Patroller walks a beat and lunges, the Dasher bursts down corridors, and the Guardian haunts the exit and the keys.
- **5 trap types**: spike beds on a rhythm, dart turrets that fire down their corridor, ember mines, ice slicks you slide on, and paired void rifts that throw you across the maze.
- **8 power-ups**: Speed Boots, Aegis Shield, Ghost Veil, Star Compass, Time Freeze, Gem Magnet, Heart Bloom and Nova Burst.
- **12 achievements**, from First Exit to Labyrinth Master, plus per-level stars (finish ★, beat par ★, all gems or no damage ★), locked doors and keys, gems worth the detour, and a campaign score.
- Synthesized WebAudio sound effects and a per-world music loop, particles, dynamic lighting, screen shake, keyboard + mouse + touch controls, pause/restart, level select with unlocks, and progress saved in your browser.

## How to play

Collect every key to unseal the exit portal, then reach it. Keys also open locked doors — and closed doors block hunters too. Move with WASD or arrow keys (or the on-screen touch d-pad). P pauses, R restarts, M mutes. Touching a hunter or a trap costs a heart; you have three per level.

## Run locally

```sh
node serve.ts        # http://localhost:8080
```

Static files only, no build step, no network requests. The game lives in `game/` (`game/index.html` plus ES modules under `game/src/`, one clear job per file: config, maze generation and pathfinding, hunters, world rules, rendering, audio, input).

Entered in the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200). MIT licensed.
