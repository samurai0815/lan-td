# LAN TD

Co-op tower defence in the browser for a LAN party at the end of February 2027. This file holds the plan, the
decisions and the vocabulary. Keep it current: when something is finished or decided, change it here in the same commit.

| Question | Where |
|---|---|
| How is it played, what do towers cost and do? | `GUIDE.md` (tables are generated: `npm run guide`) |
| How do I start, build, test and balance it? Which file does what? | `README.md` |
| What changed in which version? | `CHANGELOG.md` (also shown on the start screen) |
| All numbers of the game | `shared/data.ts`, the only source |

## Goal

- Usually 8 players, sometimes 10 to 12. It must work with 1 to 16 and be winnable with 4.
- A little trickier than average: the players know games well, but are no tower defence veterans.
- One server on a wired network, everyone else only needs a browser. No accounts, no internet during the party.
- No money is spent: own code and free assets only (CC0, OFL). Nothing copied from other games.

## Plan

Done: rules, network, balancing with bots, graphics, sounds, start screen, sandbox, guide.

- [x] Wizard's cottage (version 0.9.0), spells that players buy with gold:
  - [x] Frost and Cataclysm, shop window, switch in the lobby, free in the sandbox. Is casting fun? If not, stop here.
  - [x] The cottage in the treeline, Wardbane, Banish, one book per player (attack speed or range), six looks for Cataclysm
  - [x] Bots learn to cast; balance with and without the cottage, so that the chance to win is the same; guide
- [x] New creeps (version 0.10.0): a family per element, a boss per element, and a last boss without one
- [x] Element spells (version 0.11.0) instead of the four shop spells: one per element with three levels, all 15
  combinations, Cataclysm as the reward, a window that explains the game. Balance (bots): a team with spells has 104 to
  108% of the strength of one without the cottage and wins as often (48 to 64% against 43 to 61%).
- [x] Bosses with powers, a magical forest, scarier monsters and a new start screen (version 0.12.0)
- [x] Harder and better balanced (version 0.14.0), after the first solo games were much too easy
- [x] New towers (version 0.15.0): every level has a design of its own, with shots, effects and sounds that grow with it.
  How to make or change one: `tools/render/towers/README.md`
- [x] A card for the creep that a player clicks on (version 0.16.0)
- [x] The last boss keeps its ward until two spells combine (version 0.17.0)
- [x] A colour for every player, visible effects of dual towers on creeps, a circle of menhirs (version 0.19.0)
- [x] A dark graphics style next to the bright one (version 0.20.0)
- [ ] First playtest with at least 4 people, by 7 February 2027
- [ ] Rebalance with what we saw there
- [ ] Second playtest and rehearsal with the real network, by 20 February 2027
- [ ] Version 1.0.0 for the party
- [ ] Start on Windows, following `INSTALL-WINDOWS.txt`: never tried so far

To watch in the playtest:

- Compare the files in `games/` with the bots, wave by wave: lives, how far creeps get, gold that lies around.
- Alone, Water is still the best start (about one and a half times as good as a mixed start), Light and Dark are the hardest.
- Abyss takes 1.2% of a boss's current health per hit on every level. Do many cheap ones beat the late bosses?
- First game without the cottage, second with it. Then decide what the party gets. (It is switched on by default.)
- Do people find out about combinations by themselves, and do they talk to each other to make them?
- Does the last boss feel like a finale, and do people take turns to break its ward? Bots that get there with enough lives
  kill it in 9 of 10 games, after two thirds to four fifths of the way.
- With 8 players bots lose most games in waves 19, 20 and 23 (healers, bosses), hardly any to the last boss.
- With 4 players, bosses escape in about 80% of the cases (bots), with 8 in 40%. Frustrating? Then less health on map 4.
- Are 45 seconds enough to build before the first wave?

## Decisions

