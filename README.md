# LAN TD

Co-op tower defence for LAN parties: 1-16 players, one double spiral, everything in the browser.
Current state: **step 3, complete game**, ready for the first playtest. Sounds are made in
code and from free CC0 recordings; the graphics come from code and free CC0 models.

## Start

Needs Node.js 20 or newer. Internet is only needed for `npm install`.
Step by step for Windows: [INSTALL-WINDOWS.txt](INSTALL-WINDOWS.txt).

    npm install
    npm start                  # --port changes the port (8080)

The server prints the addresses that guests open in their browser. It listens on the whole network
and has no password, so only run it on a network you trust.

## Lobby

Whoever joins first is the host and sets map size and difficulty, starts, pauses, removes players
and ends the game. If the host leaves, the next player takes over. The map grows by itself when it is
full. Click a free plot to move there. Players who join a running game get gold for what they
missed; after a crash or reload you get your plot and towers back.

## Rules

- Everyone shares one pool of lives. Survive 25 waves; every 5th brings golems that cost 5 lives each.
- Creeps walk to the centre and back out. On the way in a **ward** absorbs most of the damage;
  the portal in the centre removes it.
- You choose an element at the start, at wave 6 and at wave 12. You can still change the first one
  until you build your first tower. Two elements together unlock a
  combined tower, so everyone ends up with 6 of the 21 towers.
- Every wave has an element. Light beats Dark beats Water beats Fire beats Air beats Earth beats Light:
  50% more damage in that direction, 35% less against it.
- Knights take 40% less damage from towers that do not ignore armour. Shamans heal creeps near them,
  except burning or cursed ones.
- Kill gold: 75% is split equally, 25% by contribution at the start of the next wave. Contribution
  counts damage, and the extra damage that slows, weakening and auras enabled.
- If a player leaves, the others can use that plot and those towers, but not sell them.

## Controls

| Input | Action |
|---|---|
| 1-6 | pick a tower, then left-click to build |
| Left-click a tower | select; then U upgrade, T change target, S sell |
| Right-click, Esc | cancel |
| Click a player in the list | give 50 gold |
| Drag or arrow keys, mouse wheel, minimap | move, zoom, jump |
| Space | switch between your own plot and the whole map |
| F | show frame rate and server load |

Your plot is yellow. Green plots are unclaimed and open to everyone.
To play as several people in one browser, open tabs with `?p=1`, `?p=2` and so on.

## Development

    npm run check      # types
    npm test           # map, rules, network format
    npm run loadtest   # 16 simulated players, 640 towers, 500 creeps
    npm run showcase   # lobby buttons for testing (--test): all towers and monsters at once, or a sandbox with free towers
    npm run stress     # the same creep load, to look at in a browser

The start screen shows the version from `package.json`: patch for fixes, minor for new features, 1.0.0 for the party.
Its changelog is `CHANGELOG.md`; every version needs an entry there.

- `shared/data.ts`: all tunable values
- `shared/map.ts`: the spiral and the plots
- `shared/game.ts`: the rules, without network or graphics
- `shared/protocol.ts`: messages between server and client
- `server/main.ts`: lobby, network and clock
- `tools/render/`: 3D scenes and models that `npm run bake` turns into the pictures in `client/assets`
  (needs Chrome; `npm run bake -- creep` renders only the matching ones). The game itself needs only the pictures.
  Towers, golem and landscape are built in code; the other monsters are CC0 models by Kay Lousberg (KayKit)
  and Quaternius, see `tools/render/models/README.md`.
  Icons, portraits, panel frame and title picture come from the same scenes. Fonts: Cinzel and Alegreya Sans
  (SIL Open Font License, texts in `client/assets/OFL-*.txt`).
- `client/main.ts`: input, HUD and frame loop; `terrain.ts`, `art.ts`, `effects.ts` and `sound.ts` next to it
- `sim/`: bots and balance reports

### Balancing

Bots play complete games on all but two processor cores:

    npm run balance -- groups      # chance to win, wave progress and plots, by group size
    npm run balance -- towers      # contribution per gold of every tower
    npm run balance -- owners      # is any element better for the team than others?
    npm run balance -- gold        # equal split against payment by contribution
    npm run balance -- skills      # weak, average and strong bots on every difficulty
    npm run balance -- ward        # outer against inner plots
    npm run balance -- tune        # suggests tower damage
    npm run balance -- calibrate   # suggests PLAYER_SCALING

`--games n` sets the number of games per case. `tune` and `calibrate` only print values; copy them
into `shared/data.ts`. After changing rules or towers, run `tune` first and `calibrate` last.
