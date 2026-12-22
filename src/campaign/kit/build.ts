import { pt, type Block, type Pad, type Point } from '../../arena.ts'
import { gear, type Weapon } from '../../equipment.ts'
import type { ArenaDefinition } from '../../maps/definition.ts'
import { canopy } from '../../maps/canopy/definition.ts'
import { compileArena } from '../../maps/compiler.ts'
import { frostline } from '../../maps/frostline/definition.ts'
import { stormhold } from '../../maps/stormhold/definition.ts'
import { switchyard } from '../../maps/switchyard/definition.ts'
import { GroundNavigation } from '../../navigation.ts'
import { rangerFit } from '../../rangerFit.ts'
import { clearSpot, rides } from '../../vehicles.ts'
import { breeds, isBrood, type Entrance } from '../alien.ts'
import type { Line } from '../cast.ts'
import { gateId, gateName, missionGates, rubbleName } from '../gates.ts'
import {
  missionPlayers,
  missionStarts,
  reopen,
  squadsOf,
  type Branch,
  type Item,
  type Member,
  type Mission,
  type Noise,
  type Objective,
  type Prop,
  type Scene,
  type Squad,
  type Task,
  type Zone,
} from '../mission.ts'
import {
  arrange,
  isStacked,
  readDrawing,
  tile,
  tileOf,
  type Drawing,
  type Look,
  type Plot,
  type Way,
} from './drawing.ts'
import { clear, say, type PropPlan, type Step, type Story } from './story.ts'

type Rect = { col: number; row: number; w: number; h: number }
/** The way to look when home lies in this direction and trouble comes from the other one. */
const watching: Record<Way, number> = {
  north: Math.PI,
  south: 0,
  east: -Math.PI / 2,
  west: Math.PI / 2,
}
const sides = [
  { col: 0, row: 1, yaw: Math.PI },
  { col: 1, row: 0, yaw: Math.PI / 2 },
  { col: 0, row: -1, yaw: 0 },
  { col: -1, row: 0, yaw: -Math.PI / 2 },
]
/** Walls are this tall everywhere, so no jetpack gets over them. */
const wallHeight = 8
/**
 * From the ceiling down to the feet of whoever hangs out of a vent. A body that reaches into the roof
 * would be pushed out of the room, so this is a full pilot and a little more.
 */
const ventDrop = rangerFit.height + 0.06
/** Seconds between two bodies out of the same hole. */
const turnTaking = 0.55
const towerHeight = 4
const platformHeight = 1.65
/** A look.ts under maps or campaign/looks, and the picture on the mission board. */
const cards: Record<Look, Pick<ArenaDefinition, 'look' | 'accent' | 'preview' | 'backdrop'>> = {
  desert: { look: 'ember', accent: '#ffc850', preview: 'map1.webp', backdrop: 'map1.webp' },
  isles: { look: 'skyfall', accent: '#ffa331', preview: 'map0.webp', backdrop: 'isles.webp' },
  neon: { look: 'neon', accent: '#38faff', preview: 'map2.webp', backdrop: 'map2.webp' },
  frost: { ...card(frostline), look: 'frost' },
  storm: { ...card(stormhold), look: 'storm' },
  forest: { ...card(canopy), look: 'forest' },
  freight: { ...card(switchyard), look: 'freight' },
  shore: { look: 'shore', accent: '#ffcb66', preview: 'map0.webp', backdrop: 'isles.webp' },
}
/** What a collected mark looks like. A name with `cell` in it is a power cell. */
const itemOf = (place: string): Item => (place.includes('cell') ? 'cell' : 'core')
function card({ look, accent, preview, backdrop }: ArenaDefinition) {
  return { look, accent, preview, backdrop }
}
/** Cliffs and pillars are natural stone here, and buildings everywhere else. */
const rocky: ReadonlySet<Look> = new Set<Look>(['desert', 'storm', 'shore'])
/** Cargo comes from the wreck, even outside. */
const wrecked: ReadonlySet<Look> = new Set<Look>(['shore'])
const isWeapon = (name: string): name is Weapon => Object.hasOwn(gear, name)

/** Stands for a wall inside a room. Never appears in a map file. */
const indoors = '\u0001'
const column = '\u0002'

/** Joins equal tiles into as few boxes as possible. */
function boxes(grid: readonly string[], symbol: string) {
  const taken = new Set<string>()
  const free = (col: number, row: number) =>
    grid[row]?.[col] === symbol && !taken.has(col + ',' + row)
  const found: Rect[] = []
  for (const [row, cells] of grid.entries())
    for (let col = 0; col < cells.length; col++) {
      if (!free(col, row)) continue
      let w = 1
      while (free(col + w, row)) w++
      let h = 1
      while (Array.from({ length: w }, (_, i) => free(col + i, row + h)).every(Boolean)) h++
      for (let y = row; y < row + h; y++) for (let x = col; x < col + w; x++) taken.add(x + ',' + y)
      found.push({ col, row, w, h })
    }
  return found
}

