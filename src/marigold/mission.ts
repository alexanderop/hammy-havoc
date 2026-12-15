import { Receiver, stations } from './receiver'
import { clamp } from '../arena'

export type Place = { x: number; z: number }
export const pip = { x: 0, z: 36 }
export const garage = { x: -26, z: 36 }
export const parking = { x: -26, z: -29 }
export const chick = { x: 14, z: -32 }
export const nest = { x: 32, z: -24 }
export const launch = { x: 4, z: -31 }
export const beacon = { x: 4, z: -72 }
export const gates = [-47, -55, -63]
export const postcards = [
  {
    x: 19,
    z: 34,
    title: 'The first ferry',
    story: 'Pip took his first flying lesson here. The ferry still has a dent.',
  },
  {
    x: -40,
    z: -24,
    title: 'Market day',
    story: 'Bramble buys six sunrise buns every morning. Only five ever reach the nest.',
  },
  {
    x: 39,
    z: -33,
    title: 'Local legend',
    story: 'A sign on the crate reads “Keep all airlocks out of reach of Major Chomp.”',
  },
]
export const objectives = [
  {
    ...pip,
    title: 'Meet Pip on the terrace',
    action: 'Talk to Pip',
    speaker: 'Pip',
    clip: 'greeting',
    line: 'Morning, superstar! You’re late. Again. I’m outside.',
  },
  {
    ...garage,
    title: 'Borrow Pip’s buggy',
    action: 'Board buggy',
    speaker: 'Pip',
    clip: 'wheels',
    line: 'Six hatchlings went to market. Five came back. Take my wheels!',
  },
  {
    ...parking,
    title: 'Drive over the harbour bridge',
    action: 'Park and get out',
    speaker: 'Pip',
    clip: 'bridge',
    line: 'Straight over the bridge. Park on the gold circle. Mind the paint!',
  },
  {
    ...chick,
    title: 'Find the missing hatchling',
    action: 'Offer a sunrise bun',
    speaker: 'Market keeper',
    clip: 'breakfast',
    line: 'Something green just ran off with my breakfast. Try the striped stalls!',
  },
  {
    ...nest,
    title: 'Lead the hatchling back to Chomp',
    action: 'Reunite the herd',
    speaker: 'Pip',
    clip: 'bun',
    line: 'He likes you! Walk him back to the others by the water.',
  },
  {
    ...launch,
    title: 'Report to the flight deck',
    action: 'Start flight training',
    speaker: 'Bramble',
    clip: 'deck',
    line: 'Six little heads. Good work, Ranger. Let’s see you fly!',
  },
  ...gates.map((z, i) => ({
    x: 4,
    z,
    title: 'Fly through the rings · ' + (i + 1) + '/3',
    action: '',
    speaker: 'Bramble',
    clip: ['jets', 'steady', 'last'][i],
    line: ['Jets on! Push forward!', 'Steady!', 'One more!'][i],
  })),
  {
    ...beacon,
    title: 'Check in at the lighthouse',
    action: 'Tune the beacon',
    speaker: 'Bramble',
    clip: 'beacon',
    line: 'Nicely flown. Tune the beacon for the morning roll call.',
  },
]
export const warning = {
  clip: 'warning',
  speaker: 'Bramble',
  line: 'Ranger! Get off that frequency! Do you hear me?',
}
export const cloud = { clip: 'cloud', speaker: 'Pip', line: 'Ranger… that’s no cloud.' }
export const finale = objectives.length
export const flight = finale - gates.length - 1
export const distance = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z)

