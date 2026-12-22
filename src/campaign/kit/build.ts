import { pt, type Block, type Pad, type Point } from '../../arena.ts'
import { gear, type Weapon } from '../../equipment.ts'
import type { ArenaDefinition } from '../../maps/definition.ts'
import { compileArena } from '../../maps/compiler.ts'
import { GroundNavigation } from '../../navigation.ts'
import { breeds } from '../alien.ts'
import type { Line } from '../cast.ts'
import { gateId, missionGates } from '../gates.ts'
import {
  missionPlayers,
  missionStarts,
  type Member,
  type Mission,
  type Objective,
  type Scene,
  type Squad,
  type Zone,
} from '../mission.ts'
import { readDrawing, tile, tileOf, type Drawing, type Look } from './drawing.ts'
import { clear, say, type Step, type Story } from './story.ts'

type Rect = { col: number; row: number; w: number; h: number }
const south = Math.PI
const towerHeight = 4
const platformHeight = 1.65
const themes: Record<Look, Pick<ArenaDefinition, 'theme' | 'accent' | 'preview' | 'backdrop'>> = {
  desert: { theme: 1, accent: '#ffc850', preview: 'map1.webp', backdrop: 'map1.webp' },
  isles: { theme: 0, accent: '#ffa331', preview: 'map0.webp', backdrop: 'isles.webp' },
  neon: { theme: 2, accent: '#38faff', preview: 'map2.webp', backdrop: 'map2.webp' },
}
const isWeapon = (name: string): name is Weapon => Object.hasOwn(gear, name)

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
  const grid = drawing.areas.flatMap(({ rows }) => rows)
  const width = grid[0]?.length ?? 1,
    height = Math.max(1, grid.length)
  const x = (col: number) => (col - (width - 1) / 2) * tile
  const z = (row: number) => (row - (height - 1) / 2) * tile
  let from = 0
  const areas = drawing.areas.map(({ name, rows }) => {
    const first = from
    from += rows.length
    return { name, rows, first, last: from - 1 }
  })
  const find = (symbol: string, area?: { first: number; last: number }) => {
    const spots: Point[] = []
    for (const [row, cells] of grid.entries()) {
      if (area && (row < area.first || row > area.last)) continue
      for (const [col, cell] of Array.from(cells).entries())
        if (cell === symbol) spots.push(pt(x(col), 0, z(row)))
    }
    return spots
  }
  const rect = ({ col, row, w, h }: Rect) => ({
    x: x(col + (w - 1) / 2),
    z: z(row + (h - 1) / 2),
    w: w * tile,
    d: h * tile,
  })
  // The reusable scenery is square. Cliffs fill whatever the drawing leaves over.
  const radius = Math.max(width, height, 12) * (tile / 2)
  return { grid, width, height, radius, areas, find, rect }
}
type Survey = ReturnType<typeof survey>
type Plot = Survey['areas'][number]