| Decision | Why |
|---|---|
| Browser game instead of a Warcraft 3 or StarCraft 2 mod | nothing to install for guests, 16 players, full control over the rules |
| Double spiral: in on one track, out on the other | every plot sees every creep twice |
| Ward until the centre | otherwise the outer plots kill nearly everything and the inner players have nothing to do |
| Kill gold 75% equal, 25% by contribution | rewards good play without leaving anyone behind; contribution includes slows and support |
| The balance is tested with bots that play like people: finish a tower before the next, build only one type, or build one tower and wait | bots that choose at random hid that one Water tower held until wave 16 and that Water alone won every game on hard |
| Tower damage counts two things: teams that build only this tower, and contribution per gold in mixed teams | an area tower is weak alone and good next to others; one number alone was misleading |
| Extra health in early waves, not in boss waves | waves up to 18 were two to four times too easy, but bosses were not; more health everywhere would have hit the bosses first |
| Small groups start with almost the same health per player as large ones and get relief later | the first tower is as good alone as in a team; what is missing later are the others' slows and auras |
| The start gold stays at 200 | with only 60, weak elements lost at once and Water still held until wave 16 |
| Hard has 15% more health than normal, easy 20% less | it sounds little, but the step decides: bots win about 60% on normal, nearly all on easy and almost none with 25% more |
| Bots win a good half of the games on normal, but only about a third alone | people who think about their towers are better than the bots, most of all alone |
| The server writes every game to `games/`, without names | two playtests cannot prove a win rate, but 25 waves per game show where it is boring or unfair |
| In front of a tower a click has to hit a creep exactly, elsewhere close is enough | creeps are small and walk, but towers are clicked far more often |
| Only a combination of two spells breaks the ward of the last boss; towers with two elements wear it down | the finale should be won together. Being immune to single towers changed nothing for teams (9 to 15% of the damage) and trapped beginners |
| No spell takes more than 12% of the last boss's health | with one player, a single Sunbeam killed it from full health |
| Splash hits at most 4 | otherwise it gets better and better with more players |
| Three elements per player | nobody can build everything, so the team has to agree |
| Server decides everything, 20 ticks per second; clients only draw | no cheating, no drifting apart |
| Pictures rendered in advance from 3D models | looks good and still runs at 60 fps with 500 creeps |
| Spells cost normal gold | tower or spell is a real decision; no perks that earn gold, because the first buyer would run away |
| The cottage can be switched off in the lobby | the game must work without it if it is no fun or breaks the balance |
| Spells hit a limited number | otherwise they get better and better with more players |
| One spell per own element, in the order chosen, for sale from the start; only gold limits them | the choice of elements matters more, and nobody has to learn six spells |
| Cataclysm cannot be bought: it is the reward for three spells on level 3 | a goal to work for; its value has to be counted into the price of the three spells |
| Neither the window at the start nor the shop tells what combinations do, not even that a certain one exists | finding out together is the fun; the full list is in the guide |
| Spells combine where they overlap, also between players, but each only once | the best reason to talk to each other; without the limit 16 players together would delete every wave |
| Spells do fixed damage, worth about as much as towers for the same gold | a share of the health grew with the waves for free: Cataclysm was worth two to four times its price |
| Every spell hurts, and the special effect comes on top | spells that only broke wards, cursed or sent back were worth nothing to the bots: 88% strength, like a spell that does nothing (86%) |
| Frost slows only 35% for 2 seconds | a strong slow on part of a wave presses it together: strength 82% instead of 97% |
| The same damage on fewer creeps is worth more | that is why Frost, Wardbane and Hex hit 7 or 8 at most |
| Spells ignore the ward | the same spell must do the same everywhere, or it feels broken |
| Banish goes all the way back to the entrance, once per creep | held up only a little, the front of a wave gets denser and is harder to stop: win chance 5% instead of 45% |
| Every element has its own creeps, but the roles are the same | the look tells the element, and nobody has to learn 30 sets of rules |
| Every boss in a game has another element | drawn freely, 72% of all games had the same boss at least twice |
| Every boss has a power, and a little less health to make up for it | the draw changes how you play, not only what you see; with its power a boss gets as far as without |
| Powers depend on place and health, not on time | the network format stays small, and slowing the Roc or healing on a long track stays fair |
| The last boss belongs to no element, and the game is lost if it escapes | a real finale; before, groups just accepted that the last golems got out |
| A password is optional and off by default | the LAN party needs none, but a game that can be reached through a tunnel does |
| 20 wrong passwords per minute for everybody together, not per address | behind a tunnel all players have the same address; players of the running game are let in anyway, so nobody can lock them out |
| Players see themselves in gold, others in a colour by plot | "mine or not" is the most frequent question; 16 colours cannot be told apart, so 8 repeat, and by plot the two of one colour are never close |
| Unclaimed plots stay open to everyone | otherwise two players on the map for 4 lose half of the space; the edges around the towers show the owner there |
| Two graphics styles, chosen by every player for themselves: bright (Everglow) and dark (Gravemoor) | taste differs. Same models, places and frames, only light, colours, plants, forest animals and gates change (the exit stays blue, because the intro calls it the blue gate), so the rules stay the same and pictures can be swapped while playing |
| No music, no footsteps | people play their own music; constant sounds get annoying |
| A magical forest with animals behind the map | plain pines were liked but monotonous; it is only decoration and never on tracks or plots |
| Monsters look like grown-up fantasy, not cute | the figures from the character packs had large, childish heads; `gear.ts` replaces heads and proportions |
| Magic signs are heptagrams and alchemists' signs, no religious symbols and no real runes | a six-pointed star is the Star of David, and some real runes are used by neo-Nazis |
| The next wave can be called early, by all players together and only on an empty map | alone the pauses at the beginning are long; nobody is overruled, and waves cannot be piled up for their gold |
| A boss is the first of its wave, also the last one | everyone expects it right after its horn and roar |
| The end shows plain damage next to gold; "best defender" goes by contribution | damage alone would hide who slowed and supported |
| Each level of a tower is a design of its own, and level 3 a landmark | bigger copies of the same model did not show what an upgrade is worth |
| Towers are buildings; only Water has a spirit, as part of its fountain | creatures would be mistaken for monsters |
| Hits of dual towers move creeps only on screen, in `client/grips.ts` | throwing them for real would change the balance and the path; the health bar stays where the creep really is |
| Effects of level 3 are left out when many shots fly at once | a full map would only be white, and slow |