// Both scenery and movement use the same quay edges and building footprints.
export const quays = [
  { x: 0, z: 44, w: 94, d: 30 },
  { x: -26, z: 5, w: 12, d: 52 },
  { x: 0, z: -30, w: 94, d: 24 },
  { x: 4, z: -76, w: 24, d: 18 },
]
export const houses = [
  ...[-41, -31, -21, -11, 11, 21, 31, 41].map((x, i) => ({
    x,
    z: 52,
    w: 9,
    d: 10,
    h: 7 + ((i * 7) % 5) * 1.6,
  })),
  ...[-41, -31, -21, -11, 22, 32, 42].map((x, i) => ({
    x,
    z: -39,
    w: 9,
    d: 6,
    h: 6 + ((i * 3) % 5) * 1.9,
  })),
]
export const stalls = [-16, -8, 0, 9, 19, 27].map((x) => ({ x, z: -34, w: 5, d: 2 }))
export const furniture = [
  ...[-1, 1].map((k) => ({ x: k * 5, z: 50, w: 0.45, d: 12 })),
  ...[-1, 1].map((k) => ({ x: k * 3.65, z: 50, w: 2.1, d: 5 })),
  { x: 0, z: 56, w: 10, d: 0.5 },
]
export const palms = [-43, -34, -16, -10, 10, 17, 29, 44].flatMap((x) =>
  [30, -19].map((z) => ({ x, z, w: 2, d: 2 })),
)
export const locals = [pip, { x: 19, z: -33 }, { x: -36, z: 38 }]
export const cargo = [-39, -9, 12, 24, 41].flatMap((x) =>
  [-19.2, 30.4].map((z) => ({ x, z, w: 1.75, d: 1.42 })),
)
const obstacles = [
  ...palms,
  ...cargo,
  ...locals.map((p) => ({ ...p, w: 1.55, d: 1.55 })),
  ...houses,
  ...stalls,
  ...furniture,
  { x: 4, z: -79, w: 7, d: 7 },
  { x: 37, z: -25, w: 5, d: 6 },
]
export function ground(x: number, z: number) {
  return quays.some((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2)
}
export function clear(x: number, z: number, r = 0.52) {
  return obstacles.every((b) => Math.abs(x - b.x) > b.w / 2 + r || Math.abs(z - b.z) > b.d / 2 + r)
}
export type Controls = {
  forward: number
  side: number
  turn: number
  jet: boolean
  sprint: boolean
}
export class Morning {
  x = 0
  z = 49
  y = 0
  yaw = 0
  pitch = -0.05
  speed = 0
  time = 0
  elapsed = 0
  follower = { ...chick }
  trail: Place[] = []
  cards = 0
  notice = ''
  until = 0
  stage = 0
  receiver: Receiver | undefined
  private spawn() {
    const point = [
      undefined,
      { x: -2, z: 38 },
      garage,
      { x: parking.x + 3, z: parking.z },
      { x: 14, z: -30 },
      { x: 30, z: -26 },
      launch,
    ][this.stage]
    if (point) {
      this.x = point.x
      this.z = point.z
      this.speed = 0
      this.faceGoal()
    }
  }
  constructor(checkpoint = 0, cards = 0) {
    this.cards = cards
    this.stage = checkpoint >= flight ? flight : checkpoint
    this.spawn()
  }
  get cardCount() {
    return postcards.filter((_, i) => (this.cards & (1 << i)) !== 0).length
  }
  get driving() {
    return this.stage === 2
  }
  get flying() {
    return this.stage >= flight && this.stage < finale
  }
  get goal() {
    return objectives[Math.min(this.stage, finale - 1)]
  }
  get dialogue() {
    if (this.stage === finale) {
      if (this.elapsed < 3) return warning
      if (this.elapsed >= 6) return cloud
      return undefined
    }
    if (this.receiver) return this.receiver.response ? this.receiver.station : undefined
    return this.goal
  }
  get nearbyCard() {
    return postcards.findIndex((c, i) => !(this.cards & (1 << i)) && distance(this, c) < 3)
  }
  get prompt() {
    if (this.stage >= finale) return ''
    if (this.receiver)
      return this.receiver.response
        ? this.receiver.index === stations.length - 1
          ? 'Look up'
          : 'Next station'
        : 'Receive'
    if (!this.driving && this.nearbyCard >= 0) return 'Read postcard'
    return distance(this, this.goal) < (this.driving ? 5 : 3.4) ? this.goal.action : ''
  }
  faceGoal() {
    this.yaw = Math.atan2(this.goal.x - this.x, this.z - this.goal.z)
    this.pitch = -0.07
  }
  show(text: string) {
    this.notice = text
    this.until = this.time + 5
  }
  private advance() {
    this.stage++
    this.elapsed = 0
    this.until = 0
    if (this.stage === 2 || this.stage === 3 || this.stage === flight) this.spawn()
  }
  interact() {
    if (!this.prompt) return
    const i = this.nearbyCard
    if (i >= 0 && !this.driving) {
      this.cards |= 1 << i
      this.show(postcards[i].title + ' • ' + postcards[i].story)
      return
    }
    if (this.stage === finale - 1) {
      if (!this.receiver) {
        this.receiver = new Receiver()
        this.elapsed = 0
        this.y = 0
        this.speed = 0
        return
      }
      if (!this.receiver.answer()) return
      this.receiver = undefined
    }
    if (this.stage === 4 && distance(this.follower, nest) > 5.5) {
      this.show('Wait for the little one to catch up.')
      return
    }
    this.advance()
  }
  private follow(dt: number) {
    const trail = this.trail
    if (distance(trail.at(-1) ?? this.follower, this) > 0.42) trail.push({ x: this.x, z: this.z })
    let step = dt * 10
    while (
      trail.length > 0 &&
      step > 0 &&
      (distance(this, this.follower) > 1.65 || trail.length > 5)
    ) {
      const next = trail[0]
      const gap = distance(next, this.follower)
      if (gap <= step) {
        this.follower = next
        trail.shift()
        step -= gap
      } else {
        this.follower.x += ((next.x - this.follower.x) * step) / gap
        this.follower.z += ((next.z - this.follower.z) * step) / gap
        break
      }
    }
  }
  tick(dt: number, c: Controls) {
    this.elapsed += dt
    this.time += dt
    if (this.stage >= finale || this.receiver) return
    this.yaw += dt * (c.turn * 1.95 + (this.driving ? c.side * 1.6 : 0))
    let forward = c.forward,
      side = c.side
    if (this.driving) {
      // Ease into the marked bay so the exit prompt stays available at full throttle.
      const speedLimit = forward > 0 ? clamp((distance(this, parking) - 1) * 1.5, 0, 16) : 16
      this.speed += (forward * speedLimit - this.speed) * (1 - Math.exp(-dt * 7))
      forward = this.speed
      side = 0
    } else {
      const rate = (this.flying ? 7 : c.sprint ? 9 : 5.6) / Math.max(1, Math.hypot(forward, side))
      forward *= rate
      side *= rate
      this.speed = Math.hypot(forward, side)
    }
    const dx = dt * (Math.sin(this.yaw) * forward + Math.cos(this.yaw) * side)
    const dz = dt * (-Math.cos(this.yaw) * forward + Math.sin(this.yaw) * side)
    if (this.flying) {
      this.y = clamp(this.y + dt * (c.jet ? 5 : -3.6), 0, 5.5)
    }
    const canMove = (x: number, z: number) => {
      const r = this.driving ? 1.7 : 0.52
      if (!clear(x, z, r)) return false
      if (!this.driving) {
        const parked = this.stage < 2 ? garage : parking
        if (Math.abs(x - parked.x) < 1.9 && Math.abs(z - parked.z) < 2.65) return false
      }
      if (this.flying && z < -41 && z > -68 && Math.abs(x - 4) < 11) return true
      return (
        ground(x - r, z - r) && ground(x + r, z + r) && ground(x - r, z + r) && ground(x + r, z - r)
      )
    }
    if (canMove(this.x + dx, this.z)) this.x += dx
    if (canMove(this.x, this.z + dz)) this.z += dz
    if (this.stage === 4) this.follow(dt)
    if (!this.flying) return
    if (this.y === 0 && !ground(this.x, this.z)) {
      this.stage = flight
      this.x = launch.x
      this.z = launch.z
      this.faceGoal()
      this.show('Tether engaged. Hold the jetpack before crossing the water.')
    } else if (this.stage < finale - 1 && this.y >= 2.6 && distance(this, this.goal) < 2.95) {
      this.advance()
    }
  }
}