/** The drawing with everything measured in metres. */
function survey(drawing: Drawing) {
  const { plots: areas, width, height, grid, problems, owner } = arrange(drawing)
  const x = (col: number) => (col - (width - 1) / 2) * tile
  const z = (row: number) => (row - (height - 1) / 2) * tile
  const find = (symbol: string, area?: Plot) => {
    const spots: Point[] = []
    for (const [row, cells] of (area?.rows ?? grid).entries())
      for (const [col, cell] of Array.from(cells).entries())
        if (cell === symbol) spots.push(pt(x(col + (area?.col ?? 0)), 0, z(row + (area?.row ?? 0))))
    return spots
  }
  const rect = ({ col, row, w, h }: Rect) => ({
    x: x(col + (w - 1) / 2),
    z: z(row + (h - 1) / 2),
    w: w * tile,
    d: h * tile,
  })
  const at = ({ x: east, z: down }: Point) => ({
    col: Math.round(east / tile + (width - 1) / 2),
    row: Math.round(down / tile + (height - 1) / 2),
  })
  // The reusable scenery is square. Cliffs fill whatever the drawing leaves over.
  const radius = Math.max(width, height, 12) * (tile / 2)
  return { grid, width, height, radius, areas, find, rect, at, problems, owner }
}
type Survey = ReturnType<typeof survey>

const degree = Math.PI / 180
/** Where the props of a story stand, and what is solid about them. */
function dress(plans: readonly PropPlan[], { areas, rect }: Survey, problems: string[]) {
  const props: Prop[] = []
  const blocks: Block[] = []
  for (const {
    model,
    area: name,
    col,
    row,
    y = 0,
    turn = 0,
    tilt = 0,
    scale = 1,
    ...rest
  } of plans) {
    const area = areas.find((entry) => entry.name === name)
    if (!area) {
      problems.push('No area called ' + name + ' for a ' + model)
      continue
    }
    const { solid, above, act } = rest
    if (solid && act) problems.push('A ' + model + ' cannot turn solid in the middle of the story')
    const { x, z } = rect({ col: area.col + col, row: area.row + row, w: 1, h: 1 })
    const pose = { turn: turn * degree, tilt: tilt * degree, scale }
    props.push({ model, at: pt(x, y, z), ...pose, ...(act && { act }) })
    if (!solid) continue
    const [w, d, h] = solid
    blocks.push({ x, z, w, d, h: h + (above ?? 0), kind: 'prop', ...(above && { bottom: above }) })
  }
  return { props, blocks }
}

function terrain(drawing: Drawing, plan: Survey) {
  const { grid, radius, width, height, areas, rect, find, owner } = plan
  const blocks: Block[] = []
  const rock = rocky.has(drawing.look) ? { kind: 'rock' as const } : {}
  const rim = drawing.outside === 'sea' ? { kind: 'sea' as const } : rock
  // Walls under a roof belong to the room, so they are built like the rest of it.
  const inner = grid.map((line, row) =>
    Array.from(line, (symbol, col) => {
      if (!owner.get(col + ',' + row)?.roof) return symbol
      return symbol === '#' ? indoors : symbol === 'I' ? column : symbol
    }).join(''),
  )
  /** On board, and on a shore full of wreckage, cargo comes from the ship. */
  const cargo = (
    symbol: string,
    h: number,
    inset: number,
    kind: 'crate' | 'freight' | 'barrier',
  ) => {
    for (const box of boxes(inner, symbol)) {
      const { x, z, w, d } = rect(box)
      const aboard = wrecked.has(drawing.look) || owner.get(box.col + ',' + box.row)?.roof
      blocks.push({
        x,
        z,
        w: w - inset * 2,
        d: d - inset * 2,
        h,
        ...(aboard && { kind }),
      })
    }
  }
  const solid = (symbol: string, h: number, inset = 0, natural = false) => {
    for (const box of boxes(inner, symbol)) {
      const { x, z, w, d } = rect(box)
      blocks.push({ x, z, w: w - inset * 2, d: d - inset * 2, h, ...(natural && rock) })
    }
  }
  const side = radius - (width * tile) / 2,
    end = radius - (height * tile) / 2
  for (const sign of [-1, 1]) {
    if (side > 0.1)
      blocks.push({ x: sign * (radius - side / 2), z: 0, w: side, d: radius * 2, h: 8, ...rim })
    if (end > 0.1)
      blocks.push({ x: 0, z: sign * (radius - end / 2), w: width * tile, d: end, h: 8, ...rim })
  }
  for (const box of boxes(inner, '#')) blocks.push({ ...rect(box), h: wallHeight, ...rock })
  for (const box of boxes(inner, indoors))
    blocks.push({ ...rect(box), h: wallHeight, kind: 'bulkhead' })
  for (const box of boxes(inner, column)) {
    const { x, z, w, d } = rect(box)
    blocks.push({ x, z, w: w - 0.2, d: d - 0.2, h: wallHeight, kind: 'bulkhead' })
  }
  for (const box of boxes(grid, '~')) blocks.push({ ...rect(box), h: wallHeight, kind: 'sea' })
  for (const box of boxes(grid, 'D')) blocks.push({ ...rect(box), h: wallHeight, kind: 'door' })
  for (const area of areas)
    if (area.roof)
      blocks.push({ ...rect(area), h: wallHeight + 0.4, bottom: area.roof, kind: 'roof' })
  solid('I', 4.6, 0.1, true)
  cargo('=', 2.9, 0.1, 'freight')
  cargo('o', 1.4, 0.15, 'crate')
  cargo('-', 1, 0.3, 'barrier')
  solid('+', platformHeight)
  for (const symbol of ['K', 'k'])
    for (const { x, z } of find(symbol)) blocks.push({ x, z, w: 3, d: 3, h: towerHeight, ...rock })
  for (const { x, z } of find('O')) blocks.push({ x, z, w: 3.2, d: 3.2, h: 1.1, kind: 'core' })
  for (const area of areas) {
    const doors = boxes(area.rows, 'X')
    for (const [part, door] of doors.entries())
      blocks.push({
        ...rect({ ...door, row: door.row + area.row, col: door.col + area.col }),
        h: area.roof ?? 5,
        kind: 'gate',
        id: gateId(area.name, part),
      })
    for (const [part, pile] of boxes(area.rows, 'x').entries())
      blocks.push({
        ...rect({ ...pile, row: pile.row + area.row, col: pile.col + area.col }),
        h: Math.min(5, area.roof ?? 5),
        kind: 'gate',
        id: gateId(rubbleName(area.name), part),
      })
  }
  for (const flight of boxes(grid, '/')) blocks.push(...stairs(grid, flight, rect(flight)))
  return blocks
}

