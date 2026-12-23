[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/y1923583740-gif/kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/y1923583740-gif/kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Lantern Market GP

Eight karts, three laps, one very crowded night market. You start at the back
of the grid under the lantern gantry and chase seven market regulars —
Momo, Bao, Jun, Pip, Sable, Taro and Nova — around a loop of food stalls,
drum bridges and hairpins lit by strings of festival lanterns.

![The starting grid under the lantern gantry](screenshots/1-grid.jpg)

## How it races

- **A complete race**: countdown on a two-wide grid, a live lap counter
  (LAP 1/3 → 3/3), live position out of 8, a minimap of the market loop,
  and a results table when you cross the finish.
- **Items from ? crates**: five floating crates across the road, five rows
  a lap. Trailing racers draw stronger items, so comebacks are real:
  🌶 chili boost, 🏮 lantern shield (absorbs one hit), 🧨 firecracker
  (spins the kart ahead exactly once), 🧲 coin magnet (pulls you to the
  racing line). AI racers grab and use items too.
- **Beat-pads**: glowing strips where the street drummers keep time.
  Cross one at speed for a boost.
- **Drift with intent**: hold SHIFT through a bend to charge the drift
  meter; release at full charge for the big boost, half charge for a
  smaller one.
- **A shortcut worth finding**: through the hairpin, a signed service
  alley on the right shoulder is paved — no off-road drag, and the line
  is shorter. The signs say SHORTCUT; believing them is your call.
- **Feel**: centrifugal push throws you wide, off-road plaza stones drag,
  bumps trade paint and speed, spin-outs last one clean second, and the
  engine note climbs with your speed (all sound is synthesized).

![Mid-race: item crates, rivals ahead, beat-pad boost](screenshots/2-race.jpg)

## Controls

| Input | Action |
|---|---|
| ↑ / W | Gas |
| ↓ / S | Brake |
| ← → / A D | Steer |
| SHIFT | Drift (release for boost) |
| SPACE / E | Use item |
| ENTER | Start / race again |
| P | Pause |
| R | Restart |
| M | Sound on/off |

Touch buttons appear on touch devices; clicking starts the race.

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with the vendored make.fun library.

## Structure

- `game/src/config.js` — race format, roster, items, palette
- `game/src/track.js` — the market loop: segments, scenery, crates, pads, shortcut
- `game/src/karts.js` — racers, AI lines, rubber-banding, ranking
- `game/src/render.js` — pseudo-3D road, scenery, karts, HUD, screens
- `game/src/input.js` — keyboard and touch
- `game/src/audio.js` — synthesized engine and effects
- `game/src/main.js` — race loop: countdown, drift, items, laps, finish

MIT licensed. All art, names and sounds are original to this entry.
