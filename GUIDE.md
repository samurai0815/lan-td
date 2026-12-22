# How to play LAN TD

## The short version

1. Pick an element and build towers on your own plot (yellow).
2. Monsters walk the spiral to the centre and come back out on the other track. Whatever gets out costs lives.
3. All players share the lives. Survive 25 waves together.
4. At waves 6 and 12 you pick another element. Two elements together unlock a stronger, combined tower.
5. A few fully upgraded towers beat many small ones.

## Controls

| Input | Action |
|---|---|
| 1-6 | pick a tower, then left-click to build |
| Left-click a tower | select; then U upgrade, T change target, S sell |
| Right-click, Esc | cancel |
| Click a player in the list | give 50 gold |
| Drag or arrow keys, mouse wheel, minimap | move, zoom, jump |
| Space | switch between your own plot and the whole map |
| B, then Q W E R | wizard's cottage, and its spells (if switched on) |
| F | show frame rate and server load |

Your plot is yellow. Green plots are unclaimed and open to everyone.

## Which tower is the strongest?

**Swamp** (Water + Earth). It slows a whole group by up to half and has the highest damage against a crowd.
Fully upgraded it costs 1,200 gold.

- **Best for little gold: Water.** One element, 480 gold in total, slows, and is almost as good per gold as Swamp.
- **Most damage against a single monster:** Tomb, which also stuns (but not bosses).
- **Best against bosses in later waves:** Abyss. Every hit takes a share of their current health, even at level 1.
- **Best against knights:** Earth, Sunlance and Eclipse ignore armour.
- **Best against shamans:** Dark and every tower with damage over time stop the healing.
- **Wellspring and Crystal never shoot.** They make the towers around them stronger, so put them in the middle
  of your best ones. Several of the same kind do not add up.

## Costs

<!-- costs -->
| Tower | Build | Level 2 | Level 3 | All together |
| --- | ---: | ---: | ---: | ---: |
| One element | 60 | 120 | 300 | **480** |
| Two elements | 150 | 300 | 750 | **1,200** |
<!-- end -->

Each level multiplies the damage: level 2 does 3.3 times and level 3 does 10 times the damage of level 1.
Selling gives back 75%.

## All towers

At level 3, best value first.

- **Value for gold** comes from complete games played by bots, for groups of 4 to 16. 100% is average. It counts
  damage and the extra damage that slowing, weakening and support made possible. People play differently, so
  take it as a hint.
- **Full crowd** is the most it can do, with as many monsters around as it can hit.
- Both damage columns are without armour, elements and the ward.

<!-- towers -->
| Tower | Elements | Total cost | Value for gold | Damage/s, one monster | Damage/s, full crowd | Range | Special (level 1/2/3) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Swamp** | Water + Earth | 1,200 | 152% | 510 | 2,040 | 3.5 | hits up to 4 within 1.9 tiles; slows by 35/43/50% |
| **Water** | Water | 480 | 142% | 400 | 400 | 4 | slows by 25/32/40% |
| **Steam** | Fire + Water | 1,200 | 131% | 490 | 1,960 | 3.5 | hits up to 4 within 1.2 tiles; slows by 20/27/35% |
| **Blizzard** | Water + Air | 1,200 | 121% | 228 | 911 | 4.8 | hits 4; slows by 25/32/40% |
| **Light** | Light | 480 | 118% | 141 | 423 | 4 | hits 3 |
| **Wellspring** | Water + Light | 1,200 | 110% | - | - | 3.5 | towers in range shoot 25/40/60% faster |
| **Abyss** | Water + Dark | 1,200 | 110% | 360 | 360 | 4 | plus 6% of current health (bosses 1.2%) |
| **Lightning** | Air + Light | 1,200 | 102% | 169 | 844 | 5 | hits 5 |
| **Earth** | Earth | 480 | 100% | 325 | 325 | 3.2 | ignores armour |
| **Magma** | Fire + Earth | 1,200 | 98% | 245 | 1,610 | 3 | hits up to 4 within 1.5 tiles; damage over time, stops healing |
| **Sunlance** | Fire + Light | 1,200 | 98% | 467 | 467 | 7 | ignores armour |
| **Fire** | Fire | 480 | 94% | 140 | 560 | 3.5 | hits up to 4 within 1.5 tiles |
| **Crystal** | Earth + Light | 1,200 | 93% | - | - | 3.5 | towers in range deal 25/40/60% more damage |
| **Sandstorm** | Earth + Air | 1,200 | 90% | 171 | 683 | 4 | hits up to 4 within 1.5 tiles; target takes 12/18/25% more damage from everyone |
| **Eclipse** | Light + Dark | 1,200 | 84% | 260 | 260 | 4.5 | target takes 20/30/40% more damage from everyone; ignores armour |
| **Air** | Air | 480 | 77% | 138 | 138 | 5.5 | nothing, just fast |
| **Wildfire** | Fire + Air | 1,200 | 74% | 123 | 588 | 4.5 | hits 3; damage over time, stops healing |
| **Tomb** | Earth + Dark | 1,200 | 73% | 690 | 690 | 3.5 | stuns for 0.6/0.8/1 s, not bosses |
| **Dark** | Dark | 480 | 72% | 89 | 177 | 4 | damage over time, stops healing |
| **Hellfire** | Fire + Dark | 1,200 | 68% | 190 | 760 | 4 | hits up to 4 within 1.9 tiles |
| **Plague** | Air + Dark | 1,200 | 68% | 91 | 683 | 4.5 | hits up to 4 within 1.5 tiles; damage over time, stops healing |
<!-- end -->

