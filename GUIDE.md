# How to play LAN TD

## The short version

1. Pick an element and build towers on your own plot (gold).
2. Monsters walk the spiral to the centre and come back out on the other track. Whatever gets out costs lives.
3. All players share the lives. Survive 25 waves together.
4. At waves 6 and 12 you pick another element. Two elements together unlock a stronger, combined tower.
5. A few fully upgraded towers beat many small ones, but one or two are not enough, and one type is not the answer to every wave.

## Controls

| Input | Action |
|---|---|
| 1-6 | pick a tower, then left-click to build |
| Left-click a tower | select; then U upgrade, T change target, S sell |
| Right-click, Esc | cancel |
| Click a player in the list | give 50 gold |
| Drag or arrow keys, mouse wheel, minimap | move, zoom, jump |
| Space | switch between your own plot and the whole map |
| G | call the next wave early, when no monsters are left. Everyone has to press it |
| B, then Q W E R | wizard's cottage, and your spells |
| F | show frame rate and server load |

You are gold, and every other player has a colour of their own: in the list, on the ground and the minimap, and as an edge
around their towers. Plain green ground belongs to nobody and is open to everyone. While you place a tower, the tiles where
it may stand light up. Point at a tower to see whose it is. With more than 8 players, colours repeat, but far apart.

## Which tower is the strongest?

**Swamp** (Water + Earth). It slows a whole group by up to half and has the highest damage against a crowd.
Fully upgraded it costs 1,200 gold.

- **Best for little gold:** Water if you play alone. In a group Fire and Light, because there are always enough monsters to
  hit several at once. They cost 480 gold in total.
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
  take it as a hint. Wellspring and Crystal look weak here, because bots do not put their best towers around them.
- **Full crowd** is the most it can do, with as many monsters around as it can hit.
- Both damage columns are without armour, elements and the ward.

<!-- towers -->
| Tower | Elements | Total cost | Value for gold | Damage/s, one monster | Damage/s, full crowd | Range | Special (level 1/2/3) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Swamp** | Water + Earth | 1,200 | 141% | 370 | 1,480 | 3.5 | hits up to 4 within 1.9 tiles; slows by 35/43/50% |
| **Plague** | Air + Dark | 1,200 | 133% | 163 | 1,230 | 4.5 | hits up to 4 within 1.5 tiles; damage over time, stops healing |
| **Blizzard** | Water + Air | 1,200 | 132% | 206 | 822 | 4.8 | hits 4; slows by 25/32/40% |
| **Fire** | Fire | 480 | 127% | 160 | 640 | 3.5 | hits up to 4 within 1.5 tiles |
| **Magma** | Fire + Earth | 1,200 | 127% | 283 | 1,860 | 3 | hits up to 4 within 1.5 tiles; damage over time, stops healing |
| **Sandstorm** | Earth + Air | 1,200 | 127% | 267 | 1,070 | 4 | hits up to 4 within 1.5 tiles; target takes 12/18/25% more damage from everyone |
| **Lightning** | Air + Light | 1,200 | 124% | 175 | 875 | 5 | hits 5 |
| **Light** | Light | 480 | 122% | 114 | 343 | 4 | hits 3 |
| **Hellfire** | Fire + Dark | 1,200 | 121% | 353 | 1,410 | 4 | hits up to 4 within 1.9 tiles |
| **Steam** | Fire + Water | 1,200 | 119% | 365 | 1,460 | 3.5 | hits up to 4 within 1.2 tiles; slows by 20/27/35% |
| **Abyss** | Water + Dark | 1,200 | 107% | 440 | 440 | 4 | plus 6% of current health (bosses 1.2%) |
| **Wildfire** | Fire + Air | 1,200 | 100% | 159 | 762 | 4.5 | hits 3; damage over time, stops healing |
| **Sunlance** | Fire + Light | 1,200 | 96% | 394 | 394 | 7 | ignores armour |
| **Water** | Water | 480 | 94% | 188 | 188 | 4 | slows by 25/32/40% |
| **Dark** | Dark | 480 | 90% | 93 | 186 | 4 | damage over time, stops healing |
| **Eclipse** | Light + Dark | 1,200 | 81% | 270 | 270 | 4.5 | target takes 20/30/40% more damage from everyone; ignores armour |
| **Wellspring** | Water + Light | 1,200 | 80% | - | - | 3.5 | towers in range shoot 25/40/60% faster |
| **Earth** | Earth | 480 | 78% | 210 | 210 | 3.2 | ignores armour |
| **Air** | Air | 480 | 78% | 113 | 113 | 5.5 | nothing, just fast |
| **Tomb** | Earth + Dark | 1,200 | 69% | 630 | 630 | 3.5 | stuns for 0.6/0.8/1 s, not bosses |
| **Crystal** | Earth + Light | 1,200 | 62% | - | - | 3.5 | towers in range deal 25/40/60% more damage |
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
| Last boss | 1.8 | all | comes first, but slowly, so its guards overtake it; no element is strong or weak against it |
<!-- end -->

