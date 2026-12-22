# LAN TD

Co-op tower defence for LAN parties: 1-16 players, one double spiral, everything in the browser.
Current state: **step 1, technical prototype** (2 towers, placeholder numbers and graphics).

## Start

Needs Node.js 20 or newer. Internet is only needed for `npm install`.

    npm install
    npm start                  # map for 8 players
    npm start -- --size 12     # map for 4, 8, 12 or 16 players; --port changes the port (8080)

The server prints the addresses that guests open in their browser. It listens on the whole network
and has no password, so only run it on a network you trust.

## Controls

| Input | Action |
|---|---|
| 1, 2 | pick a tower, then left-click to build |
| Left-click a tower, then U | select, upgrade |
| Right-click, Esc | cancel |
| Drag, mouse wheel, minimap | move, zoom, jump |
| Space | switch between your own plot and the whole map |

Your plot is yellow. Green plots are unclaimed and open to everyone.
To play as several people in one browser, open tabs with `?p=1`, `?p=2` and so on.

## Development

    npm run check      # types
    npm test           # map, rules, network format
    npm run loadtest   # 16 simulated players, 640 towers, 500 creeps
    npm run stress     # the same creep load, to look at in a browser

- `shared/data.ts`: all tunable values
- `shared/map.ts`: the spiral and the plots
- `shared/game.ts`: the rules, without network or graphics
- `shared/protocol.ts`: messages between server and client
- `server/main.ts`, `client/main.ts`: server and browser client