You end up with three elements, and so with 6 of the 21 towers: three with one element and three with two.
Water + Earth + Fire, for example, gives you Swamp, Steam and Magma.

## Elements

Every wave has an element. Your towers do 50% more damage to the element they are strong against and 35% less to
the one they are weak against. For combined towers it is the average of both.

<!-- elements -->
| Element | Strong against | Weak against |
| --- | --- | --- |
| Fire | Air | Water |
| Water | Fire | Dark |
| Earth | Light | Air |
| Air | Earth | Fire |
| Light | Dark | Earth |
| Dark | Water | Light |
<!-- end -->

The first element can still be changed until you build your first tower.

## Monsters

Every element has its own family of monsters. What a monster can do depends on its role, which is the same in every family.

<!-- families -->
| Element | Walkers | Runners | Swarms | Armoured | Healers | Boss |
| --- | --- | --- | --- | --- | --- | --- |
| **Fire** | Demons | Raptors | Drakes | Barbarians | Fire Priests | Infernal |
| **Water** | Fishmen | Frogs | Piranhas | Crabs | Squids | Leviathan |
| **Earth** | Orcs | Bulls | Rats | Stone Giants | Mushroom Kings | Golem |
| **Air** | Yetis | Wind Horses | Wasps | Hornets | Cloud Kings | Roc |
| **Light** | Rangers | Stags | Spirits | Knights | Mages | Seraph |
| **Dark** | Ghouls | Wolves | Bats | Skeletons | Shamans | Reaper |
<!-- end -->

<!-- monsters -->
| Role | Speed (tiles/s) | Lives lost | Special |
| --- | ---: | ---: | --- |
| Walkers | 4 | 1 |  |
| Runners | 6 | 1 | fast |
| Swarms | 4.5 | 0.5 | come in large numbers |
| Armoured | 3.5 | 1 | take 40% less damage, unless the tower ignores armour |
| Healers | 4 | 1 | heal the monsters around them |
| Boss | 3 | 5 | very tough, cannot be stunned, slowed only half as much |
| Last boss | 1.8 | all | comes alone and slowly behind its guards; no element is strong or weak against it |
<!-- end -->

The **Walking Citadel** ends the game in wave 25. One is enough: if it gets out, all lives are lost. It belongs to no
element, so every tower does its normal damage. Its guards are walkers of all six elements.

**The ward:** on the way in, a ward absorbs 58% of all damage. The vortex in the centre removes it, so towers do
far more on the way back.

## Waves

For 8 players on normal difficulty. The number of monsters grows with the players. The elements are different in every game.

