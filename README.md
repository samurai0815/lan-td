# LAN TD

Co-op tower defence for LAN parties: 1-16 players, one double spiral, everything in the browser.
Complete and ready for the first playtest; the plan is in [CLAUDE.md](CLAUDE.md). Sounds are made in
code and from free CC0 recordings; the graphics come from code and free CC0 models.

## Start

Needs Node.js 20 or newer. Internet is only needed for `npm install`.
Step by step for Windows: [INSTALL-WINDOWS.txt](INSTALL-WINDOWS.txt).

    npm install
    npm start                  # --port changes the port (8080)

The server prints the addresses that guests open in their browser. It listens on the whole network
and has no password, so only run it on a network you trust. For a game that can be reached from the internet, set one:

    LAN_TD_PASSWORD="four random words here" npm start

(On Windows, see [INSTALL-WINDOWS.txt](INSTALL-WINDOWS.txt).) Take a long one: strangers can try 20 per minute. After
too many wrong tries nobody new can join for up to a minute, but players of the running game can always come back.
A tunnel that offers https (Tailscale Funnel, for example) only has to forward to the port; WebSockets must pass.

## Lobby

Whoever joins first is the host and sets map size and difficulty, starts, pauses, removes players
and ends the game. If the host leaves, the next player takes over. The map grows by itself when it is
full. Click a free plot to move there. Players who join a running game get gold for what they
missed; after a crash or reload you get your plot and towers back.

## Playing

Rules, controls, towers, costs and waves: [GUIDE.md](GUIDE.md).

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
  (needs Chrome; `npm run bake -- creep-1` renders only the matching ones; after a change to creeps also `icons-creeps`).
  After every change to models also `npm run bake -- --dark ...`: the dark style has its own pictures in `client/assets/dark`.
  The game itself needs only the pictures.
  Towers, bosses and landscape are built in code; the other monsters are CC0 models by Kay Lousberg (KayKit)
  and Quaternius, see `tools/render/models/README.md`.
  Icons, portraits, panel frame and title picture come from the same scenes. Fonts: Cinzel and Alegreya Sans
  (SIL Open Font License, texts in `client/assets/OFL-*.txt`).
- `client/main.ts`: input, HUD and frame loop; `terrain.ts`, `forest.ts`, `gates.ts`, `vortex.ts`, `powers.ts` (bosses), `art.ts`, `effects.ts`, `grips.ts` (what hits do to creeps on screen) and `sound.ts`, `colours.ts` (players) next to it
- `sim/`: bots and balance reports
- `games/`: how each game went, one file per game, written by the server. Only for balancing, without names, not in git

### Balancing

Bots play complete games on all but two processor cores:

    npm run balance -- groups      # chance to win, wave progress and plots, by group size
    npm run balance -- towers      # contribution per gold of every tower
    npm run balance -- owners      # is any element better for the team than others?
    npm run balance -- gold        # equal split against payment by contribution
    npm run balance -- styles      # chance to win on every difficulty, for bots that finish towers or spread their gold
    npm run balance -- lazy        # how long do one, two or three towers hold if nothing else is built?
    npm run balance -- only        # strength of teams that build only one type of tower
    npm run balance -- skills      # weak, average and strong bots on every difficulty
    npm run balance -- ward        # outer against inner plots
    npm run balance -- tune        # suggests tower damage
    npm run balance -- wares       # strength of a team with spells or books, against gold in towers
    npm run balance -- spells      # the same for the spell of each element
    npm run balance -- bosses      # is any boss harder than the others because of its power?
    npm run balance -- citadel     # suggests the health of the last boss
    npm run balance -- calibrate   # suggests PLAYER_SCALING, or with --cottage COTTAGE_SCALING

`--games n` sets the number of games per case. `tune` and `calibrate` only print values; copy them
into `shared/data.ts`, then run `npm run guide` to update the tables in `GUIDE.md`. After changing rules or towers, run `tune` first and `calibrate` last.