/** Climbs towards whichever side has a platform. */
function stairs(grid: readonly string[], { col, row, w, h }: Rect, area: Zone) {
  const ways = [
    { x: 0, z: -1, cell: grid[row - 1]?.[col] },
    { x: 0, z: 1, cell: grid[row + h]?.[col] },
    { x: -1, z: 0, cell: grid[row]?.[col - 1] },
    { x: 1, z: 0, cell: grid[row]?.[col + w] },
  ]
  const up = ways.find(({ cell }) => cell === '+')
  if (!up) return []
  const count = 7
  const run = up.x ? area.w : area.d
  return Array.from({ length: count - 1 }, (_, i): Block => {
    const along = ((i + 0.5) / (count - 1) - 0.5) * run
    const deep = run / (count - 1)
    return {
      x: area.x + up.x * along,
      z: area.z + up.z * along,
      w: up.x ? deep : area.w,
      d: up.z ? deep : area.d,
      h: (platformHeight * (i + 1)) / count,
      kind: 'step',
    }
  })
}

/** A squad gives ground towards its own side, away from where the player comes in. */
function ground(area: Plot, { rect }: Survey): Squad['ground'] {
  const { x, z, w, d } = rect(area)
  const { back = 'north' } = area
  const upright = back === 'north' || back === 'south'
  const sign = back === 'north' || back === 'west' ? -1 : 1
  const long = upright ? d : w
  /** A strip across the area. Zero is the edge the squad retreats to. */
  const band = (from: number, to: number): Zone[] => {
    const middle = sign * (0.5 - (from + to) / 2) * long
    const deep = Math.max(tile, (to - from) * long - 1)
    return [
      upright
        ? { x, z: z + middle, w: w - tile, d: deep }
        : { x: x + middle, z, w: deep, d: d - tile },
    ]
  }
  return { forward: band(0.25, 0.75), fallback: band(0.1, 0.5), laststand: band(0, 0.35) }
}

/** Everyone drawn in an area who is there to be fought. */
function members(area: Plot, { find }: Survey) {
  const found: Member[] = []
  const facing = watching[area.back ?? 'north']
  for (const symbol of ['A', 'B', 'C', 's', 'z', 'K', 'n', 'u', 'i', 'f', '%']) {
    const alien = tileOf(symbol)?.alien
    if (!alien) continue
    for (const at of find(symbol, area))
      found.push({
        kind: alien.kind,
        at: { ...at, y: symbol === 'K' ? towerHeight : 0 },
        // Nobody on watch looks in quite the same direction.
        yaw: facing + Math.sin(at.x * 1.7 + at.z) * 0.5,
        ...(alien.asleep && { asleep: true }),
        ...(alien.meek && { meek: true }),
        ...(alien.body && { body: true }),
      })
  }
  return found
}

/** Holes that aliens can come out of, with the spot they land on. */
function entrances(area: Plot, { find, grid, at: tileAt }: Survey): Omit<Entrance, 'delay'>[] {
  const facing = watching[area.back ?? 'north']
  const vents = find('v', area).map((at) => ({
    way: 'vent' as const,
    at: { ...at, y: area.roof ? area.roof - ventDrop : 0 },
    yaw: facing,
  }))
  const doors = find('D', area).flatMap((at) => {
    const { col, row } = tileAt(at)
    const out = sides.find((side) => {
      const symbol = grid[row + side.row]?.[col + side.col]
      return symbol !== undefined && open.has(symbol)
    })
    if (!out) return []
    const step = pt(at.x + out.col * tile, 0, at.z + out.row * tile)
    return [{ way: 'door' as const, at: step, yaw: out.yaw }]
  })
  return [...vents, ...doors]
}
/** Tiles a body can stand on. */
const open = new Set(['.', 'v', '@', 'r', 'P', 's', 'z', 'A', 'B', 'C', 'n', 'u', 'i', 'f', '%'])

