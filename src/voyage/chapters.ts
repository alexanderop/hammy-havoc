import { pt, type Point } from '../arena'
import type { Line } from './dialogue'

export type Travel = 'walk' | 'buggy' | 'jet' | 'shuttle' | 'drift' | 'rail' | 'river'
export type Task = 'rescue' | 'power' | 'align' | 'echo' | 'ward' | 'loop' | 'airlock' | 'ending'
export type Crossing =
  'storm' | 'frost' | 'gates' | 'gravity' | 'wrecks' | 'surge' | 'train' | 'tide'
export type Fork = { left: string; right: string; middle?: string; rise: number; ride?: Travel }
export type Stop = Point & {
  title: string
  action: string
  mode: Travel
  voice?: Line
  task?: Task
  hazard?: Crossing
  fork?: Fork
  cast?: 'Pip' | 'Bramble' | 'Nova' | 'Chomp' | 'Keeper' | 'Family'
  note?: string
  port?: boolean
}
export type Chapter = {
  id: number
  title: string
  place: string
  intro: string
  start: Point
  stops: Stop[]
  cards: [string, string, string]
  aftermath: string
}
// Each stop describes the journey to it, then the interaction at its destination.
function to(
  x: number,
  z: number,
  y: number,
  mode: Travel,
  title: string,
  action: string,
  detail: Omit<Stop, keyof Point | 'title' | 'mode' | 'action'> = {},
): Stop {
  return { x, z, y, mode, title, action, ...detail }
}
export const acts = ['Home', 'Discovery', 'The fall', 'The impossible']
export const opening = {
  id: 1,
  title: 'Another Beautiful Morning',
  place: 'Port Marigold',
  intro: 'Meet Pip before the morning roll call. Someone has misplaced a hatchling.',
}
export const chapters: Chapter[] = [
  {
    id: 2,
    title: 'Trouble in Paradise',
    place: 'Emerald Archipelago',
    intro: 'Three rescue flares burn beyond the reef. The royal convoy is coming in low.',
    start: pt(0, 68, 580),
    stops: [
      to(0, 0, 1, 'shuttle', 'Guide the rescue flight through the reef', 'Land at the boathouse', {
        voice: 'isles',
        hazard: 'gates',
      }),
      to(-148, -254, 1, 'walk', 'Reach the tide pools', 'Bring the fishers aboard', {
        task: 'rescue',
        voice: 'falls',
        fork: {
          left: 'Shore buggy',
          middle: 'Wade the shallows',
          right: 'Waterfall trail',
          rise: 12,
          ride: 'buggy',
        },
      }),
      to(74, -430, 8, 'walk', 'Climb to the signal hut', 'Restart the storm siren', {
        voice: 'first',
        task: 'power',
      }),
      to(264, -562, 2, 'jet', 'Reach the wreck of the Skylark', 'Cut the lifeboats free', {
        task: 'ward',
        hazard: 'tide',
      }),
      to(160, -856, 4, 'walk', 'Cross the broken freighter', 'Rescue the flight crew', {
        voice: 'wreck',
        task: 'rescue',
        hazard: 'surge',
      }),
      to(
        -130,
        -1090,
        2,
        'buggy',
        'Take the beach road to the last flare',
        'Pick up the lighthouse team',
        { task: 'rescue', hazard: 'storm' },
      ),
      to(-310, -1230, 15, 'walk', 'Find a clear frequency', 'Call the ferry', { task: 'echo' }),
      to(-202, -1450, 1, 'walk', 'Board the extraction boat', 'Watch the convoy', {
        voice: 'boat',
        cast: 'Bramble',
      }),
      to(-213, -1480, 1, 'walk', 'Track Nova’s beacon above the boat', 'Board the carrier', {
        voice: 'taken',
        note: 'A star above the water blinks twice. The whole convoy vanishes into it.',
      }),
    ],
    cards: [
      'A paper boat made from a royal flight plan. The folds are salt white.',
      'A diving bell rings once for every family brought ashore.',
      'The ferry captain signed his name on the hull. There are five hundred names beside it.',
    ],
    aftermath:
      'The last lifeboat clears the reef. Inside the carrier, someone has opened a cargo door for you.',
  },
  {
    id: 3,
    title: 'Royal Trouble',
    place: 'Starfall',
    intro: 'An engineer with a stolen radio guides you through a ship built to carry planets.',
    start: pt(0, 0, 0),
    stops: [
      to(40, -229, 6, 'walk', 'Cross the damaged cargo deck', 'Unseal the freight lift', {
        voice: 'cargo',
        task: 'ward',
      }),
      to(260, -408, 45, 'jet', 'Rise to the glass gallery', 'Scan the hangar below', {
        voice: 'gallery',
        task: 'align',
      }),
      to(116, -650, 52, 'walk', 'Restore the gravity chamber', 'Turn the outer ring', {
        task: 'power',
      }),
      to(-125, -860, 46, 'drift', 'Drift through the rotating rings', 'Set boots to magnetic', {
        hazard: 'gravity',
        voice: 'gravity',
      }),
      to(-346, -1066, 60, 'walk', 'Open the maintenance lock', 'Cycle the lock', {
        task: 'echo',
        hazard: 'surge',
      }),
      to(-268, -1392, 19, 'jet', 'Traverse the carrier hull', 'Disable the collectors', {
        voice: 'hull',
        task: 'ward',
        hazard: 'wrecks',
      }),
      to(60, -1590, -28, 'drift', 'Enter the starboard hangar', 'Equalize pressure', {
        hazard: 'gates',
        task: 'align',
      }),
      to(272, -1804, -37, 'walk', 'Meet Nova at flight control', 'Read the destination table', {
        voice: 'escape',
        cast: 'Nova',
        task: 'power',
      }),
      to(273, -1864, -37, 'walk', 'Locate Aurelia among the coordinates', 'Take the survey ship', {
        voice: 'home',
        cast: 'Nova',
        task: 'echo',
      }),
    ],
    cards: [
      'Each crate has an atmosphere, a day length and a birthday.',
      'In the gallery glass someone scratched an arrow. N was here.',
      'A little planet in a jar. Its label reads HOME, written in twelve languages.',
    ],
    aftermath:
      'Nova has stolen a ship and a list of worlds. One entry is still pulsing. It has your address.',
  },
  {
    id: 4,
    title: 'Across the Red Sea',
    place: 'Scarlet Frontier',
    intro: 'Below the orbital elevator, a railway cuts through the dry bed of an ancient sea.',
    start: pt(0, 12, 120),
    stops: [
      to(
        -109,
        -128,
        24,
        'walk',
        'Find the trading post above the salt flats',
        'Borrow a desert runner',
        { voice: 'canyon', cast: 'Bramble' },
      ),
      to(260, -664, 18, 'buggy', 'Reach the canyon crossing', 'Restart the aqueduct', {
        voice: 'dust',
        fork: { left: 'High aqueduct', right: 'Herd trail', rise: 38 },
        hazard: 'storm',
        task: 'power',
      }),
      to(614, -880, 8, 'buggy', 'Follow the herd to the water tanks', 'Free the trapped drivers', {
        hazard: 'storm',
        task: 'rescue',
      }),
      to(421, -1100, 45, 'walk', 'Open the canyon gate', 'Balance the pressure', {
        task: 'align',
        hazard: 'surge',
      }),
      to(14, -1370, 20, 'buggy', 'Race the freight train to the siding', 'Jump aboard', {
        voice: 'train',
        hazard: 'train',
      }),
      to(
        -383,
        -1890,
        72,
        'rail',
        'Ride the ore train through the canyon',
        'Release the cargo clamps',
        { task: 'ward' },
      ),
      to(-142, -2126, 8, 'jet', 'Reach the town in the fallen engine', 'Enter the turbine', {
        voice: 'engine',
        hazard: 'gates',
      }),
      to(136, -2226, 32, 'walk', 'Trace the lift’s power feed', 'Recover the lab key', {
        task: 'echo',
      }),
      to(297, -2474, 4, 'walk', 'Get to the elevator base', 'Descend into Lab 07', {
        voice: 'shaft',
        task: 'power',
        cast: 'Nova',
      }),
    ],
    cards: [
      'A brass ticket good for one trip to the clouds. Nobody punches the return half.',
      'These animals still come here to drink. The sea dried up centuries ago.',
      'The town clock is a turbine bearing. It only strikes when the wind blows.',
    ],
    aftermath: 'A lift built for cargo descends for nine minutes. The doors open on a tide line.',
  },
  {
    id: 5,
    title: 'The Things We Buried',
    place: 'The Hollow',
    intro: 'The lift stops far below the seabed. The lab is empty. The ceiling is wet.',
    start: pt(0, 60, 0),
    stops: [
      to(90, -234, 2, 'walk', 'Descend into the flooded laboratory', 'Drain the specimen hall', {
        task: 'align',
        voice: 'deep',
      }),
      to(-132, -398, -14, 'walk', 'Recover the Lab 07 recording', 'Play the last entry', {
        task: 'echo',
      }),
      to(
        -236,
        -640,
        -31,
        'walk',
        'Follow the tooth marks to the broken door',
        'Read the specimen tag',
        { voice: 'record', hazard: 'surge' },
      ),
      to(-78, -945, -65, 'jet', 'Cross the subterranean ocean', 'Open the nursery', {
        hazard: 'tide',
        task: 'ward',
      }),
      to(132, -1060, -49, 'walk', 'Restore the nursery lights', 'Compare the old collar', {
        cast: 'Chomp',
        task: 'power',
      }),
      to(42, -1328, -14, 'walk', 'Find the first preserved world', 'Lift the quarantine', {
        voice: 'found',
        task: 'align',
      }),
      to(
        -183,
        -1520,
        42,
        'river',
        'Ride the rising water into the vault',
        'Listen to the archive',
        { hazard: 'gates', task: 'echo' },
      ),
      to(-116, -1768, 47, 'walk', 'Follow the voice to the surface lift', 'Return to Meridian', {
        voice: 'safe',
      }),
    ],
    cards: [
      'A muddy footprint on the ceiling, with three enormous toes.',
      'A fish swims around a dry patch of air. Inside it, a child’s red kite.',
      'A gardener left a note. Water from below. Roots from above.',
    ],
    aftermath:
      'The first exhibit predates the lab by thousands of years. Chomp was smuggled out as an egg.',
  },
  {
    id: 6,
    title: 'City of a Million Lights',
    place: 'Meridian',
    intro:
      'Every window in the capital is still lit. Get a warning to the coast before the grid goes down.',
    start: pt(0, 0, 0),
    stops: [
      to(174, -246, 0, 'walk', 'Get through the night market', 'Evacuate the vendors', {
        voice: 'city',
        task: 'rescue',
      }),
      to(-128, -444, 16, 'walk', 'Reach the elevated station', 'Power the express', {
        task: 'power',
        fork: { left: 'Canal market', right: 'Sky arcade', rise: 26 },
      }),
      to(-510, -944, 74, 'rail', 'Ride above the city', 'Defend the last carriage', {
        voice: 'tram',
        task: 'ward',
      }),
      to(-286, -1160, 104, 'jet', 'Climb the rooftop gardens', 'Link the garden district', {
        hazard: 'gates',
        task: 'align',
        voice: 'roof',
      }),
      to(-115, -1378, 148, 'walk', 'Cross the neon skyway', 'Link the transit district', {
        hazard: 'surge',
        task: 'echo',
      }),
      to(141, -1522, 188, 'jet', 'Jump to the cloud district', 'Link the residential grid', {
        task: 'power',
        hazard: 'tide',
      }),
      to(42, -1784, 213, 'walk', 'Climb to the relay spire', 'Keep the broadcast alive', {
        task: 'ward',
      }),
      to(-206, -1980, 269, 'jet', 'Get above the clouds', 'Transmit the warning', {
        hazard: 'gates',
        cast: 'Nova',
      }),
      to(-273, -2050, 269, 'walk', 'Watch the districts below', 'Board the northbound train', {
        voice: 'blackout',
      }),
    ],
    cards: [
      'Every balcony has a lamp. Tonight every one is pointing out to sea.',
      'A conductor’s lost property box contains three umbrellas and a tiny cloud.',
      'The last broadcast is a lullaby. The singer keeps going after the lights go out.',
    ],
    aftermath:
      'For eleven seconds Meridian can hear every other city breathing. Then there is only snow.',
  },
  {
    id: 7,
    title: 'The Long Night',
    place: 'White Horizon',
    intro:
      'A mountain observatory has survived the blackout. Bramble has not been back here in forty years.',
    start: pt(0, 0, 0),
    stops: [
      to(280, -430, 57, 'rail', 'Take the mountain railway north', 'Open the snow gate', {
        voice: 'north',
        cast: 'Bramble',
        task: 'align',
      }),
      to(128, -661, 89, 'walk', 'Shelter in the blue ice cave', 'Light the old stove', {
        voice: 'cold',
        hazard: 'frost',
        cast: 'Bramble',
      }),
      to(-124, -821, 111, 'walk', 'Trace the geothermal pipes', 'Thaw the first valve', {
        voice: 'heat',
        task: 'power',
        hazard: 'frost',
      }),
      to(-334, -1040, 162, 'jet', 'Cross the glacier to the steam plant', 'Restore the boilers', {
        task: 'ward',
        hazard: 'gates',
      }),
      to(-171, -1276, 169, 'walk', 'Follow the heat through the whiteout', 'Open the dome', {
        hazard: 'frost',
        task: 'echo',
      }),
      to(72, -1448, 217, 'walk', 'Point the telescope at the ark', 'Reverse the lens', {
        task: 'align',
        cast: 'Bramble',
      }),
      to(204, -1654, 214, 'walk', 'Recover the return coordinates', 'Answer the port', {
        voice: 'reverse',
        task: 'power',
      }),
      to(207, -1695, 214, 'walk', 'Trace Pip’s distress call', 'Go home', { voice: 'help' }),
    ],
    cards: [
      'A child carved a door in the ice where his house used to be.',
      'Bramble’s school photograph. The same stern expression, much larger ears.',
      'The gears have been moving in reverse since dawn.',
    ],
    aftermath: 'Bramble circles the port on a paper map. This time he will bring everybody out.',
  },
  {
    id: 8,
    title: 'When Mountains Rise',
    place: 'The Broken Coast',
    intro: 'Home is upside down. Get the morning crew out before the road leaves the ground.',
    start: pt(15, 0, -28),
    stops: [
      to(-26, -28, 0, 'walk', 'Return to Pip’s buggy', 'Start the buggy', {
        voice: 'broken',
        port: true,
      }),
      to(-26, 29, 9, 'buggy', 'Drive the morning bridge in reverse', 'Eject from the rising road', {
        port: true,
      }),
      to(0, 36, 12, 'jet', 'Leap above the terrace', 'Ignite the rescue beacon', {
        voice: 'rise',
        port: true,
      }),
      to(43, -22, 27, 'jet', 'Jump to the floating market', 'Round up the hatchlings', {
        voice: 'dino',
        task: 'rescue',
        cast: 'Chomp',
        port: true,
      }),
      to(206, -275, 60, 'jet', 'Chase the lighthouse through the debris', 'Release the moorings', {
        hazard: 'wrecks',
        task: 'ward',
      }),
      to(427, -472, 87, 'jet', 'Reach the stranded harbour crew', 'Bring the crew aboard', {
        task: 'rescue',
        hazard: 'gates',
      }),
      to(289, -726, 127, 'walk', 'Lead Chomp across the broken viaduct', 'Lower the loading ramp', {
        cast: 'Chomp',
        task: 'power',
        hazard: 'surge',
      }),
      to(
        -170,
        -1350,
        219,
        'shuttle',
        'Fly between the falling districts',
        'Open the evacuation route',
        { voice: 'lift', hazard: 'wrecks', task: 'ward' },
      ),
      to(
        -750,
        -1670,
        168,
        'shuttle',
        'Follow the lifeboats through the coast',
        'Pick up the last transmission',
        { hazard: 'gates' },
      ),
      to(-525, -2202, 265, 'shuttle', 'Chase Pip’s signal into orbit', 'Leave the atmosphere', {
        voice: 'lost',
        hazard: 'wrecks',
      }),
    ],
    cards: [
      'A kettle whistles in a kitchen drifting far above the market.',
      'An empty collar. Six sets of tracks converge on a very large seventh.',
      'The lighthouse beam keeps sweeping. There are ships up here that need it.',
    ],
    aftermath: 'The last boat lifts off with Chomp aboard. Pip and the captain are missing.',
  },
  {
    id: 9,
    title: 'No One Left Behind',
    place: 'The Graveyard',
    intro:
      'Every radio in the debris field is playing the same distress call. Find the ship that parked badly.',
    start: pt(0, 0, 0),
    stops: [
      to(-345, -478, 48, 'shuttle', 'Enter the drifting fleet', 'Scan the broken transports', {
        voice: 'grave',
        hazard: 'wrecks',
        task: 'echo',
      }),
      to(225, -923, 122, 'shuttle', 'Find the sideways shuttle', 'Dock with the passenger liner', {
        hazard: 'gates',
      }),
      to(110, -1136, 139, 'walk', 'Find Pip in the observation lounge', 'Bring Pip aboard', {
        voice: 'park',
        cast: 'Pip',
        task: 'ward',
      }),
      to(
        -96,
        -1346,
        106,
        'drift',
        'Coast across the gap in zero gravity',
        'Latch onto the captain’s vessel',
        { hazard: 'gravity', voice: 'drift' },
      ),
      to(-360, -1479, 88, 'walk', 'Restart the ship’s life support', 'Pressurize the bridge', {
        task: 'power',
      }),
      to(-530, -1709, 127, 'drift', 'Release the trapped lifeboats', 'Take command', {
        task: 'rescue',
        cast: 'Bramble',
        hazard: 'wrecks',
      }),
      to(-370, -1994, 104, 'walk', 'Take the morning roll call', 'Find the ark’s intake', {
        voice: 'six',
        task: 'align',
        cast: 'Keeper',
      }),
      to(154, -2480, 198, 'shuttle', 'Slip through the garden intake', 'Enter the ark', {
        voice: 'inside',
        hazard: 'gates',
      }),
    ],
    cards: [
      'Every seat is neatly folded except one. It has a sandwich on it.',
      'The navigation log ends with PARKING PERFECT, followed by a very loud noise.',
      'An engineer has painted the names of the missing on the hull. Two are crossed out in fresh gold.',
    ],
    aftermath: 'Everyone answers the roll call. Now there are 4,712 other worlds to call.',
  },
  {
    id: 10,
    title: 'The Garden of Lost Worlds',
    place: 'Celestial Garden',
    intro:
      'Inside the ark a forest grows downward. Stay a while. Some of these families have never met a visitor.',
    start: pt(0, 0, 0),
    stops: [
      to(-185, -168, 14, 'walk', 'Wander into the inverted forest', 'Open the seed library', {
        voice: 'garden',
        task: 'echo',
      }),
      to(-382, -362, 27, 'walk', 'Visit the orchard families', 'Meet three generations', {
        cast: 'Family',
        task: 'rescue',
        fork: { left: 'Orchid pools', right: 'Hanging gardens', rise: 23 },
      }),
      to(-143, -558, 25, 'walk', 'Follow the roots to the glasshouse', 'Replant the old tree', {
        voice: 'family',
        cast: 'Family',
        task: 'power',
      }),
      to(53, -802, 73, 'river', 'Ride the first rising waterfall', 'Catch a breath on the reef', {
        hazard: 'gates',
        voice: 'ocean',
      }),
      to(352, -976, 132, 'river', 'Reach the suspended ocean', 'Turn the tide', {
        task: 'align',
        hazard: 'tide',
      }),
      to(
        534,
        -1158,
        128,
        'walk',
        'Cross the surface of the sky',
        'Listen to the preserved mornings',
        { task: 'echo' },
      ),
      to(362, -1438, 172, 'jet', 'Fly out to the distant lighthouse', 'Look through the lantern', {
        hazard: 'gates',
        voice: 'light',
      }),
      to(63, -1624, 151, 'walk', 'Enter the Marigold exhibit', 'Wake up', { task: 'align' }),
    ],
    cards: [
      'A pressed flower from a world without summers. Its petals are still opening.',
      'An old woman has kept a diary for eighty years. Every page is dated Tuesday.',
      'A small child wants to know if a real sky has a bottom.',
    ],
    aftermath:
      'Somewhere beyond the glass a cup falls off a table. You know what Pip will say next.',
  },
  {
    id: 11,
    title: 'The Last Exhibit',
    place: 'Infinite Museum',
    intro: 'You know this room. You know this morning. That cup is about to spill.',
    start: pt(0, 0, 49),
    stops: [
      to(0, 36, 0, 'walk', 'Meet Pip on the terrace', 'Talk to Pip', {
        port: true,
        voice: 'again',
        cast: 'Pip',
      }),
      to(-26, 36, 0, 'walk', 'Borrow Pip’s buggy', 'Board buggy', {
        port: true,
        voice: 'museum',
        task: 'loop',
      }),
      to(0, 36, 0, 'walk', 'Meet Pip on the terrace', 'Repeat the morning', {
        port: true,
        voice: 'again',
        cast: 'Pip',
        task: 'loop',
      }),
      to(1.7, 46, 0, 'walk', 'Change one thing in the barracks', 'Catch the falling cup', {
        port: true,
        voice: 'change',
      }),
      to(0, 70, 6, 'walk', 'Pass through the false back wall', 'Leave the exhibit', { port: true }),
      to(-178, 285, 38, 'walk', 'Find the first exhibit', 'Reconstruct the last message', {
        task: 'echo',
        hazard: 'surge',
      }),
      to(
        -391,
        502,
        45,
        'drift',
        'Walk among the unfinished memories',
        'Free the trapped mornings',
        { task: 'rescue', hazard: 'gravity' },
      ),
      to(-146, 742, 26, 'walk', 'Find the makers’ empty chairs', 'Answer the Curator', {
        voice: 'promise',
        task: 'align',
      }),
      to(134, 908, 51, 'walk', 'Let the families choose', 'Power the return path', {
        voice: 'release',
        task: 'power',
        cast: 'Bramble',
      }),
      to(374, 1108, 73, 'walk', 'Open the collection', 'Release all worlds', {
        voice: 'open',
        task: 'echo',
        cast: 'Nova',
      }),
    ],
    cards: [
      'A thousand copies of the same cup. Only one still has tea inside.',
      'An empty plinth names the last person who could turn the machine off.',
      'The Curator saved a place for its makers at every table.',
    ],
    aftermath:
      'For the first time in centuries, the light changes. Doors begin to open in every sky.',
  },
  {
    id: 12,
    title: 'Bring Them Home',
    place: 'The Great Release',
    intro:
      'The worlds are going home. Outrun the collapse and lead the freed fleet through the breach.',
    start: pt(-130, 116, 2440),
    stops: [
      to(291, 2008, 88, 'buggy', 'Race through fragments of the frontier', 'Abandon the buggy', {
        voice: 'run',
        hazard: 'storm',
      }),
      to(106, 1748, 111, 'jet', 'Cross the falling city', 'Save the last transport', {
        hazard: 'wrecks',
        task: 'ward',
      }),
      to(-152, 1510, 75, 'walk', 'Reach the sealed airlock', 'Call Major Chomp', {
        voice: 'door',
        task: 'airlock',
      }),
      to(-150, 1448, 75, 'walk', 'Run through the bite marks', 'Launch the shuttle', {
        voice: 'bite',
        cast: 'Chomp',
      }),
      to(305, 889, 108, 'shuttle', 'Guide the freed fleet', 'Open the last passage', {
        hazard: 'gates',
        voice: 'fleet',
      }),
      to(-394, 545, 65, 'shuttle', 'Escape the collapsing ark', 'Follow the sunrise', {
        hazard: 'wrecks',
      }),
      to(4, -69, 0, 'shuttle', 'Land beside the lighthouse', 'Return to port · Weeks later', {
        voice: 'land',
        hazard: 'gates',
      }),
      to(17, -28, 0, 'jet', 'Visit the repaired market', 'Pick up six buns', {
        port: true,
        voice: 'weeks',
        cast: 'Keeper',
      }),
      to(-26, -28, 0, 'walk', 'Walk the hatchlings home', 'Follow the little ones', { port: true }),
      to(-26, 35, 0, 'walk', 'Meet Pip by the buggy', 'Sit beside your friend', {
        port: true,
        cast: 'Pip',
        task: 'ending',
        voice: 'end',
      }),
    ],
    cards: [
      'A ticket falls out of the sky. The return half has been punched.',
      'A hundred thousand windows, all shining at different times.',
      'The ferry is back in service. Pip is still banned from driving it.',
    ],
    aftermath: 'Every world deserves a way home.',
  },
]
export const story = [opening, ...chapters]