### Bosses

They come in waves 5, 10, 15 and 20, always four different ones. Each has a power of its own:

<!-- bosses -->
| Boss | Element | Weak against | What it does | What helps |
| --- | --- | --- | --- | --- |
| **Infernal** | Fire | Water | Towers within 3.5 tiles shoot 35% slower | Towers with a long range |
| **Leviathan** | Water | Dark | Heals 35% of its health on the whole way | Anything that burns: Dark, Magma, Wildfire, Plague, Blaze |
| **Golem** | Earth | Air | Has armour until half its health is gone: 40% less damage | Towers and spells that ignore armour, like Quake |
| **Roc** | Air | Fire | Dashes 4 of every 14 tiles, 2.5 times as fast | Slowing it. It works during the dash, too |
| **Seraph** | Light | Earth | Has its ward again for a quarter of the way out | Wardbane, or towers near the centre and the exit |
| **Reaper** | Dark | Light | Sets 5 ghosts free when it dies. They are of the light element | Splash damage, and not killing it right at the exit |
<!-- end -->

The **Walking Citadel** ends the game in wave 25. One is enough: if it gets out, all lives are lost. It belongs to no
element, so every tower does its normal damage. Its guards are walkers of all six elements.

It is also the only one that keeps its ward behind the vortex. Only **two spells that combine** break it, for 8 seconds;
touching the ward is enough. Golden rings show that it is open. Wardbane alone or a Cataclysm does not help, and more
combinations at the same time do not last longer, so take turns! Towers with two elements wear the ward down, too, but
slowly: it breaks when they did 15% of the Citadel's health to it. Without the wizard's cottage, its ward ends at the vortex.
No single spell, combination or Cataclysm takes more than 12% of its health.

**The ward:** on the way in, a ward absorbs 58% of all damage. The vortex in the centre removes it (except for the
Walking Citadel), so towers do far more on the way back.

## Waves

For 8 players on normal difficulty. The number of monsters grows with the players. The elements are different in every game.

<!-- waves -->
| Wave | Monsters | Number | Health each | Gold per player |
| ---: | --- | ---: | ---: | ---: |
| 1 | Walkers | 64 | 77 | 60 |
| 2 | Runners | 64 | 129 | 89 |
| 3 | Swarms | 160 | 102 | 97 |
| 4 | Armoured | 48 | 362 | 105 |
| 5 | Walkers + Boss | 32 + 2 | 284 + 3,630 | 114 |
| 6 | Walkers | 64 | 618 | 123 |
| 7 | Armoured | 48 | 770 | 134 |
| 8 | Swarms | 160 | 376 | 145 |
| 9 | Walkers | 64 | 1,130 | 158 |
| 10 | Walkers + Boss | 32 + 2 | 924 + 11,830 | 171 |
| 11 | Armoured | 48 | 1,570 | 186 |
| 12 | Swarms | 160 | 731 | 201 |
| 13 | Walkers | 64 | 2,110 | 219 |
| 14 | Runners | 64 | 1,930 | 237 |
| 15 | Walkers + Boss | 32 + 2 | 2,290 + 29,300 | 257 |
| 16 | Swarms | 160 | 1,240 | 279 |
| 17 | Walkers | 64 | 3,490 | 303 |
| 18 | Runners | 64 | 3,130 | 329 |
| 19 | Walkers + Healers | 48 + 16 | 2,960 + 2,960 | 357 |
| 20 | Walkers + Boss | 32 + 2 | 5,070 + 64,890 | 387 |
| 21 | Walkers | 64 | 5,890 | 420 |
| 22 | Runners | 64 | 5,470 | 455 |
| 23 | Walkers + Healers | 48 + 16 | 5,380 + 5,380 | 494 |
| 24 | Armoured | 48 | 9,150 | 536 |
| 25 | Walkers of all elements + Walking Citadel | 48 + 1 | 4,220 + 94,610 | 582 |
<!-- end -->