/** A buggy points down the longest clear stretch, so the player can just drive off. */
function parkedYaw(at: Point, { grid, at: tileAt }: Survey) {
  const { col, row } = tileAt(at)
  const run = (side: (typeof sides)[number]) => {
    let far = 1
    while (open.has(grid[row + side.row * far]?.[col + side.col * far] ?? '#')) far++
    return far
  }
  return [...sides].sort((a, b) => run(b) - run(a))[0].yaw
}

const spell = (name: string) => name.replaceAll('-', ' ')
function roll(crew: readonly Member[]) {
  const counts = new Map<string, number>()
  for (const { kind } of crew)
    counts.set(breeds[kind].name, (counts.get(breeds[kind].name) ?? 0) + 1)
  return [...counts].map(([name, n]) => n + ' ' + name + (n > 1 ? 's' : '')).join(', ')
}

/** On an open map the next goal can be anywhere, so a player who comes back should face it. */
const lookAhead = (from: Point, goal: DistributiveOmit<Objective, Shared>) => {
  const to = 'at' in goal ? goal.at : 'site' in goal ? goal.site?.at : undefined
  return to ? Math.atan2(to.x - from.x, from.z - to.z) : 0
}
/** Without a story the kit tells the simplest one: fight your way north. */
export function plainStory(drawing: Drawing, title: string): Story {
  const fights = drawing.areas
    .filter(({ rows }) => rows.some((row) => Array.from(row).some((cell) => tileOf(cell)?.alien)))
    .map(({ name }) => clear(name))
    .reverse()
  const script = fights.length > 0 ? fights : [say('mochi', 'Nothing here yet. Draw some aliens.')]
  return { title, chapter: 99, brief: 'A map without a story yet.', script }
}

