# Last-Mile Archipelago — 6 Districts, 30 Deliveries, 12 Upgrades, 24 Feats

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/guplo-id/last-mile-archipelago/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/guplo-id/last-mile-archipelago/reward.svg)

An open-world courier game for the [make.fun Best Open World Game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

One courier, one motorbike, one working day across three islands and six
named districts — Harbour, Old Town, Campus Hill, Market Rows, Riverside and
Lighthouse Point — joined by bridges over the channels. Load parcels at the
SPX Hub, plan your own geographic sweep, and deliver all thirty before dusk.

## The systems on the route card

- **30 deliveries, 5 kinds**: normal drops, COD cash-on-delivery you must
  setor back at the hub, fragile parcels that dent in crashes, Cek Dulu
  buyers who open the parcel on camera before deciding, and no-landmark
  addresses you reveal by asking residents.
- **Weather and light**: clear, cloudy, rain and storm fronts roll over the
  archipelago; wet roads slide, dusk gilds the rooftops, windows light up,
  and the lighthouse starts its sweep.
- **Fuel, money, reputation**: warungs refuel and re-tape parcels, wages buy
  **12 workshop upgrades** (big bag, rain tyres, foam box, COD belt wallet…),
  and **24 feats** reward clean sweeps, rain riding and early setoran.
- **A living map**: residents gossip on the roads, traffic scooters share the
  lanes, landmarks pull you across districts, and the full map (M) shows
  every district's remaining drops.

## Play

Static files, no build step, no network: open `game/index.html` in desktop
Chrome, or serve locally with `node serve.ts` and visit
http://localhost:8080.

Controls: WASD / arrows ride, Shift boost, **E** load & deliver, M map,
U upgrades, F feats, P pause, R new day after dusk. Touch works too.

## Layout

- `game/src/world.js` — districts, channels, roads, landmarks, quest book
- `game/src/game.js` — the courier's day: riding, systems, deliveries, feats
- `game/src/render.js` — the archipelago, HUD, minimap, map, workshop
- `game/src/main.js` — boot, keyboard/touch, frame loop, screenshot staging
- `main.ts` — hands the game in: copies `game/` + `screenshots/`, writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. Built fresh inside the competition window.
