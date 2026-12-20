import { pool as basinShape } from './maps/splash/definition.ts'
import { basinFloor } from './wading.ts'
import { basin, coast, ctfMode, invasionMode, type Options } from './catalog.ts'
import { arenaSlot } from './maps/registry.ts'
import { pt, add, len, sub, type Point, type State, type Pilot } from './arena.ts'
import { applyHit, maxShield } from './vitals.ts'
import { valleySites } from './valleySites.ts'
import { rides, type Ride, type Vehicle } from './vehicles.ts'
import { gear } from './equipment.ts'

const pool = arenaSlot('splash-club')!
export const missions = [
  {
    id: 'splash',
    title: 'Make a splash',
    skill: 'Movement & jetpack',
    map: pool,
    mode: 0,
    tip: 'Tap to jump for free. Save jet fuel for gaps or a soft landing. A full tank gives you 1.5 seconds of thrust.',
  },
  {
    id: 'duel',
    title: 'Meet Mochi',
    skill: 'Aim, shields & KOs',
    map: pool,
    mode: 0,
    tip: 'Blue absorbs damage first. Break contact for 3–5 seconds to recharge. Health starts recovering after 10 seconds. Red arcs point to whoever hit you.',
  },
  {
    id: 'kit',
    title: 'Pocket change',
    skill: 'Gear & grenades',
    map: pool,
    mode: 0,
    tip: 'You carry two pieces of gear. A pickup replaces your active slot. Green crates refill reserves and grenades. Look for colored diamonds on your tracker.',
  },
  {
    id: 'zone',
    title: 'King of the cove',
    skill: 'Zone Control',
    map: coast,
    mode: 1,
    tip: 'Earn a point each second you hold the center alone. An opponent in the circle stops the clock for both of you. Reach 30 points to win.',
  },
  {
    id: 'flags',
    title: 'Bring it home',
    skill: 'Capture the Flag',
    map: pool,
    mode: ctfMode,
    tip: 'First team to three captures wins. Your flag must be home. Touch a dropped friendly flag to return it, or guard it for 15 seconds. Mint marks teammates.',
  },
  {
    id: 'buggy',
    title: 'Road trip',
    skill: 'Riptide crew',
    map: coast,
    mode: 0,
    tip: 'The driver steers, the rear gunner aims independently and the passenger can carry a flag. Switching seats fills an empty driver seat first.',
  },
  {
    id: 'skimmer',
    title: 'Sideways surfing',
    skill: 'Manta hovercraft',
    map: coast,
    mode: 0,
    tip: 'Strafe while aiming. Boosting pauses fire and a full heat bar locks it until cool. Riptides and Mantas can pick up flags.',
  },
  {
    id: 'plane',
    title: 'Sky dancer',
    skill: 'Kestrel flight',
    map: basin,
    mode: 0,
    tip: 'Stop moving to hover. Boost forward and look up or down to climb or dive. Release boost to fire. Rockets recharge separately. Escort flag carriers from above.',
  },
  {
    id: 'mech',
    title: 'Heavy landing',
    skill: 'Crownwing mech',
    map: basin,
    mode: 0,
    tip: 'Jump, glide, then dive to land with a shockwave. Gliding and boosting build heat. Give the wings time to cool. Leave the mech to carry a flag.',
  },
  {
    id: 'crab',
    title: 'Claws in the clouds',
    skill: 'Sunspire secrets',
    map: basin,
    mode: 0,
    tip: 'Three golden crabs hide around Sunspire each round. Look near Lab 07 and the Dust Mine for the other two. In a match, choose a waypoint from Pause.',
  },
  {
    id: 'invasion',
    title: 'Saucer season',
    skill: 'Invasion',
    map: basin,
    mode: invasionMode,
    tip: 'First to down six saucers wins. Avoid the red pulse circles below them. Knockouts only break ties when time runs out.',
  },
  {
    id: 'final',
    title: 'The rematch',
    skill: 'Free for All',
    map: pool,
    mode: 0,
    tip: 'In a full Free for All, the first to 10 KOs wins. At three minutes the leader wins. Choose Bots to practice or join a room with friends on an online server.',
  },
] as const
export type Mission = (typeof missions)[number]
export function practiceOptions(config: Options, mission: Mission): Options {
  return {
    name: config.name,
    skin: config.skin,
    online: false,
    room: '',
    level: 0,
    players: mission.mode === ctfMode ? 4 : 2,
    mode: mission.mode,
    map: mission.map,
  }
}