<!-- income -->
Over all 25 waves that is about **6,600 gold per player**, including the 200 you start with, if nothing escapes. Enough for about five fully upgraded towers with two elements.
<!-- end -->

## The wizard's cottage

Click the house between the trees, or press B, to buy spells with your gold. The host can switch it off in the lobby.

**Every element you choose brings its own spell**: Q for your first element, W for the second, E for the third. Press the
key, then click anywhere on the map. Each has three levels, and you can buy them as soon as you have the gold. A
spell returns after 60 seconds.

<!-- spells -->
| Element | Spell | Level 1 (60 gold) | Level 2 (120 gold) | Level 3 (300 gold) |
| --- | --- | --- | --- | --- |
| Fire | **Blaze** | Sets 3 monsters on fire | Sets 5 monsters on fire | Sets 8 monsters on fire in a large area |
| Water | **Frost** | Hurts one monster and slows it | Hurts 4 monsters and slows them | Hurts 8 monsters in a large area and slows them |
| Earth | **Quake** | A heavy blow for 2 monsters, ignores armour | A heavy blow for 3 monsters, ignores armour | A heavy blow for 4 monsters, ignores armour |
| Air | **Banish** | Hurts 2 monsters and throws them back to the entrance. No bosses, nobody twice | Hurts 4 monsters and throws them back to the entrance. No bosses, nobody twice | Hurts 6 monsters and throws them back to the entrance. No bosses, nobody twice |
| Light | **Wardbane** | Hurts 2 monsters and breaks their ward for 8 seconds | Hurts 5 monsters and breaks their ward for 8 seconds | Hurts 8 monsters in a large area and breaks their ward for 8 seconds |
| Dark | **Hex** | Hurts 2 monsters. They take 20% more damage for 6 seconds | Hurts 4 monsters. They take 30% more damage for 6 seconds | Hurts 7 monsters in a large area. They take 40% more damage for 6 seconds |
<!-- end -->

- Every spell hurts. Some do something else on top.
- A spell lies on the ground for 4 seconds and catches monsters that walk into it, until it has enough.
- **The ward does not weaken spells.** They do the same on the way in and on the way out.
- A spell on its own is about as good as a tower for the same gold. Combined, it is better.
- **Wardbane** is best where many towers can shoot at the same time, so tell the others before you cast it.
- **Banish** is for the last moment before the exit. Used too early it only wastes the one time it works on a monster.

### Combinations

**Two different elements on the same ground combine**, also with the spell of a teammate. While you aim, you see the
spells that wait for a partner. Every spell combines only once. The list below is for those who don't want to
find out for themselves.

<!-- combinations -->
| Elements | Becomes | What it does |
| --- | --- | --- |
| Fire + Water | **Steam** | Scalds and slows a group |
| Fire + Earth | **Magma** | Burns a few monsters badly |
| Fire + Air | **Wildfire** | Burns many monsters in a very large area |
| Fire + Light | **Sunlance** | Hits the 3 strongest, ignores armour |
| Fire + Dark | **Hellfire** | A huge explosion |
| Water + Earth | **Swamp** | Holds a group in the mud |
| Water + Air | **Blizzard** | Slows many monsters in a very large area |
| Water + Light | **Wellspring** | Towers there shoot faster for 10 seconds |
| Water + Dark | **Abyss** | Drags the strongest monster into the deep |
| Earth + Air | **Sandstorm** | A group takes 25% more damage |
| Earth + Light | **Crystal** | Towers there hit harder for 10 seconds |
| Earth + Dark | **Tomb** | Stuns a group, but no bosses |
| Air + Light | **Lightning** | Jumps across very many monsters |
| Air + Dark | **Plague** | Damage over time for a group, stops healing |
| Light + Dark | **Eclipse** | The 4 strongest take 40% more damage |
<!-- end -->

### Cataclysm

R. You cannot buy it: it wakes up when all three of your spells are on level 3. What it does depends on the **first**
element you chose. It returns after 150 seconds.

<!-- cataclysms -->
| First element | Cataclysm | What it does |
| --- | --- | --- |
| Fire | **Meteor** | Sets 14 monsters on fire |
| Water | **Flood** | Stops 20 monsters for 2.5 seconds and slows them |
| Earth | **Earthquake** | Crushes 5 monsters, ignores armour |
| Air | **Tornado** | Tears at 25 monsters |
| Light | **Sunbeam** | Burns a hole into the strongest monster |
| Dark | **Black hole** | 14 monsters take 40% more damage |
<!-- end -->

### Books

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