/** Turns a drawing and a story into a mission, and lists everything wrong with them. */
export function buildMission(id: string, map: string, told?: Story) {
  const { drawing, problems } = readDrawing(map)
  const script = told ?? plainStory(drawing, id)
  const plan = survey(drawing)
  problems.push(...new Set(plan.problems))
  const dressing = dress(script.props ?? [], plan, problems)
  /** Nobody can be sent to a spot that a prop already fills. */
  const vacant = ({ x, z }: Point) =>
    dressing.blocks.every(
      (b) => b.bottom || Math.abs(x - b.x) > b.w / 2 + 1 || Math.abs(z - b.z) > b.d / 2 + 1,
    )
  const starts = plan.find('P')
  if (starts.length !== 1) problems.push('Draw exactly one player start (P)')
  const start = starts[0] ?? pt(0, 0, plan.radius - 3)

  const places = new Map<string, { at: Point; area: Plot }>()
  const pads: { kind: Pad['kind']; at: Point }[] = plan
    .find('r')
    .map((at) => ({ kind: 'refill', at }))
  for (const area of plan.areas)
    for (let digit = 1; digit < 10; digit++)
      for (const at of plan.find(String(digit), area)) {
        const meaning = drawing.marks[digit]
        if (!meaning)
          problems.push('Say what mark ' + digit + ' is, with a line like ' + digit + ': beacon')
        else if (isWeapon(meaning)) pads.push({ kind: meaning, at })
        else if (places.has(meaning)) problems.push('There are two places called ' + meaning)
        else places.set(meaning, { at, area })
      }

  const squads: Squad[] = []
  /** The squads `clear` means, per area. A refill replaces them. */
  const garrison = new Map<string, number[]>()
  // A wild brood is on nobody's side, so it needs a squad of its own.
  const enlist = (squad: Omit<Squad, 'members' | 'faction'>, drawn: readonly Member[]) => {
    const wild = drawing.brood === 'wild'
    const added: number[] = []
    for (const faction of ['pack', 'brood'] as const) {
      const crew = drawn.filter(({ kind }) => (wild && isBrood(kind)) === (faction === 'brood'))
      if (crew.length === 0) continue
      added.push(squads.length)
      squads.push({ ...squad, members: crew, ...(faction === 'brood' && { faction }) })
    }
    return added
  }
  for (const area of plan.areas) {
    const drawn = members(area, plan)
    const perches = [...plan.find('K', area), ...plan.find('k', area)]
    if (perches.length > 0 && area.roof && area.roof < towerHeight + 3)
      problems.push('The roof of ' + area.name + ' is too low for a tower')
    const post = {
      ground: ground(area, plan),
      zone: plan.rect(area),
      ...(perches.length > 0 && { perches: perches.map((at) => ({ ...at, y: towerHeight })) }),
    }
    const fighters = drawn.filter(({ meek, body }) => !meek && !body)
    if (fighters.length > 0) garrison.set(area.name, enlist(post, fighters))
    // Bystanders never count as beaten or not, so they stay out of every goal.
    for (const extras of [drawn.filter(({ meek }) => meek), drawn.filter(({ body }) => body)])
      if (extras.length > 0) enlist(post, extras)
  }

  const recruits = (aliens: string, where: string, landing = true) =>
    Array.from(aliens.replaceAll(/\s/g, '')).flatMap((symbol) => {
      const alien = tileOf(symbol)?.alien
      const fits = alien && alien.kind !== 'stalker' && !(landing && (alien.meek || alien.body))
      if (fits) return [alien]
      problems.push('Nothing called ' + symbol + ' can drop at ' + where)
      return []
    })
  /** Deals the holes of a room out to a squad, one body at a time. */
  const through = (area: Plot, near: Point) => {
    const holes = entrances(area, plan).sort(
      (a, b) =>
        Math.hypot(a.at.x - near.x, a.at.z - near.z) - Math.hypot(b.at.x - near.x, b.at.z - near.z),
    )
    return (n: number): Entrance | undefined =>
      holes.length > 0
        ? { ...holes[n % holes.length], delay: Math.floor(n / holes.length) * turnTaking }
        : undefined
  }

  // Reinforcements land in the open, close enough to see and far enough to react.
  // Under a roof they come out of the walls instead.
  const reinforce = (name: string, aliens: string): number[] => {
    const place = places.get(name)
    if (!place) return []
    const { at, area } = place
    const clearing = plan
      .find('.', area)
      .filter((spot) => vacant(spot))
      .map((spot) => ({ spot, off: Math.abs(Math.hypot(spot.x - at.x, spot.z - at.z) - 14) }))
      .sort((a, b) => a.off - b.off)
    const hole = through(area, at)
    const landed: Member[] = []
    for (const { kind } of recruits(aliens, name)) {
      const enter = hole(landed.length)
      if (enter) {
        landed.push({ kind, at: { ...enter.at, y: 0 }, yaw: enter.yaw, enter })
        continue
      }
      if (area.roof) {
        problems.push('Draw a vent or an alien door in ' + area.name + ', because it has a roof')
        break
      }
      const free = clearing.find(({ spot }) =>
        landed.every((other) => Math.hypot(other.at.x - spot.x, other.at.z - spot.z) > 2.9),
      )
      if (!free) {
        problems.push('No room near ' + name + ' for ' + aliens)
        break
      }
      const { x, z } = free.spot
      const yaw = Math.atan2(at.x - x, z - at.z)
      landed.push({ kind, at: pt(x, 0, z), yaw })
    }
    const field = ground(area, plan)
    const everywhere = [...field.forward, ...field.laststand]
    return enlist(
      {
        summoned: true,
        ground: { forward: everywhere, fallback: everywhere, laststand: field.laststand },
      },
      landed,
    )
  }

  /** Spreads new aliens over a room that has been cleared before, or gathers them at a mark. */
  const occupy = (area: Plot, aliens: string, near?: Point) => {
    const zone = plan.rect(area)
    // The blocks of a tower reach over the edge of their tile.
    const towers = [...plan.find('K', area), ...plan.find('k', area), ...plan.find('O', area)]
    const spots = plan
      .find('.', area)
      .filter((spot) => vacant(spot))
      .filter((spot) => towers.every((at) => Math.hypot(at.x - spot.x, at.z - spot.z) > 3))
    const middle = near ?? pt(zone.x, 0, zone.z)
    const hole = through(area, middle)
    const posted: Member[] = []
    const away = (spot: Point) => Math.hypot(spot.x - middle.x, spot.z - middle.z)
    for (const { kind, asleep, meek, body } of recruits(aliens, area.name, false)) {
      const room = (spot: Point) =>
        Math.min(
          12 + Math.sin(spot.x * 3.7 + spot.z * 1.3) * 5,
          ...posted.map(({ at }) => Math.hypot(at.x - spot.x, at.z - spot.z)),
        )
      // Always the spot furthest from everybody else, so a few bodies fill the whole room.
      const score = (spot: Point) => (near ? (room(spot) > 1.9 ? -away(spot) : -99) : room(spot))
      let best = spots[0]
      for (const spot of spots) if (score(spot) > score(best)) best = spot
      if (!best || (posted.length > 0 && room(best) < 1.2)) {
        problems.push('No room in ' + area.name + ' for ' + aliens)
        break
      }
      const enter = hole(posted.length)
      const yaw = Math.sin(best.x * 2.3 + best.z * 1.9) * Math.PI
      posted.push({
        kind,
        at: best,
        yaw,
        ...(asleep && { asleep }),
        ...(meek && { meek }),
        ...(body && { body }),
        ...(enter && !meek && !body && { enter }),
      })
    }
    const post = { ground: ground(area, plan), zone, summoned: true }
    const part = (crew: Member[]) => (crew.length > 0 ? enlist(post, crew) : [])
    const fighters = part(posted.filter(({ meek, body }) => !meek && !body))
    const extras = [
      ...part(posted.filter(({ meek }) => meek)),
      ...part(posted.filter(({ body }) => body)),
    ]
    return { fighters, extras }
  }

  const objectives: Objective[] = []
  let lines: Line[] = []
  let change: Partial<Scene> | undefined
  let chapter: Objective['act']
  let acts = 0
  let noise: Noise | undefined
  let fills: number[] = []
  let checkpoint = start
  const camp = (area: Plot | undefined) => (area && plan.find('@', area)[0]) ?? undefined
  const resume = (area: Plot | undefined) => {
    checkpoint = camp(area) ?? checkpoint
  }
  const plot = (name: string) => plan.areas.find((area) => area.name === name)
  const known = [...places.keys()].join(', ') || 'none'
  const isFree = !isStacked(drawing)
  const mark = (name: string) => {
    const place = places.get(name)
    if (!place) problems.push('No place called ' + name + '. The map has: ' + known)
    return place
  }
  const site = (area: Plot) => {
    const zone = plan.rect(area)
    return { at: pt(zone.x, 0, zone.z), label: spell(area.name), zone }
  }
  const switches = ({ opens, shuts }: Step, area: Plot | undefined) => {
    const names = opens ?? (area ? [area.name] : [])
    for (const name of [...names, ...(shuts ?? [])])
      if (!plot(name)) problems.push('No area called ' + name + ' to open')
    return { opens: names, ...(shuts && { shuts }) }
  }
  function add(
    step: Step,
    area: Plot | undefined,
    goal: DistributiveOmit<Objective, Shared>,
    words: { title: string; hint: string },
  ) {
    objectives.push({
      ...goal,
      title: step.title ?? words.title,
      hint: step.hint ?? words.hint,
      checkpoint,
      ...switches(step, area),
      ...(lines.length > 0 && { lines }),
      ...(change && { cue: change }),
      ...(chapter && { act: chapter }),
      ...(noise && { noise }),
      ...(fills.length > 0 && { fills }),
      ...(isFree && { yaw: lookAhead(checkpoint, goal) }),
    })
    lines = []
    fills = []
    change = chapter = noise = undefined
  }
  /** The fight an area stands for right now, or a complaint. */
  function fight(kind: 'clear' | 'leader', name: string) {
    const [squad, ...also] = garrison.get(name) ?? []
    const area = plot(name)
    if (squad === undefined || !area) {
      problems.push('The story fights in ' + name + ', but no aliens are drawn there')
      return
    }
    const crew = [squad, ...also].flatMap((index) => squads[index].members)
    if (kind === 'leader' && crew.every((member) => member.kind !== 'alpha'))
      problems.push('There is no Alpha to beat in ' + name)
    const goal = { kind, squad, ...(also.length > 0 && { also }) }
    return { goal, area, roll: roll(crew) + '.' }
  }
  const walk = (kind: 'reach' | 'collect', name: string) => {
    const place = mark(name)
    if (!place) return
    const item: Item | undefined = kind === 'collect' ? itemOf(name) : undefined
    const label = spell(name)
    const goal = { kind: 'reach' as const, at: place.at, label, ...(item && { item }) }
    return { goal, area: place.area, label }
  }
  /** The steps of one branch. Only things that cannot get in each other's way are allowed. */
  function branch(name: string, steps: readonly Step[]): Branch {
    const tasks: Task[] = []
    let news: Line[] = []
    for (const step of steps) {
      if (step.do === 'say') {
        news.push(step.line)
        continue
      }
      const part =
        step.do === 'clear' || step.do === 'leader'
          ? fight(step.do, step.area)
          : step.do === 'reach' || step.do === 'collect'
            ? walk(step.do, step.place)
            : problems.push(step.do + ' does not work inside anyOrder') && undefined
      if (!part) continue
      const { goal, area } = part
      const spot = camp(area)
      if (!spot) problems.push('Draw a checkpoint (@) in ' + area.name)
      const hint =
        'roll' in part
          ? 'Clear it'
          : (goal.kind === 'reach' && goal.item ? 'Take the ' : 'Go to the ') + part.label
      tasks.push({
        ...goal,
        hint: step.hint ?? hint,
        resume: spot ?? start,
        ...(goal.kind !== 'reach' && { site: site(area) }),
        ...switches(step, area),
        ...(news.length > 0 && { lines: news }),
      })
      news = []
    }
    if (tasks.length === 0) problems.push('There is nothing to do in ' + name)
    if (news.length > 0) problems.push('The last line of ' + name + ' needs a step after it')
    return { name, tasks }
  }
  for (const step of script.script) {
    switch (step.do) {
      case 'say': {
        lines.push(step.line)
        break
      }
      case 'listen': {
        const { seconds } = step
        const goal = { kind: 'talk' as const, ...(seconds && { seconds }) }
        add(step, undefined, goal, { title: 'Listen', hint: '' })
        break
      }
      case 'cue': {
        const lights = step.change.lights && { ...change?.lights, ...step.change.lights }
        for (const name of Object.keys(lights ?? {}))
          if (!plot(name)) problems.push('No area called ' + name + ' to light')
        change = { ...change, ...step.change, ...(lights && { lights }) }
        break
      }
      case 'act': {
        chapter = { number: ++acts, name: step.name }
        break
      }
      case 'noise': {
        noise = step.noise
        break
      }
      case 'refill': {
        const place = places.get(step.area)
        const area = place?.area ?? plot(step.area)
        if (!area) {
          problems.push('No area or place called ' + step.area + ' to refill')
          break
        }
        const { fighters, extras } = occupy(area, step.aliens, place?.at)
        if (!place && fighters.length > 0) garrison.set(area.name, fighters)
        fills.push(...fighters, ...extras)
        break
      }
      case 'any': {
        const branches = step.branches.map(({ name, steps }) => branch(name, steps))
        add(
          step,
          undefined,
          { kind: 'any', branches },
          { title: 'Take your pick', hint: 'In any order.' },
        )
        break
      }
      case 'escape': {
        const place = mark(step.place)
        if (!place) break
        const { at, area } = place
        const label = spell(step.place)
        add(
          step,
          area,
          { kind: 'escape', at, label, seconds: step.seconds },
          { title: 'Get to the ' + label, hint: 'Before the clock runs out.' },
        )
        resume(area)
        break
      }
      case 'boss': {
        const place = places.get(step.place)
        const [squad] = reinforce(step.place, step.alien)
        if (!place || squad === undefined) {
          problems.push('No place called ' + step.place + ' for ' + step.name)
          break
        }
        const { name, tough = 2, scale = 1.35 } = step
        squads[squad].members[0].boss = { name, tough, scale }
        const calls = (step.calls ?? []).map((aliens) => reinforce(step.place, aliens))
        resume(place.area)
        add(
          step,
          place.area,
          { kind: 'boss', squad, calls },
          { title: 'Beat ' + name, hint: 'It calls for help when it is hurt.' },
        )
        break
      }
      case 'clear':
      case 'leader': {
        const part = fight(step.do, step.area)
        if (!part) break
        const { goal, area } = part
        add(
          step,
          area,
          { ...goal, ...(isFree && { site: site(area) }) },
          step.do === 'leader'
            ? {
                title: 'Drop the Alpha',
                hint: 'Break its shield, then finish it. The rest will run.',
              }
            : { title: 'Clear the ' + spell(step.area), hint: part.roll },
        )
        resume(area)
        break
      }
      case 'reach':
      case 'collect': {
        const part = walk(step.do, step.place)
        if (!part) break
        const { goal, area, label } = part
        add(
          step,
          area,
          goal,
          step.do === 'reach'
            ? { title: 'Go to the ' + label, hint: 'Follow the marker.' }
            : { title: 'Take the ' + label, hint: 'Walk up to it.' },
        )
        resume(area)
        break
      }
      case 'drop':
      case 'hold': {
        const place = mark(step.place)
        if (!place) break
        const label = spell(step.place)
        const waves = (step.do === 'hold' ? step.waves : [step.aliens])
          .map((aliens) => reinforce(step.place, aliens))
          .filter((wave) => wave.length > 0)
        resume(place.area)
        if (step.do === 'hold')
          add(
            step,
            place.area,
            { kind: 'hold', at: place.at, label, seconds: step.seconds, waves },
            { title: 'Hold the ' + label, hint: 'Survive until the clock runs out.' },
          )
        else if (waves.length > 0) {
          const [[squad, ...also]] = waves
          const crew = waves[0].flatMap((index) => squads[index].members)
          add(
            step,
            place.area,
            { kind: 'clear', squad, ...(also.length > 0 && { also }) },
            { title: 'Defend the ' + label, hint: 'Incoming: ' + roll(crew) + '.' },
          )
        }
      }
    }
  }
  // Last words deserve to be heard before the results come up.
  if (lines.length > 0 || change)
    objectives.push({
      kind: 'talk',
      title: 'All clear',
      hint: '',
      checkpoint,
      lines,
      ...(change && { cue: change }),
    })
  if (objectives.length === 0) problems.push('The story has nothing to do')

  const buggies = plan
    .find('b')
    .map((at) => ({ kind: 'buggy' as const, at, yaw: parkedYaw(at, plan) }))
  const arena: ArenaDefinition = {
    ...cards[drawing.look],
    ...(script.preview && { preview: script.preview }),
    id,
    name: script.title,
    version: 1,
    modes: [0],
    flagInset: 6,
    features: { onFoot: buggies.length === 0 },
    ...(buggies.length > 0 && { parking: () => buggies }),
    roster: 1 + squads.reduce((count, squad) => count + squad.members.length, 0),
    radius: () => plan.radius,
    depth: () => plan.radius,
    terrain: () => [...terrain(drawing, plan), ...dressing.blocks],
    pickups(place) {
      for (const { kind, at } of pads) place(kind, at.x, at.z)
    },
    starts: () => missionStarts(squads, start),
  }
  const mission: Mission = {
    id,
    title: script.title,
    chapter: script.chapter,
    brief: script.brief,
    ...(script.place && { place: script.place }),
    arena,
    start,
    areas: plan.areas.map((area) => ({
      id: area.name,
      name: area.name[0].toUpperCase() + spell(area.name).slice(1),
      zone: plan.rect(area),
      ...(area.roof !== undefined && { roof: area.roof }),
      ...(area.light !== undefined && { light: area.light }),
    })),
    vents: plan.areas.flatMap((area) =>
      plan.find('v', area).map((at) => ({ ...at, y: area.roof ?? 0 })),
    ),
    props: dressing.props,
    squads,
    objectives,
  }
  return { mission, drawing, problems }
}
type Shared = 'title' | 'hint' | 'checkpoint' | 'yaw' | 'opens' | 'shuts' | 'lines'
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