export function earnedKey(mission: Mission) {
  return 'rangerAcademy.' + mission.id
}

type Target = { at: Point; label: string; ring?: boolean }
export type TrainingControl =
  | ''
  | 'KeyB'
  | 'KeyC'
  | 'KeyE'
  | 'KeyJ'
  | 'KeyG'
  | 'KeyH'
  | 'KeyQ'
  | 'KeyR'
  | 'KeyV'
  | 'KeyZ'
  | 'Rocket'
  | 'ShiftLeft'
  | 'Space'
  | 'move'
type Task = {
  control: TrainingControl
  title: string
  desktop: string
  touch: string
  passed: () => boolean
  dismount?: boolean
  target?: () => Target
}
function task(
  title: string,
  desktop: string,
  touch: string,
  passed: () => boolean,
  control: TrainingControl = '',
): Task {
  return { title, desktop, touch, passed, control }
}
function go(goal: Task, at: Point, label: string): Task {
  return { ...goal, target: () => ({ at, label, ring: true }) }
}
function place(p: Pilot, at: Point, yaw = 0, pitch = -0.1) {
  p.p = { ...at }
  p.yaw = yaw
  p.pitch = pitch
}
function lessonTasks(s: State, mission: Mission): Task[] {
  const p = s.players[0]
  switch (mission.id) {
    case 'splash': {
      place(p, pt(0, 0, 14))
      const paw = pt(0, 0, 7)
      return [
        go(
          task(
            'Catch the golden paw',
            'Hold {forward} to walk into the ring. {left} and {right} move sideways, {back} moves back.',
            'Push the left stick up to walk. Swipe the view to turn.',
            () => len(sub(p.p, paw)) < 2,
            'move',
          ),
          paw,
          'Paw',
        ),
        task(
          'Dash across the pool',
          'Tap {dash} for a quick burst in the direction you’re moving.',
          'Tap the double chevrons to dash.',
          () => p.dash > 1.91,
          'ShiftLeft',
        ),
        task(
          'Keep up the pace',
          'Hold {forward} + {dash} to sprint. Aiming or firing slows you down.',
          'Push forward and hold the chevrons to sprint.',
          () => p.sprint,
          'ShiftLeft',
        ),
        task(
          'Hop like a hamster',
          'Release {dash}. Tap {jump} for a jump that costs no fuel.',
          'Let go of the stick. Tap ↑ to jump without using fuel.',
          () => p.jumpTime > 0,
          'Space',
        ),
        task(
          'Light the jetpack',
          'Hold {jump} to fly. Watch the fuel gauge.',
          'Hold ↑ to fly. Watch the fuel gauge.',
          () => p.jet && p.fuel < 80,
          'Space',
        ),
        task(
          'Land to refuel',
          'Release {jump} and land. Stay grounded until fuel reaches 100%.',
          'Release ↑ and land. Wait for 100% fuel.',
          () => p.fuel === 100 && !p.jetLocked,
        ),
        task(
          'Do the Heartbeat',
          'Stand still, release aim and press {dance}. Dance for two seconds. Move to stop.',
          'Stand still, turn off zoom and tap ♫. Dance for two seconds. Move to stop.',
          () => p.dance > 1.8,
          'KeyB',
        ),
      ]
    }
    case 'duel': {
      place(p, pt(0, 0, 6), 0, -0.035)
      const mochi = s.players[1]
      mochi.bot = false
      mochi.immune = 0
      place(mochi, pt(2.4, 0, -6), Math.PI)
      applyHit(p, 40)
      return [
        task(
          'Watch the blue bar',
          'Your shield took a bump. Watch it refill. Mochi won’t fire back.',
          'Watch your shield refill after a few seconds without damage. Mochi won’t fire back.',
          () => p.shield === maxShield,
        ),
        task(
          'Try both views',
          'Press {camera} to switch between gloves and chase camera. Switch back anytime.',
          'Tap the eye icon to switch cameras. Tap again to switch back.',
          () => !p.first,
          'KeyV',
        ),
        task(
          'Get a closer look',
          'Hold {aim} or press {toggleZoom} to zoom. Getting hit breaks zoom.',
          'Tap the magnifier to zoom. Getting hit breaks zoom.',
          () => p.zoom,
          'KeyZ',
        ),
        {
          ...task(
            'Tag Mochi',
            'Click the arena to aim with the mouse, or use the arrow keys. Aim for orange and fire with {fire}.',
            'Swipe to aim at Mochi. When the reticle turns orange, tap the crosshair to fire.',
            () => mochi.shield < maxShield || p.kos > 0,
            'KeyJ',
          ),
          target: () => ({ at: mochi.p, label: 'Mochi' }),
        },
        {
          ...task(
            'Score a knockout',
            'Nice hit! Hold {fire}. Empty the blue shield, then the red health bar for a KO.',
            'Nice hit! Hold the crosshair. Empty the blue shield and red health bar for a KO.',
            () => p.kos > 0,
            'KeyJ',
          ),
          target: () => ({ at: mochi.p, label: 'Mochi' }),
        },
      ]
    }
    case 'kit': {
      const pad = s.pads.find((d) => d.kind === 'sword')!
      place(p, pt(0, 0, 6))
      p.slots[0].ammo = 12
      // Keep the lesson grenade from blasting the sword off its stand.
      for (const pickup of s.pads) pickup.wait = Infinity
      return [
        task(
          'Top up your gear',
          'Press {reload} to reload the Carbine. Wait for all 24 shots. {swap} switches back if needed.',
          'Tap the circular arrow to reload the Carbine. Wait for all 24 shots.',
          () => p.slots[0].ammo === gear.pulse.size,
          'KeyR',
        ),
        task(
          'Switch slots',
          'Press {swap} to swap gear. The Pip fires once per tap.',
          'Tap the two arrows to swap gear. The Pip fires once per tap.',
          () => p.slot === 1 && !p.swapTime,
          'KeyQ',
        ),
        task(
          'Pick a sticky',
          'Press {changeBomb} to switch from Bounce to Sticky. Check the grenade icon.',
          'Tap B on the utility row to switch from Bounce to Sticky (S).',
          () => p.bomb === 'jelly',
          'KeyH',
        ),
        task(
          'Send it swimming',
          'Press {grenade} to throw a Sticky. Use {changeBomb} if you need to reselect it. Stay clear!',
          'Select S for Sticky, then tap the bomb to throw. Stay clear!',
          () => p.throwTime > 0 && p.bombs.jelly === 0,
          'KeyG',
        ),
        task(
          'Try a quick strike',
          'Press {melee} for a close-range strike. It even works on empty.',
          'Tap the crossed swords for a quick strike. It even works on empty.',
          () => p.meleeTime > 0,
          'KeyC',
        ),
        go(
          task(
            'Claim the Nova Sword',
            'Walk to the center and press {use} to replace your active gear.',
            'Walk to the center and tap Take Nova Sword.',
            () => p.slots.some((slot) => slot.kind === 'sword'),
            'KeyE',
          ),
          pad.p,
          'Nova',
        ),
      ]
    }
    case 'zone': {
      place(p, pt(0, 0, 12))
      return [
        go(
          task(
            'Claim the center',
            'Move into the circle. Stay low and keep rivals outside to score.',
            'Walk into the circle. Stay low and keep rivals outside to score.',
            () => s.owner === p.id,
            'move',
          ),
          pt(),
          'Zone',
        ),
        go(
          task(
            'Bank 3 points',
            'Stay alone in the zone for 3 seconds total. Flying too high stops scoring.',
            'Stay alone in the zone for 3 seconds total. Stay below 3 m.',
            () => p.score >= 3,
          ),
          pt(),
          'Zone',
        ),
      ]
    }
    case 'flags': {
      const blue = s.ctf!.flags[1]
      place(p, add(blue.home, pt(0, 0, 10)))
      return [
        task(
          'Steal Blue’s flag',
          'You’re Red. Follow Steal and run through the blue flag to grab it.',
          'You’re Red. Follow Steal and run through the blue flag.',
          () => blue.carrier === 0,
          'move',
        ),
        task(
          'Run back to Red',
          'Turn around or back up with {back}. Follow Home to your red stand. Your own flag must be there.',
          'Swipe to turn around. Follow Home to your red stand. Your own flag must be there.',
          () => p.score > 0,
          'move',
        ),
      ]
    }
    case 'crab': {
      const sites = valleySites(s.radius)
      const sky = sites.sky[0]
      place(p, sky.foot, Math.PI, -0.3)
      return [
        go(
          task(
            'Launch to the island',
            'Press {use} on the sky port. Flag carriers must stay below.',
            'Tap Launch to sky island on the sky port.',
            () => p.p.y >= sky.deck.y,
            'KeyE',
          ),
          sky.foot,
          'Sky port',
        ),
        go(
          task(
            'Find the golden crab',
            'Walk up to the golden crab to pocket it. The green pad refills supplies.',
            'Move to the golden crab to pocket it. The green pad refills supplies.',
            () => !!(s.valley!.passports[0].found & 1),
            'move',
          ),
          sites.crabs[0],
          'Crab',
        ),
        go(
          task(
            'Back to the valley',
            'Stand on the cyan pad and press {use} to return to the valley.',
            'Stand on the cyan pad and tap Return to valley.',
            () => p.warp > 0 && p.p.y < 5,
            'KeyE',
          ),
          sky.back,
          'Return',
        ),
      ]
    }
    case 'invasion': {
      const saucer = s.valley!.wave[0]
      place(p, add(saucer.p, pt(0, -saucer.p.y, 18)), 0, 0.5)
      // Let the first saucer hover while the player learns to aim up.
      saucer.back = saucer.burst = Infinity
      return [
        {
          ...task(
            'Defend Sunspire',
            'Aim up at the silver saucer and hold {fire}. Down one to earn your patch.',
            'Swipe down to look up at the saucer. Hold the crosshair to down one.',
            () => p.score > 0,
            'KeyJ',
          ),
          target: () => ({ at: saucer.p, label: 'Saucer' }),
        },
      ]
    }
    case 'final': {
      // Start along the outer swim lane, away from the central sword pickup.
      place(p, pt(4, 0, 9), 0, -0.03)
      place(s.players[1], pt(4, 0, -9), Math.PI)
      return [
        {
          ...task(
            'Score one KO',
            'Mochi fires back! Track the red dot, aim and fire. Hold Tab for scores. Respawn and retry as often as you like.',
            'Mochi fires back! Follow the red dot, swipe to aim and hold the crosshair. You have unlimited retries.',
            () => p.kos > 0,
            'KeyJ',
          ),
          target: () => ({ at: s.players[1].p, label: 'Mochi' }),
        },
      ]
    }
    case 'buggy':
    case 'plane':
    case 'mech':
    case 'skimmer': {
      return drivingTasks(s, mission.id)
    }
  }
}

