# Making campaign missions

A mission is a folder in [src/campaign/missions](src/campaign/missions) with two files. `map.txt` is a drawing and `story.ts` is a script. The folder name is the permanent ID. Nothing has to be registered. Plan the plot in [STORY.md](STORY.md) first.

## Make one

1. Run `pnpm dev`, open `/?campaign=workshop` and choose **New**. This creates the folder with a small playable mission.
2. Paint the map. **Check** lists what is wrong as you go. **Play** starts the mission as drawn. **Save** writes `map.txt`.
3. Write the script in `story.ts`. The page reloads when you save.
4. Open `/?campaign=<id>&test` to play it. The pause menu then has **Skip objective**, so you can jump to the part you are working on. `&act=2` starts at the second `act` of the story.
5. Run `pnpm test tests/missions.test.ts`. It checks every map and script, and skips through each mission to its end.
6. Run `MISSION=<id> pnpm test tests/missions.test.ts` for a difficulty report. A [bot](tests/missionBot.ts) with average aim plays it six times and lists the time and falls per step. Aim for zero to three falls. It has no tactics, so people do better with practice.

Save only works on the development server. On a deployed build, use **Copy** and paste the map into a file.

## Draw the map

Each character is a tile of 2 × 2 m. North is up. The player starts at the bottom and works upwards. The [legend](src/campaign/kit/drawing.ts) holds every symbol, and the Workshop shows it as a palette.

```text
look: desert
1: relay
2: shotgun

== yard
####XXXX####
#....A.....#
#.s......s.#
#...-..-...#
#.2......1.#
####....####

== camp
####....####
#..z.......#
#.....oo...#
#.....P....#
############
```