const tag = ({ x, z }: Point) => Math.round(x) + ', ' + Math.round(z)

/** Walks the finished map. Slower than building it, so it runs in tests and the workshop. */
export function inspectMission(mission: Mission) {
  const { squads, start, objectives, arena } = mission
  const problems: string[] = []
  const layout = compileArena({ map: 1, mode: 0, players: missionPlayers(mission) }, arena)
  const { blocks, pads } = layout
  // Rubble hangs overhead at the start, and gates stay shut until the story opens them.
  const gates = blocks.filter((b) => b.kind === 'gate' && !gateName(b).endsWith('!'))
  const sync = missionGates(blocks)
  const loose = (mission.areas ?? []).flatMap(({ id }) => (id ? [rubbleName(id)] : []))
  sync(loose)
  const shut = new GroundNavigation(layout, blocks)
  const drawn = squads.flatMap(({ members: crew }) => crew)
  const sealed = drawn.some(({ at }) => !at.y && !shut.route(start, at))
  if (gates.length > 0 && !sealed) problems.push('Every gate can be walked around')

  problems.push(...walkStory(mission, layout, sync, loose))

  const tasks = objectives.flatMap((goal) =>
    goal.kind === 'any' ? goal.branches.flatMap((branch) => branch.tasks) : [],
  )
  sync([
    ...loose,
    ...new Set([...objectives, ...tasks].flatMap(({ opens = [] }: Pick<Task, 'opens'>) => opens)),
  ])
  const everything = new GroundNavigation(layout, blocks)
  const reached = (spot: Point) => spot.y > 0 || !!everything.route(start, spot)
  for (const { kind, at: spot, body } of drawn)
    if (!body && !reached(spot))
      problems.push(breeds[kind].name + ' at ' + tag(spot) + ' cannot be reached')
  for (const pad of pads)
    if (!reached(pad.p)) problems.push('Pickup at ' + tag(pad.p) + ' cannot be reached')
  for (const goal of objectives) {
    if (!reached(goal.checkpoint))
      problems.push('The checkpoint of ' + goal.title + ' is walled in')
    if ('at' in goal && !reached(goal.at)) problems.push(goal.label + ' cannot be reached')
  }
  for (const { at, kind, yaw } of arena.parking?.() ?? []) {
    const state = { radius: layout.radius, depth: layout.depth, vehicles: [] }
    const { radius } = rides[kind]
    // Room to stand, and room to drive off.
    const ahead = pt(at.x + Math.sin(yaw) * 5, 0, at.z - Math.cos(yaw) * 5)
    if (![at, ahead].every((spot) => clearSpot(spot, state, blocks, radius, -1)))
      problems.push('The buggy at ' + tag(at) + ' has no room to drive off')
    else if (!reached(at)) problems.push('The buggy at ' + tag(at) + ' cannot be reached')
  }
  return problems
}

