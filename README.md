# emberfall-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/chenyu-Y/emberfall-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/chenyu-Y/emberfall-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Vale — The Lantern Road**, an original top-down open-world browser
game built for the [make.fun bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

The Ember Shrine has gone dark. Roam a 3400×2600 vale — Lantern Market
village, Windmill Hill, the Observatory, Pinewood, the Old Bridge over the
river, Mist Harbor on Mirror Lake, and the Ember Shrine — on foot, driving a
lantern cart, and rowing a boat. Gather the five Ember Shards scattered at the
far landmarks, light the shrine brazier, and bring the Lantern Festival home.

## How to play

Open `game/index.html` in any modern browser. No build step, no network, no
external assets — everything is drawn and synthesized in code.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Walk (or steer vehicles) |
| Shift | Sprint (drains stamina) |
| E | Talk to villagers · board / leave the cart and boat · light the shrine |
| Mouse click | Pin a waypoint — the gold dotted route appears on the minimap (clicking the minimap works too) |
| F | Big map overlay |
| P | Pause |
| M | Mute |
| R | Restart |

Follow the quest tracker (top-left) and the minimap (bottom-right): landmark
icons, shard diamonds, your position, and the dotted route to your objective.
Roads join every landmark; the river can only be crossed at the Old Bridge,
and Mirror Lake is sailed by rowboat from Mist Harbor.

## Features

- **A whole vale to cross** — scrolling 3400×2600 world with a road network,
  river + bridge, lake, wheat fields, pine forest, and a mountain border.
- **Three ways to travel** — walk/sprint with stamina, drive the lantern cart
  (momentum, steering, bumps), and row the harbor boat across Mirror Lake.
- **A quest chain** — talk to Elder Mira, collect 5 Ember Shards at far
  landmarks, light the Ember Shrine, return for the festival ending screen
  with your time, distance, and landmarks visited.
- **Living world** — 7 named villagers who wander and chat, a turning
  windmill, lighthouse, market stalls, day-cycle light, cloud shadows,
  birds, fireflies, and location banners as you enter each place.
- **Full HUD** — quest tracker with distance, compass strip, clock, hearts,
  stamina bar, minimap with route line, edge arrow to your objective,
  dialogue box, and interact prompts.
- **Synthesized audio** — ambient pads, birdsong, footsteps, cart rumble,
  oar splashes, and chimes via WebAudio; no audio files.
- **Demo & self-test modes** — `game/index.html?auto=1` plays the whole quest
  by autopilot (state exposed as `window.__game` / `window.__done`);
  `?test=1` runs scripted checks and reports into `document.title` /
  `window.__test`; `?shot=1`–`?shot=4` stage the four screenshots.

## Tech notes

Static HTML5 Canvas (1280×720 logical), plain JavaScript split by job under
`game/src/` (`world.js` terrain/collision, `quests.js`, `input.js`,
`audio.js`, `render.js`, `main.js`). Zero dependencies, zero network
requests, fully offline. `main.ts` is the make.fun entry program: it copies
`game/` and `screenshots/` to the output directory and writes `dossier.json`
with the vendored kit library in `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
