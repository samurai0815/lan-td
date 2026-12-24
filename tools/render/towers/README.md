# Making a tower

Every tower type has a file here that exports a `Model`: three functions, one per level, each with a design of its own.
Good examples: `water.ts`, `light.ts`, `crystal.ts`, `fire.ts`.

**To change for one tower**, and nothing else, so that several people can work at the same time:

1. `tools/render/towers/<name>.ts`: the model
2. its line in `MUZZLE` (`client/sheets.ts`): where shots start, in pixels from the middle of the tile, per level
3. its line in `OWN` (`client/shots.ts`): colours of the shot, what flies around on a hit, the constant effect of level 3
4. `client/assets/tower-<n>.webp`: bake it with `npm run bake -- =tower-<n>` (n is the place in `TOWERS`). The icons
   (`=icons-towers`) and the title picture (`=title`) are shared pictures: bake them once, when all towers are done.

**Look at it** without changing any file: `npm run bake -- look <file.png> Water Fire` shows all levels three times enlarged,
and small, as in the game, at three moments. The small ones decide. Then see it in the sandbox (`npm run showcase`).

## The three levels

A tile is 1 x 1 and one unit of height is 39 pixels. The foot stays inside the tile. `y` starts at 0 on the ground.

| Level | Idea | Foot: `plinth()` | Height |
|---|---|---|---|
| 1 | one small, simple thing | low round slab | 0.9 to 1.2 |
| 2 | a building | eight sides, silver trim | 1.7 to 2.2 |
| 3 | a landmark with moving parts and an outline that no other tower has | square terrace, gold trim, four posts with cut stones | 2.5 to 3.0 |

Above 3.1 the picture is cut off. Level 3 has to be slim above 1.0 (at most 0.5 from the middle; only thin parts reach
that far), because monsters walk behind it. Use `plinth()` with the element's own stones, so that all towers stay one family.

## How it works

- `t` runs from 0 to 1 in 12 pictures, about a second. The motion must close the loop: `wave(t)`, or a turn by 1/n for
  something with n equal parts (`t * TURN / n`).
- The camera looks from (+x, +y, +z). `facing(g)` gives a group whose z axis points to the viewer and whose x axis points
  right. `forward()` moves a glowing core towards the camera, so that its shell does not hide it.
- `matte` for stone, `shiny` for water and crystals, `glow` for light. `surface()` with `painted()` makes water, cloth and
  shells whose colours flow; `blaze()` is fire. More pieces are in `kit.ts`. What two towers need belongs there.
- Colours get lighter and bluer than in the code. Very dark stone turns black, so start at about `0x4a4a60`.
- The element must be clear at first sight: colour, material and shape. Towers of two elements show both.

## Shots

`client/shots.ts` holds the look as data, `client/effects.ts` draws it. The strength of a level comes from there: small on
level 1, brighter with a longer trail on 2; on 3 light gathers for 130 ms, then a big shot and a real impact. If a tower needs
something new, add a style, a kind of `Debris` or an `Idle` effect. Shots and impacts follow the monster (`Target`), or they would
seem to miss. With more than 40 shots in the air the extras are left out; keep that, or a full map turns white and slow.
Damage and range are in `shared/data.ts` and have nothing to do with the look.

## Avoid

- white columns with something bright on top, however small: they look like candles
- blue cones on white towers: a fairy tale castle
- signs that could be letters: some invented ones turned out to be real runes. Cracks and keyholes are safe
- the same colours and the same outline as another tower. Dark is violet, so Tomb is bone and earth
- balls on spikes and crowns of spikes: they look like a jester's cap; bright stripes and round roofs look like a clown's castle
- religious symbols, real runes, six-pointed stars, and anything taken from another game
- details thinner than 0.03: they flicker or vanish
- figures. Towers are buildings; only Water has a spirit, as part of its fountain