- `look` is `desert`, `isles`, `neon`, `frost`, `storm`, `forest`, `freight` or `shore`. To add one, put a [look](MAPS.md#give-it-a-look) in [src/campaign/looks](src/campaign/looks), then name it in [drawing.ts](src/campaign/kit/drawing.ts) and give it a card in [build.ts](src/campaign/kit/build.ts).
- `== name` starts an area. One area is one fight. Its aliens stay calm until the player walks in or shoots at them.
- `X` is a gate. It opens when the story finishes something in its area. Without gates a player can run past a fight.
- `@` is where the player comes back after a fall, once that area's part of the story is done.
- `O` is the Sunseed. Leave three tiles of floor around it and put a mark beside it.
- A digit is either a weapon to pick up or a place the story can name. Its meaning goes at the top.
- `b` is a parked buggy. Leave three tiles of floor around it, and make every gap it should fit through three tiles wide. A lost, stuck or wrecked one comes back at the `b` closest to the player.

### Put areas anywhere

Without settings, areas stack from north to south. Settings go between the name and the first row.

```text
outside: sea
brood: wild

== bay
at: 22 21
piece: hangar
turn: 90
roof: 6.8
light: 0.5
back: east
```

| Setting         | Meaning                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `at: 22 21`     | Tiles from the west and north edges of the map. Neighbours share a wall by overlapping by one tile.      |
| `piece: hangar` | Starts from a ready-made room: `hangar`, `corridor`, `bridge` or `camp`. Doorways line up by themselves. |
| `turn: 90`      | Turns the piece clockwise. Write it below `piece`.                                                       |
| `roof: 5`       | Closes the area at 3.6 to 7 m. Reinforcements then need a vent (`v`) or an alien door (`D`).             |
| `light: 0.5`    | 1 is daylight, 0 is dark. Below about 0.3 the player's torch comes on.                                   |
| `back: east`    | Where the squad gives ground to. The default is north.                                                   |
| `outside: sea`  | For the whole map, at the top. Fills the space around the areas with water instead of cliff.             |
| `brood: wild`   | For the whole map, at the top. Nibblers and Infected then fight the other aliens too.                    |

Rows under a piece are drawn on top of it. A dot keeps what the piece has and `_` clears a tile. Leave the rows out to use the piece as it is. The rooms live in [pieces.ts](src/campaign/kit/pieces.ts).

In the Workshop, use **Add a room…** and hold Alt to drag an area. [Salvage](src/campaign/missions/salvage/map.txt) is a small map made from three pieces.

## Tell the story

A script is a list of steps from [story.ts](src/campaign/kit/story.ts), played in order.

| Step                                                  | The player has to                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `say('mochi', 'Go north.')`                           | Nothing. The line plays while the next step runs.                                     |
| `clear('camp')`                                       | Beat every alien drawn in an area.                                                    |
| `beatLeader('yard')`                                  | Beat the Alpha. The rest may run.                                                     |
| `reach('relay')`                                      | Walk to a mark.                                                                       |
| `drop('relay', 'B s s')`                              | Beat aliens that fall from the sky. They use the map symbols.                         |
| `hold('relay', 60, ['s s s', 'B s s'])`               | Survive for 60 seconds, or beat every wave sooner.                                    |
| `boss('core', 'A', { name: 'Krag', calls: ['s s'] })` | Beat one big enemy with a health bar. It calls a squad each time it is badly hurt.    |
| `listen('Look up')`                                   | Wait until the radio is quiet. Gives a big moment room.                               |
| `cue({ power: 0.3, ship: 'here', core: true })`       | Nothing. Changes the lights, the mothership or the Sunseed when the next step begins. |
| `cue({ lights: { bridge: 0.1 }, alarm: true })`       | Nothing. Changes the light of single areas, or sets off fires and red lamps.          |
| `act('The ship')`                                     | Nothing. Shows a title card. `&act=2` starts there.                                   |
| `collect('cell')`                                     | Pick up what glows at a mark. A name with `cell` in it looks like a power cell.       |
| `anyOrder([branch('West', [...]), ...])`              | Finish every branch, in any order. See below.                                         |
| `refill('hangar', 'B s n n i')`                       | Nothing. Fills an area again. After that, `clear('hangar')` means the new squad.      |
| `escape('boat', 40)`                                  | Reach a mark before the clock runs out. Too slow costs a fall.                        |
| `quiet(4, 'Stand still')`                             | Wait. Fear needs room.                                                                |
| `hear('skitter')`                                     | Nothing. A sound: `skitter`, `groan`, `knock`, `shutdown` or `screech`.               |

Every step the player has to do takes `{ title, hint, opens, shuts }` as its last argument. Leave them out for sensible defaults. `opens: ['yard']` opens the gate of another area. `shuts: ['yard']` closes it again and brings down that area's rubble (`x`).

A branch may use `clear`, `beatLeader`, `reach`, `collect` and `say`. Each area it visits needs a checkpoint (`@`), because a fall brings the player back to the last part they finished. **Check** proves that every branch works first, with only its own gates open.

`refill` also takes the name of a mark, and symbols that only set a scene: `%` is a body, `f` a Squeaker too scared to fight.

Speakers live in [cast.ts](src/campaign/cast.ts). Add a name, a colour and a voice pitch there. A new line cuts off older ones, so the radio never comments on something that is over. Keep lines under about twelve words.

## Place large models

A story can put models from the [Setpieces scene](ART.md#blender-models) anywhere, down to parts of a tile. Count columns and rows from the north-west corner of the area.

```ts
story({
  props: [
    prop('Skiff', 'beach', 6.5, 9.4, { turn: 150, tilt: 7, solid: [6, 5, 1.9] }),
    prop('Skiff', 'hangar', 6.4, 7.4, { y: 4.2, scale: 0.75, solid: [4.4, 4.4, 2.4], above: 4.2 }),
    prop('GrowthNest', 'corridor', 1.2, 2.1, { act: 3 }),
  ],
  …
})
```

`turn` and `tilt` are degrees. At zero the front looks south. `solid` is the width, depth and height of a plain block in metres that stops shots and bodies, and `above` lifts it off the floor. Everything else can be walked through, so keep it flat, high up or against a wall. `Gulls`, `Buoy`, `HoloMap` and `GrowthHeart` move by themselves. With `act`, a prop shows up when that act begins. The mission checks fail when something solid cuts off a goal, an alien or a pickup. They do not know how wide a buggy slides, so drive past your props once.

## Build a good fight

- Check a jump or a cover height in the Movement Zoo at `/?map=zoo` before you draw it.
- Fights read best between 7 and 13 m. Make an area 16 to 22 tiles wide and 10 to 14 tall.
- Put low cover (`-`) on the aliens' side, so the player can see them. Put crates (`o`) on the player's side.
- Leave gaps of at least two tiles. Crushers need open floor to charge across. Bulwarks need a way around them.
- Give a Stalker two or three empty towers (`k`) to jump to, and the player containers (`=`) to hide behind.
- An Infected (`i`) gets up again when a Nibbler reaches its body. Shoot the body, hit it, blow it up or drive over it. Tell the player before the first one falls.
- Indoors, alternate small rooms with big ones. Coming back through a known room in the dark is worth more than a new room.
- In front of a scare, leave a quiet stretch, a sign and a sound, in that order.
- Introduce one new kind of alien at a time, alone, before mixing it in.

Copy from [Lights Out](src/campaign/missions/lights-out/story.ts) for a straight mission. It opens quietly, changes one thing at a time and saves its loudest moment for the end. Copy from [Shipwreck](src/campaign/missions/shipwreck/story.ts) for open ground, rooms, a dark return visit and a drive.

## Go further

[build.ts](src/campaign/kit/build.ts) turns both files into a [Mission](src/campaign/mission.ts). Add a new kind of step in three places: the script in `story.ts`, its goal in `build.ts` and its rule in `mission.ts`. [First Contact](src/campaign/firstContact.ts) is written directly as a `Mission`, for maps that need exact measurements. Watch single aliens in the Alien Lab at `/?campaign=lab` and test them at `/?campaign=proving-grounds`.