## Vocabulary

Use these words in code, texts and discussions. Where players read another word, it is given in brackets.

- **creep** (monster): walks the track. Its **kind** is its role: **walker**, **runner** (fast), **swarm** (many), **armoured**,
  **healer**, **boss**. Its element decides look, name and sound: a fire runner is a raptor. All kinds of one element are its **family**.
- **creep card**: what a click on a creep shows. Its texts are in `shared/bestiary.ts`; every new creep needs one.
- **power**: what a boss can do, by its element. The Infernal's **heat** slows towers, the Leviathan heals, the Golem has
  armour, the Roc **dashes**, the Seraph gets a second ward, the Reaper leaves **ghosts**.
- **last boss**: the Walking Citadel in wave 25, element **neutral**. Its **guards** are walkers of all elements.
- **track**: the path. **Inbound** leads from the **entrance** (orange gate) to the centre, **outbound** back to the **exit** (blue gate).
- **portal** (vortex): the centre, where inbound becomes outbound.
- **ward**: absorbs most of the damage on the inbound track; the portal takes it away. Shown as a purple ring on the ground,
  because a bubble never fitted all shapes of creeps.
- **plot**: the building area of one player. 0 is the outermost.
- **element**: fire, water, earth, air, light, dark. Each beats one other. Every wave has one, every player collects three.
- **single / dual tower**: made of one or two elements. **Level** 1 to 3; in code 0 to 2.
- **plinth**: the foot of a tower; its shape shows the level. **Muzzle**: where its shots start. **Idle effect**: what level 3 does all the time.
- **aura tower** (support): Wellspring and Crystal. Never shoots, strengthens towers in range.
- **splash**, **burn** (damage over time), **slow**, **weaken** (takes more damage), **stun**, **pierce** (ignores armour): what a hit can do.
- **grip**: what a hit of a dual tower does to a creep on screen: lifted, whirled, flushed, frozen. Never changes the rules.
- **credit / contribution**: damage a tower made possible, including its share for slows, weakening and auras. Decides the 25%.
- **spell**: belongs to an element, has three levels bought in the **cottage** (shop), and is cast with a cooldown anywhere on the
  map. It lies on the ground for a few seconds. The ward does not weaken it.
- **Blaze** (fire) burns, **Frost** (water) slows, **Quake** (earth) hits hard, **Banish** (air) sends back to the entrance,
  **Wardbane** (light) takes the ward for a few seconds, **Hex** (dark) weakens.
- **combination**: two spells of different elements on the same ground. Named after the tower with both elements, like Steam.
- **Cataclysm**: the big one, on R, when all three spells of a player are on level 3. The first element decides what it does.
- **blow**: what a combination or a cataclysm does, all at once. **Blessing**: a blow that makes towers better for a while.
- **intro**: the window with cards that explains the game in the lobby.
- **book**: a permanent bonus for all towers of a player, attack speed or range. Only one per player, three levels.
- **lives**: shared by all. **Bounty**: gold for one kill.
- **showcase** ("Test mode"): shows everything at once. **Sandbox**: free building, creeps on demand. Both need `--test`.
- **snapshot**: state of all creeps, sent 10 times per second. Clients draw slightly in the past, between two snapshots.
- **forest**: the strip of plants behind the map, only decoration. A **grove** is a part of it with its own mood. `client/forest-plan.ts`
  decides what grows where, for the pictures and for the game; the animals, glows and birds are drawn live.
  In the dark style **beasts** take their place: spider, ember hound, skull stag, raven, bats. They are nearly black, so that
  nobody takes them for creeps.
- **bake**: render the models to the pictures in `client/assets`, and with `--dark` to `client/assets/dark`.
- **style**: `light` or `dark`; players read Everglow and Gravemoor. `client/style.ts` and `tools/render/style.ts`.

## Working on it

- Before a commit: `npm run check` and `npm test`. After changes to drawing or rules also `npm run loadtest`.
- After changes to `shared/data.ts`: `npm run guide`; after changes to rules or towers also `npm run balance`, at least
  `only`, `lazy` and `styles`.
- Version in `package.json`: patch for fixes, minor for features. Every version gets an entry in `CHANGELOG.md`,
  written for players.
- Look at visual changes in the running game (`npm run showcase`), not only in the code.
- Releases on GitHub (tag `vX.Y.Z`) are what the friends download. Publish only what has been tried and approved.
- The repository is meant to be public: no names, addresses, tokens or local paths in files or commits.
- Code: plain TypeScript, few dependencies, comments explain why. Text for players is short, simple English.