function terrain(drawing: Drawing, { grid, radius, width, height, areas, rect, find }: Survey) {
  const blocks: Block[] = []
  const rock = drawing.look === 'desert' ? { kind: 'rock' as const } : {}
  const solid = (symbol: string, h: number, inset = 0, natural = false) => {
    for (const box of boxes(grid, symbol)) {
      const { x, z, w, d } = rect(box)
      blocks.push({ x, z, w: w - inset * 2, d: d - inset * 2, h, ...(natural && rock) })
    }
  }
  const side = radius - (width * tile) / 2,
    end = radius - (height * tile) / 2
  for (const sign of [-1, 1]) {
    if (side > 0.1)
      blocks.push({ x: sign * (radius - side / 2), z: 0, w: side, d: radius * 2, h: 8, ...rock })
    if (end > 0.1)
      blocks.push({ x: 0, z: sign * (radius - end / 2), w: width * tile, d: end, h: 8, ...rock })
  }
  solid('#', 8, 0, true)
  solid('I', 4.6, 0.1, true)
  solid('=', 2.9, 0.1)
  solid('o', 1.4, 0.15)
  solid('-', 1, 0.3)
  solid('+', platformHeight)
  for (const symbol of ['K', 'k'])
    for (const { x, z } of find(symbol)) blocks.push({ x, z, w: 3, d: 3, h: towerHeight, ...rock })
  for (const { x, z } of find('O')) blocks.push({ x, z, w: 3.2, d: 3.2, h: 1.1, kind: 'core' })
  for (const area of areas) {
    const doors = boxes(area.rows, 'X')
    for (const [part, door] of doors.entries())
      blocks.push({
        ...rect({ ...door, row: door.row + area.first }),
        h: 5,
        kind: 'gate',
        id: gateId(area.name, part),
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

/** A squad gives ground northwards, away from where the player came in. */
function ground({ first, last }: Plot, { width, height }: Survey): Squad['ground'] {
  const rows = last - first + 1
  const band = (from: number, to: number): Zone[] => {
    const top = first + rows * from,
      bottom = first + rows * to
    return [
      {
        x: 0,
        z: ((top + bottom) / 2 - height / 2) * tile,
        w: (width - 1) * tile,
        d: Math.max(tile, (bottom - top) * tile - 1),
      },
    ]
  }
  return { forward: band(0.25, 0.75), fallback: band(0.1, 0.5), laststand: band(0, 0.35) }
}

const whole = ({ first, last }: Plot, { width, height }: Survey): Zone => ({
  x: 0,
  z: ((first + last + 1) / 2 - height / 2) * tile,
  w: width * tile,
  d: (last - first + 1) * tile,
})

function members(area: Plot, { find }: Survey) {
  const found: Member[] = []
  for (const symbol of ['A', 'B', 'C', 's', 'z', 'K', 'n', 'u']) {
    const alien = tileOf(symbol)?.alien
    if (!alien) continue
    for (const at of find(symbol, area))
      found.push({
        kind: alien.kind,
        at: { ...at, y: symbol === 'K' ? towerHeight : 0 },
        // Nobody on watch looks in quite the same direction.
        yaw: south + Math.sin(at.x * 1.7 + at.z) * 0.5,
        ...(alien.asleep && { asleep: true }),
      })
  }
  return found
}

const spell = (name: string) => name.replaceAll('-', ' ')
function roll(squad: Squad) {
  const counts = new Map<string, number>()
  for (const { kind } of squad.members)
    counts.set(breeds[kind].name, (counts.get(breeds[kind].name) ?? 0) + 1)
  return [...counts].map(([name, n]) => n + ' ' + name + (n > 1 ? 's' : '')).join(', ')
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
  const garrison = new Map<string, number>()
  for (const area of plan.areas) {
    const drawn = members(area, plan)
    if (drawn.length === 0) continue
    const perches = [...plan.find('K', area), ...plan.find('k', area)]
    garrison.set(area.name, squads.length)
    squads.push({
      ground: ground(area, plan),
      zone: whole(area, plan),
      members: drawn,
      ...(perches.length > 0 && { perches: perches.map((at) => ({ ...at, y: towerHeight })) }),
    })
  }

  // Reinforcements land in the open, close enough to see and far enough to react.
  const reinforce = (name: string, aliens: string): number | undefined => {
    const place = places.get(name)
    if (!place) return
    const { at, area } = place
    const open = plan
      .find('.', area)
      .map((spot) => ({ spot, off: Math.abs(Math.hypot(spot.x - at.x, spot.z - at.z) - 14) }))
      .sort((a, b) => a.off - b.off)
    const landed: Member[] = []
    for (const symbol of aliens.replaceAll(/\s/g, '')) {
      const alien = tileOf(symbol)?.alien
      if (!alien || alien.kind === 'stalker') {
        problems.push('Nothing called ' + symbol + ' can drop at ' + name)
        continue
      }
      const free = open.find(({ spot }) =>
        landed.every((other) => Math.hypot(other.at.x - spot.x, other.at.z - spot.z) > 2.9),
      )
      if (!free) {
        problems.push('No room near ' + name + ' for ' + aliens)
        break
      }
      const { x, z } = free.spot
      const yaw = Math.atan2(at.x - x, z - at.z)
      landed.push({ kind: alien.kind, at: pt(x, 0, z), yaw })
    }
    if (landed.length === 0) return
    const field = ground(area, plan)
    const everywhere = [...field.forward, ...field.laststand]
    squads.push({
      summoned: true,
      ground: { forward: everywhere, fallback: everywhere, laststand: field.laststand },
      members: landed,
    })
    return squads.length - 1
  }

  const objectives: Objective[] = []
  let lines: Line[] = []
  let change: Partial<Scene> | undefined
  let checkpoint = start
  const resume = (area: Plot | undefined) => {
    const [spot] = area ? plan.find('@', area) : []
    if (spot) checkpoint = spot
  }
  const plot = (name: string) => plan.areas.find((area) => area.name === name)
  const known = [...places.keys()].join(', ') || 'none'
  function add(
    step: Step,
    area: Plot | undefined,
    goal: DistributiveOmit<Objective, Shared>,
    words: { title: string; hint: string },
  ) {
    const opens = step.opens ?? (area ? [area.name] : [])
    for (const name of opens) if (!plot(name)) problems.push('No area called ' + name + ' to open')
    objectives.push({
      ...goal,
      title: step.title ?? words.title,
      hint: step.hint ?? words.hint,
      checkpoint,
      opens,
      ...(lines.length > 0 && { lines }),
      ...(change && { cue: change }),
    })
    lines = []
    change = undefined
  }
  for (const step of script.script) {
    switch (step.do) {
      case 'say': {
        lines.push(step.line)
        break
      }
      case 'listen': {
        add(step, undefined, { kind: 'talk' }, { title: 'Listen', hint: '' })
        break
      }
      case 'cue': {
        change = { ...change, ...step.change }
        break
      }
      case 'boss': {
        const place = places.get(step.place)
        const squad = reinforce(step.place, step.alien)
        if (!place || squad === undefined) {
          problems.push('No place called ' + step.place + ' for ' + step.name)
          break
        }
        const { name, tough = 2, scale = 1.35 } = step
        squads[squad].members[0].boss = { name, tough, scale }
        const calls = (step.calls ?? []).flatMap((aliens) => reinforce(step.place, aliens) ?? [])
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
        const squad = garrison.get(step.area)
        if (squad === undefined) {
          problems.push('The story fights in ' + step.area + ', but no aliens are drawn there')
          break
        }
        const area = plot(step.area)
        const leading = squads[squad].members.some(({ kind }) => kind === 'alpha')
        if (step.do === 'leader' && !leading)
          problems.push('There is no Alpha to beat in ' + step.area)
        add(
          step,
          area,
          { kind: step.do, squad },
          step.do === 'leader'
            ? {
                title: 'Drop the Alpha',
                hint: 'Break its shield, then finish it. The rest will run.',
              }
            : { title: 'Clear the ' + spell(step.area), hint: roll(squads[squad]) + '.' },
        )
        resume(area)
        break
      }
      case 'reach': {
        const place = places.get(step.place)
        if (!place) {
          problems.push('No place called ' + step.place + '. The map has: ' + known)
          break
        }
        const label = spell(step.place)
        add(
          step,
          place.area,
          { kind: 'reach', at: place.at, label },
          { title: 'Go to the ' + label, hint: 'Follow the marker.' },
        )
        resume(place.area)
        break
      }
      case 'drop':
      case 'hold': {
        const place = places.get(step.place)
        if (!place) {
          problems.push('No place called ' + step.place + '. The map has: ' + known)
          break
        }
        const label = spell(step.place)
        const waves = (step.do === 'hold' ? step.waves : [step.aliens]).flatMap(
          (aliens) => reinforce(step.place, aliens) ?? [],
        )
        resume(place.area)
        if (step.do === 'hold')
          add(
            step,
            place.area,
            { kind: 'hold', at: place.at, label, seconds: step.seconds, waves },
            { title: 'Hold the ' + label, hint: 'Survive until the clock runs out.' },
          )
        else if (waves.length > 0)
          add(
            step,
            place.area,
            { kind: 'clear', squad: waves[0] },
            { title: 'Defend the ' + label, hint: 'Incoming: ' + roll(squads[waves[0]]) + '.' },
          )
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

  const arena: ArenaDefinition = {
    ...themes[drawing.look],
    id,
    name: script.title,
    version: 1,
    modes: [0],
    flagInset: 6,
    features: { onFoot: true },
    roster: 1 + squads.reduce((count, squad) => count + squad.members.length, 0),
    radius: () => plan.radius,
    depth: () => plan.radius,
    terrain: () => terrain(drawing, plan),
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
      name: area.name[0].toUpperCase() + spell(area.name).slice(1),
      zone: whole(area, plan),
    })),
    squads,
    objectives,
  }
  return { mission, drawing, problems }
}
type Shared = 'title' | 'hint' | 'checkpoint' | 'opens' | 'lines'
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

const tag = ({ x, z }: Point) => Math.round(x) + ', ' + Math.round(z)

/** Walks the finished map. Slower than building it, so it runs in tests and the workshop. */
export function inspectMission(mission: Mission) {
  const { squads, start, objectives, arena } = mission
  const problems: string[] = []
  const layout = compileArena({ map: 1, mode: 0, players: missionPlayers(mission) }, arena)
  const { blocks, pads } = layout
  const shut = new GroundNavigation(layout, blocks)
  let sealed = 0
  const gates = blocks.filter(({ kind }) => kind === 'gate')
  if (gates.length > 0)
    for (const { members: drawn } of squads)
      for (const member of drawn) if (!member.at.y && !shut.route(start, member.at)) sealed++
  if (gates.length > 0 && sealed === 0) problems.push('Every gate can be walked around')
  missionGates(blocks)([...new Set(objectives.flatMap(({ opens = [] }) => opens))])
  const open = new GroundNavigation(layout, blocks)
  const reached = (spot: Point) => spot.y > 0 || !!open.route(start, spot)
  for (const { members: drawn } of squads)
    for (const { kind, at: spot } of drawn)
      if (!reached(spot))
        problems.push(breeds[kind].name + ' at ' + tag(spot) + ' cannot be reached')
  for (const pad of pads)
    if (!reached(pad.p)) problems.push('Pickup at ' + tag(pad.p) + ' cannot be reached')
  for (const goal of objectives) {
    if (!reached(goal.checkpoint))
      problems.push('The checkpoint of ' + goal.title + ' is walled in')
    if ('at' in goal && !reached(goal.at)) problems.push(goal.label + ' cannot be reached')
  }
  return problems
}