function boardTask(v: Vehicle, p: Pilot, s: State): Task {
  const name = rides[v.kind].name
  return {
    ...task(
      'Board the ' + name,
      'Walk up and press {use} when the boarding prompt appears.',
      'Walk up and tap the boarding prompt.',
      () => s.vehicles[p.ride] === v,
      'KeyE',
    ),
    target: () => ({ at: v.p, label: name }),
  }
}
function drivingTasks(s: State, kind: Ride): Task[] {
  const p = s.players[0]
  const v = s.vehicles[0]
  place(p, add(v.home, pt(0, 0, 3.55)), 0, -0.21)
  const board = boardTask(v, p, s)
  const exit = {
    dismount: true,
    ...task(
      'Hop out',
      'Press {use} to exit. You can board again at any time.',
      'Tap Exit vehicle to dismount.',
      () => p.ride < 0,
      'KeyE',
    ),
  }
  switch (kind) {
    case 'buggy': {
      return [
        board,
        task(
          'Roll out',
          'Hold {forward} to drive. Look to steer, use {left}/{right} to turn and {back} to reverse.',
          'Push the stick forward to drive. Look to steer and pull back to reverse.',
          () => len(sub(v.p, v.home)) > 3,
          'move',
        ),
        task(
          'Boost down the lane',
          'Hold {forward} + {dash}. Use {jump} as a handbrake in turns.',
          'Push forward and hold the chevrons. Tap Brake to slide in turns.',
          () => v.boost,
          'ShiftLeft',
        ),
        task(
          'Take the rear seat',
          'Press {seat} to switch seats. Your gunner can aim while a friend drives.',
          'Tap Switch to Gunner. You can aim while a friend drives.',
          () => p.seat === 'gunner',
          'KeyQ',
        ),
        exit,
      ]
    }
    case 'skimmer': {
      return [
        board,
        task(
          'Surf sideways',
          'Hold {left} or {right} to strafe. You can still look around with the mouse.',
          'Push the stick sideways to strafe while swiping to aim.',
          () => Math.abs(v.v.x * Math.cos(p.yaw) + v.v.z * Math.sin(p.yaw)) > 4,
          'move',
        ),
        task(
          'Test the pulse',
          'Release boost and press {fire}. Watch the heat bar rise.',
          'Release boost and tap the crosshair. Watch the heat bar rise.',
          () => v.heat > 0,
          'KeyJ',
        ),
        exit,
      ]
    }
    case 'plane': {
      return [
        board,
        task(
          'Climb above the runway',
          'Hold {jump} to climb 8 m. Let go to hover. Use {movement} to move.',
          'Hold ↑ to rise 8 m. Release to hover. Use the stick to move.',
          () => v.airframe!.clearance >= 8,
          'Space',
        ),
        task(
          'Do a barrel roll',
          'Press {roll} in open air. Hold {left} to roll left. Leave space above and below.',
          'Tap Roll in open air. Steer left to roll left. Leave space above and below.',
          () => v.airframe!.rollCooldown > 0,
          'KeyQ',
        ),
        task(
          'Launch a rocket',
          'Release boost and press {rocket}. {fire} fires pulses.',
          'Release boost and tap the rocket. The crosshair fires pulses.',
          () => v.rocketCooldown > 0,
          'Rocket',
        ),
        task(
          'Start your descent',
          'Hold {descend} to descend. The craft settles when you exit with {use}.',
          'Hold ↓ to descend. The craft settles when you exit.',
          () => v.v.y < -2,
          'KeyC',
        ),
      ]
    }
    case 'mech': {
      return [
        board,
        task(
          'Swing Dawnstar',
          'Press {fire} to swing Crownwing’s greatsword. Hold for the Cyclone finisher.',
          'Tap the crosshair to swing Dawnstar. Hold for the Cyclone finisher.',
          () => v.mech!.swing > 0,
          'KeyJ',
        ),
        task(
          'Spread your wings',
          'Hold {jump} to leap, then glide. Watch the heat bar.',
          'Hold ↑ to leap, then glide. Watch the heat bar.',
          () => v.mech!.clearance > 4,
          'Space',
        ),
        task(
          'Make an entrance',
          'Press {dive} while airborne to dive. Jump again if you land first.',
          'Tap Dive while airborne. Jump again if you land first.',
          () => v.mech!.impact,
          'KeyC',
        ),
      ]
    }
  }
}

