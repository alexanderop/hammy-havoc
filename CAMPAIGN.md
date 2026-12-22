# Making campaign missions

A mission is a folder in [src/campaign/missions](src/campaign/missions) with two files. `map.txt` is a drawing and `story.ts` is a script. The folder name is the permanent ID. Nothing has to be registered. Plan the plot in [STORY.md](STORY.md) first.

## Make one

1. Run `pnpm dev`, open `/?campaign=workshop` and choose **New**. This creates the folder with a small playable mission.
2. Paint the map. **Check** lists what is wrong as you go. **Play** starts the mission as drawn. **Save** writes `map.txt`.
3. Write the script in `story.ts`. The page reloads when you save.
4. Open `/?campaign=<id>&test` to play it. The pause menu then has **Skip objective**, so you can jump to the part you are working on.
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

- `look` is `desert`, `isles` or `neon`.
- `== name` starts an area. One area is one fight. Its aliens stay calm until the player walks in or shoots at them.
- `X` is a gate. It opens when the story finishes something in its area. Without gates a player can run past a fight.
- `@` is where the player comes back after a fall, once that area's part of the story is done.
- `O` is the Sunseed. Leave three tiles of floor around it and put a mark beside it.
- A digit is either a weapon to pick up or a place the story can name. Its meaning goes at the top.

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

Every step except `say` takes `{ title, hint, opens }` as its last argument. Leave them out for sensible defaults. `opens: ['yard']` opens the gate of another area.

Speakers live in [cast.ts](src/campaign/cast.ts). Add a name, a colour and a voice pitch there. A new line cuts off older ones, so the radio never comments on something that is over. Keep lines under about twelve words.

## Build a good fight

- Fights read best between 7 and 13 m. Make an area 16 to 22 tiles wide and 10 to 14 tall.
- Put low cover (`-`) on the aliens' side, so the player can see them. Put crates (`o`) on the player's side.
- Leave gaps of at least two tiles. Crushers need open floor to charge across. Bulwarks need a way around them.
- Give a Stalker two or three empty towers (`k`) to jump to, and the player containers (`=`) to hide behind.
- Introduce one new kind of alien at a time, alone, before mixing it in.

Copy from [Lights Out](src/campaign/missions/lights-out/story.ts). It opens quietly, changes one thing at a time and saves its loudest moment for the end.

## Go further

[build.ts](src/campaign/kit/build.ts) turns both files into a [Mission](src/campaign/mission.ts). Add a new kind of step in three places: the script in `story.ts`, its goal in `build.ts` and its rule in `mission.ts`. [First Contact](src/campaign/firstContact.ts) is written directly as a `Mission`, for maps that need exact measurements. Watch single aliens in the Alien Lab at `/?campaign=lab` and test them at `/?campaign=proving-grounds`.