/**
 * Plays the story as far as doors and distances go. Every goal has to be reachable from its own
 * checkpoint with only the gates open that earlier goals opened, whatever order the player picks.
 */
function walkStory(
  { objectives, squads }: Mission,
  layout: ReturnType<typeof compileArena>,
  sync: ReturnType<typeof missionGates>,
  loose: readonly string[],
) {
  const problems: string[] = []
  let ways = [...loose]
  const settle = ({ opens, shuts }: Pick<Task, 'opens' | 'shuts'>) => {
    ways = reopen(ways, opens, shuts)
  }
  /** Where the player has to go for a goal. Whoever falls from the sky comes to them. */
  const targets = (goal: Objective | Task): Point[] => {
    if ('at' in goal) return [goal.at]
    return squadsOf(goal).flatMap((index) =>
      squads[index].members.filter(({ at }) => !at.y).map(({ at }) => at),
    )
  }
  const check = (from: Point, goal: Objective | Task, name: string) => {
    sync(ways)
    const routes = new GroundNavigation(layout, layout.blocks)
    if (targets(goal).some((spot) => !routes.route(from, spot)))
      problems.push(name + ' is still shut off when the story gets there')
  }
  for (const goal of objectives) {
    if (goal.kind === 'any') {
      const before = ways
      for (const { name, tasks } of goal.branches) {
        // Each part has to work first, before any of the others.
        ways = before
        for (const task of tasks) {
          check(goal.checkpoint, task, name)
          settle(task)
        }
      }
      ways = before
      for (const task of goal.branches.flatMap(({ tasks }) => tasks)) settle(task)
    } else check(goal.checkpoint, goal, goal.title)
    settle(goal)
  }
  return problems
}