const backToCarbine = task(
  'Find your Carbine',
  'Press {swap} to switch back to the Carbine before reloading.',
  'Tap the two arrows to switch back to the Carbine.',
  () => false,
  'KeyQ',
)
const backToDriver = task(
  'Take the wheel',
  'Press {seat} to return to the driver seat.',
  'Tap Switch to Driver.',
  () => false,
  'KeyQ',
)

// Only local tutorial matches create a course. Test accepted actions after every
// simulation tick, including one-tick events that could vanish between frames.
export class Course {
  readonly tasks: Task[]
  index = 0
  constructor(
    readonly mission: Mission,
    private readonly state: State,
  ) {
    // Keep only the practice ride so stepping out never selects a neighbor.
    delete state.supplies
    state.vehicles = state.vehicles.filter((v) => v.kind === mission.id).slice(0, 1)
    if (mission.id !== 'duel' && mission.id !== 'final') state.players.splice(1)
    this.tasks = lessonTasks(state, mission)
    if (mission.map === pool)
      for (const { p } of state.players) p.y = basinFloor(basinShape, p.x, p.z)
  }
  get complete() {
    return this.index === this.tasks.length
  }
  get current() {
    const { state } = this
    const p = state.players[0]
    if (this.complete) return undefined
    const step = this.tasks[this.index]
    if (this.mission.id === 'kit' && this.index === 0 && p.slot === 1) return backToCarbine
    if (this.index && !step.dismount && state.vehicles.length > 0 && p.ride < 0)
      return this.tasks[0]
    if (this.mission.id === 'buggy' && p.seat !== 'driver' && this.index < 3) {
      return backToDriver
    }
    if (this.mission.id === 'crab' && this.index && p.p.y < 20 && !p.warp) return this.tasks[0]
    return step
  }
  advance() {
    const s = this.state
    // Bots use the countdown to track reaction time. Keep it moving even
    // when the lesson lasts longer than a match. Only a task ends practice.
    if (s.time < 1) s.time = 180
    s.winner = -1
    const p = s.players[0]
    if (p.dead || this.complete) return
    // Keep retries available even after experimenting before the prompt.
    if (this.mission.id === 'kit' && !p.throwTime) p.bombs.jelly = 1
    if (this.mission.id === 'kit' && this.index === 5 && s.orbs.length === 0)
      for (const pickup of s.pads) if (pickup.wait === Infinity) pickup.wait = 0
    for (const [index, slot] of p.slots.entries())
      if (index !== p.vacant) slot.reserve = gear[slot.kind].reserve
    const current = this.current
    if (!current || current !== this.tasks[this.index] || !current.passed()) return
    this.index++
  }
}