<!-- waves -->
| Wave | Monsters | Number | Health each | Gold per player |
| ---: | --- | ---: | ---: | ---: |
| 1 | Walkers | 64 | 43 | 60 |
| 2 | Runners | 64 | 74 | 89 |
| 3 | Swarms | 160 | 60 | 97 |
| 4 | Armoured | 48 | 220 | 105 |
| 5 | Walkers + Boss | 32 + 2 | 302 + 3,870 | 114 |
| 6 | Walkers | 64 | 399 | 123 |
| 7 | Armoured | 48 | 512 | 134 |
| 8 | Swarms | 160 | 258 | 145 |
| 9 | Walkers | 64 | 801 | 158 |
| 10 | Walkers + Boss | 32 + 2 | 983 + 12,580 | 171 |
| 11 | Armoured | 48 | 1,190 | 186 |
| 12 | Swarms | 160 | 576 | 201 |
| 13 | Walkers | 64 | 1,730 | 219 |
| 14 | Runners | 64 | 1,640 | 237 |
| 15 | Walkers + Boss | 32 + 2 | 2,440 + 31,170 | 257 |
| 16 | Swarms | 160 | 1,150 | 279 |
| 17 | Walkers | 64 | 3,380 | 303 |
| 18 | Runners | 64 | 3,170 | 329 |
| 19 | Walkers + Healers | 48 + 16 | 3,150 + 3,150 | 357 |
| 20 | Walkers + Boss | 32 + 2 | 5,390 + 69,030 | 387 |
| 21 | Walkers | 64 | 6,270 | 420 |
| 22 | Runners | 64 | 5,820 | 455 |
| 23 | Walkers + Healers | 48 + 16 | 5,730 + 5,730 | 494 |
| 24 | Armoured | 48 | 9,740 | 536 |
| 25 | Walkers of all elements + Walking Citadel | 48 + 1 | 4,490 + 100,650 | 582 |
<!-- end -->

<!-- income -->
Over all 25 waves that is about **6,600 gold per player**, including the 200 you start with, if nothing escapes. Enough for about five fully upgraded towers with two elements.
<!-- end -->

## The wizard's cottage

An extra that the host switches on in the lobby. Click the house between the trees, or press B, to buy spells with
your gold. A spell is yours for the rest of the game: press its key, then click anywhere on the map.

<!-- spells -->
| Spell | Key | From wave | Price | Again after | What it does |
| --- | --- | ---: | ---: | ---: | --- |
| **Frost** | Q | 3 | 60 | 40 s | Ice that slows up to 12 monsters at a time by half, for 4 seconds |
| **Wardbane** | W | 9 | 120 | 60 s | Breaks the ward of up to 12 monsters. For 8 seconds, towers do full damage to them |
| **Banish** | E | 15 | 150 | 90 s | Sends up to 5 monsters back to the entrance, but no bosses, and nobody twice |
| **Cataclysm** | R | 20 | 750 | 150 s | The power of your first element takes 60% of the health of up to 12 monsters (bosses 5%) |
<!-- end -->

- With the cottage, monsters have 10 to 20% more health in groups of 10 and more, so that the chance to win stays about the same.
- **The ward does not weaken spells.** Cataclysm does the same damage on the way in and on the way out.
- **Wardbane** is best where many towers can shoot at the same time, so tell the others before you cast it.
- **Banish** is for the last moment before the exit. Used too early it only wastes the one time it works on a monster.
- **Cataclysm** looks different for every player: it takes the power of the first element you picked.

You can also study **one** book. It improves all your towers, and you cannot change your mind later.

<!-- books -->
| Book | Level 1 | Level 2 | Level 3 |
| --- | ---: | ---: | ---: |
| **Book of Haste**: attack speed | +8% | +16% | +28% |
| **Book of Far Sight**: range in tiles | +0.3 | +0.6 | +0.9 |
| Price | 120 | 240 | 480 |
<!-- end -->

## Gold

- 75% of the gold for kills is split equally. 25% goes by contribution, at the start of the next wave.
- Contribution counts damage, and the extra damage that slows, weakening and support towers made possible.
- Every new wave also pays everyone a fixed amount.
- Whoever joins late gets gold for what they missed.
- If a player leaves, the others can use that plot and those towers, but not sell them.

## Trying things out

Start the server with `npm run showcase`. The lobby then has two more buttons:

- **Test mode** shows all towers and monsters at once. Click one to hear it.
- **Sandbox** lets you build for free. In the panel at the top right you send a whole wave, or click one of the seven
  monster pictures at the bottom to send just that one. Strength, element, number and starting point are set above them.
