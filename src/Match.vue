<script setup lang="ts">
import { carried } from './flags'
import { locationName } from './locationName'
import { retrievable, extended, hookTarget } from './sim/grapple'
import ControlSettings from './ControlSettings.vue'
import { lookup, lookScale, mouseStep, type Context } from './arenaControls'
import { useArenaControls } from './useArenaControls'
import { useInvite } from './useInvite'
import MatchLoadout from './MatchLoadout.vue'
import MatchMenu from './MatchMenu.vue'
import MatchReticle from './MatchReticle.vue'
import RideDashboard from './RideDashboard.vue'
import TouchControls from './TouchControls.vue'
import GraphicsSettings from './GraphicsSettings.vue'
import { saved } from './savedSettings'
import type { Profile } from './graphics'
import { EliminationReplay } from './eliminationReplay'
import PlayerName from './PlayerName.vue'
import { reactive, ref, shallowRef, onMounted, onUnmounted, computed } from 'vue'
import {
  Music2,
  Sun,
  MapPin,
  TriangleAlert,
  Pause,
  Rocket,
  ChevronsRight,
  Copy,
  Check,
} from '@lucide/vue'
import { chompHealth, inSplash } from './chomp'
import { attraction, crossing } from './valley'
import { valleySites } from './valleySites'
import AcademyHud from './AcademyHud.vue'
import { Course, earnedKey, type Mission, type TrainingControl } from './academy'
import { academyMarker, type Waypoint } from './academyMarker'
import CampaignHud from './campaign/CampaignHud.vue'
import {
  currentObjective,
  inside,
  openTasks,
  type Mission as CampaignMission,
} from './campaign/mission'
import { lightOf } from './campaign/roomView'
import { spatialMix } from './soundscape'
import { babble, deathCry, eerie, shieldRing, voice } from './campaign/voice'
import ValleyHud from './ValleyHud.vue'
import FlagHud from './FlagHud.vue'
import { teams, won } from './flags'
import { nearbyTerminal } from './basinSystems'
import type { Play } from './roomProtocol'
import { LocalMatch, RoomMatch, type MatchSession } from './matchSession'
import { Vector3 } from 'three'
import CombatBadge from './CombatBadge.vue'
import { medals, medalIds, type Medal } from './report'
import MatchIntro from './MatchIntro.vue'
import MatchFinale from './MatchFinale.vue'
import { finaleCast, finaleHold, finaleLength, finaleState, introLength } from './cinematic'
import { outfit, styles, type Progress } from './wardrobe'
import { pingDuration, type TeamPing, type Party, type Seat } from './party'
import type { Destination } from './lobby'
import PartyLobby from './PartyLobby.vue'
import { useFrameMeter } from './useFrameMeter'
import ZoomSight from './ZoomSight.vue'
import { AimControl } from './zoom'
import type { Weapon } from './equipment'
import type { ArenaDefinition } from './maps/definition'
import { compileArena, type Layout } from './maps/compiler'
import { arenaDefinition } from './maps/registry'
import { mapLook } from './mapLook'
import { goal } from './customRules'
import { type Options, modes, maps } from './catalog'
import type { Pilot, Point } from './arena'
import { Game, clamp, input, targets, type State, type Shot } from './game'
import { refillSeconds } from './jetpack'
import { canPair, gear, heatsUp } from './equipment'
import { nearbyDrop } from './sim/drops'
import { scopeReading, nearestPad, pairPad, sightTarget, underSight } from './combat'
import { View } from './view'
import { boarding, rides, canShoot, openSeat } from './vehicles'
import {
  heartbeat,
  motor,
  tone,
  sound,
  calls,
  announce,
  prepareAnnouncer,
  preparePilot,
  stopAnnouncer,
} from './audio'
import { DamageView } from './damageView'
import { leg } from './maps/bloomworks/definition'
import { ultimates } from './escort'
import EscortHud from './EscortHud.vue'
import ShieldHud from './ShieldHud.vue'
import MotionTracker from './MotionTracker.vue'
import { ShieldFeedback } from './shieldFeedback'
import './match.css'
const suit = new ShieldFeedback()
const props = defineProps<{
  config: Options
  progress?: Progress
  ticket?: string | undefined
  play?: Play | undefined
  draft?: ArenaDefinition
  unlocked?: string[]
  mission?: Mission
  campaign?: CampaignMission
  /** Act of the mission to start at. */
  act?: number
  /** Title of the mission after this one. */
  next?: string | undefined
}>()
const emit = defineEmits<{
  exit: [error?: string]
  switch: [next: Destination]
  equip: [skin: number]
  rename: [name: string]
  train: [mission: Mission]
  retry: []
  next: []
  record: [player: Pilot, won: boolean, mode: number]
}>()
let course: Course | undefined
function travel(index: number) {
  const campaign = game?.state.campaign
  const station = campaign?.mission.stations?.[index]
  if (!campaign || !station) return
  campaign.orders.travel = index
  control.yaw = station.yaw
  control.pitch = 0
  resume()
}
type Goal = { at: Point; label: string; ring: boolean }
/** Every place worth walking to right now. A goal with several parts has a marker for each. */
function destinations({ campaign, vehicles, players }: State): Goal[] {
  const goal = campaign && currentObjective(campaign)
  if (!campaign || !goal) return []
  const [player] = players
  const all: Goal[] = []
  const steps = [goal, ...openTasks(campaign).flatMap(({ task }) => (task ? [task] : []))]
  for (const step of steps) {
    if ('at' in step) all.push({ at: step.at, label: step.label, ring: true })
    // Once the fight is all around the player, an arrow to it is only in the way.
    else if ('site' in step && step.site && !inside(player.p, step.site.zone))
      all.push({ ...step.site, ring: false })
  }
  const away = (at: Point) => Math.hypot(at.x - player.p.x, at.z - player.p.z)
  const [ride] = vehicles.filter((v) => !v.wait).sort((a, b) => away(a.p) - away(b.p))
  if (goal.kind === 'escape' && ride && player.ride < 0 && away(ride.p) < 40)
    all.push({ at: ride.p, label: 'Buggy', ring: false })
  return all.slice(0, beaconCount)
}
const beaconCount = 3
let beacons: ReturnType<typeof academyMarker>[] = []
const marks = shallowRef<Mark[]>([])
type Mark = NonNullable<ReturnType<ReturnType<typeof academyMarker>>>
function pointTheWay(mission: CampaignMission, current: State, player: Pilot, now: number) {
  const goals = destinations(current)
  marks.value = beacons.flatMap((point, index) => {
    const goal = goals.at(index)
    const waypoint: Waypoint = { mission, ...(goal && { current: { target: () => goal } }) }
    return point(waypoint, player, now) ?? []
  })
}

/** The helmet lamp. It comes on by itself in the dark, until the player decides otherwise. */
const torch = ref(false)
const hasTorch = computed(() => !!props.campaign?.areas?.some(({ roof }) => roof))
let torchChosen = false
function toggleTorch() {
  if (!hasTorch.value) return
  torchChosen = true
  torch.value = !torch.value
  sound('latch', 0.3, 0.2, 1.7)
}
function adjustTorch({ campaign, players }: State) {
  if (!campaign || !hasTorch.value || torchChosen) return
  const area = campaign.mission.areas?.find(({ zone }) => inside(players[0].p, zone))
  const dark = !!area && lightOf(campaign, area) < 0.3
  if (dark === torch.value) return
  torch.value = dark
  sound('latch', 0.3, 0.2, 1.7)
  if (!dark) return
  notice.value = touch ? 'Torch on' : 'Torch on · ' + bind('torch')
  noticeUntil = performance.now() + 2400
}
let beacon: ReturnType<typeof academyMarker> | undefined
const barksHeard = new Map<number, number>()
const platesHeard = new Map<number, number>()
// Everything an alien says or suffers since the last frame, from where it stands.
function hearAliens({ players }: State, listener: Pilot) {
  const before = state.value?.players
  for (const { id: seat, alien, p, dead } of players) {
    if (!alien || alien.waiting) continue
    const dx = p.x - listener.p.x,
      dz = p.z - listener.p.z
    const distance = Math.hypot(dx, dz)
    const { pan } = spatialMix(dx, dz, control.yaw, false)
    if (dead) {
      const last = before?.[seat]
      if (last && !last.dead) deathCry(alien, seat, distance, pan)
      continue
    }
    const plate = platesHeard.get(seat) ?? alien.plate
    platesHeard.set(seat, alien.plate)
    if (alien.plate < plate) shieldRing(alien.plate / alien.plateMax, distance, pan)
    if (alien.barks === (barksHeard.get(seat) ?? 0)) continue
    barksHeard.set(seat, alien.barks)
    voice(alien, seat, distance, pan)
  }
}
const mark = shallowRef<ReturnType<ReturnType<typeof academyMarker>>>()
const canvas = ref<HTMLCanvasElement>(),
  options = shallowRef(props.config),
  id = ref(0)
const state = shallowRef<State>(),
  labels = shallowRef<ReturnType<View['draw']>>([])
const { enabled: showFps, reading, reset, toggle, record } = useFrameMeter()
const preparing = ref(true)
const intro = ref(false)
// The results panel waits for the short victory shot unless the player skips it.
const revealed = ref(true)
const replayScreen = ref<HTMLCanvasElement>()
const replaying = ref(false)
const replay = new EliminationReplay()
let replayEnabled = saved('arenaReplay') === 'on'
function skipReplay() {
  replay.clear()
  replaying.value = false
}
function changeGraphics(profile: Profile, enabled: boolean) {
  view?.setProfile(profile)
  replayEnabled = enabled
  skipReplay()
}
const paused = ref(false),
  showScores = ref(false),
  hit = ref(false),
  showTip = ref(true),
  locked = ref(false)
const touch = matchMedia('(pointer:coarse)').matches
const keys = new Set<string>(),
  control = input(),
  stick = ref({ x: 0, y: 0 })
let engine: ReturnType<typeof motor>
function stopEngine() {
  engine?.stop()
  engine = undefined
}
let game: Game | undefined,
  hosted: RoomMatch | undefined,
  session: MatchSession | undefined,
  view: View | undefined
let frame = 0,
  last = 0,
  hitUntil = 0,
  started = 0,
  disposed = false,
  drag = false
const lobby = shallowRef<{ seat: Seat; party: Party }>()
const rematch = ref(false)
const connectionStatus = ref('')
const markers = shallowRef<View['objectives']>([])
const site = computed(() => state.value && me.value && attraction(state.value, me.value))
const terminal = computed(() => state.value && me.value && nearbyTerminal(me.value, state.value))
let lastEvent = 0
const padLabels = shallowRef<View['padLabels']>([])
const ride = computed(() =>
  state.value && me.value ? state.value.vehicles[me.value.ride] : undefined,
)
const rollLabel = computed(() => {
  const f = ride.value?.airframe
  if (!f) return ''
  if (f.rollCooldown) return 'Roll · ' + (Math.ceil(f.rollCooldown * 10) / 10).toFixed(1) + 's'
  return f.canRoll ? 'Roll' : 'Roll · No clearance'
})
const nextSeat = computed(() =>
  ride.value?.kind === 'buggy' ? openSeat(state.value!, me.value!.ride) : undefined,
)
const nearby = computed(() =>
  state.value && me.value && view ? boarding(me.value, state.value, view.blocks) : undefined,
)
const pad = computed(() =>
  me.value && !me.value.dead && !ride.value ? nearestPad(me.value, state.value!.pads) : undefined,
)
const salvage = computed(() =>
  me.value && !me.value.dead && !ride.value && view && state.value?.drops
    ? nearbyDrop(me.value, state.value, view.blocks)?.slot
    : undefined,
)
const active = computed(() => me.value?.slots[me.value.slot])
const matchingPad = computed(() => me.value && state.value && pairPad(me.value, state.value.pads))
const compatible = computed(() => {
  const p = me.value
  return p && p.vacant < 0 && canPair(p.slots[0].kind, p.slots[1].kind)
})
const look = computed(() => mapLook(props.draft ?? arenaDefinition(options.value.map)))
const destination = ref('')
const valleyRadius = computed(() => (state.value?.valley ? state.value.radius : 0))
const stops = computed(() => {
  if (!valleyRadius.value) return []
  const match = state.value!
  const { sky, lab, gas, cave, lake, mine, casino, wreck } = valleySites(match.radius)
  return [
    { name: 'East crossing', p: crossing(match, 1) },
    { name: 'West crossing', p: crossing(match, -1) },
    { name: 'East sky port', p: sky[0].foot },
    { name: 'West sky port', p: sky[1].foot },
    { name: 'Lab 07', p: lab },
    { name: 'Orbital Gas', p: gas },
    { name: 'Gorilla Gulch', p: cave },
    { name: 'King Clack Lake', p: lake },
    { name: 'Dust Mine', p: mine },
    { name: 'Lucky Claw', p: casino },
    { name: 'S.S. Crumble', p: wreck },
  ]
})
const first = ref(false)
const aim = reactive(new AimControl())
function deploy() {
  if (game?.state.escort) game.state.escort.setup = 0
}
function tap(code: string) {
  if (!live()) return
  if (ride.value && (code === 'KeyV' || code === 'KeyZ')) return
  if (code === 'KeyZ' && me.value?.dual) return
  if (code === 'KeyX' && ride.value) return
  if (code === 'KeyX' && !compatible.value && !matchingPad.value) {
    notice.value = 'Equip two light weapons'
    noticeUntil = performance.now() + 1200
    return
  }
  if (code === 'Torch') {
    toggleTorch()
    return
  }
  if (code === 'KeyV') {
    first.value = !first.value
    if (!course) localStorage.setItem('firstPerson', String(first.value))
  } else if (code === 'KeyZ') aim.cycle(active.value?.kind === 'sniper', keys.has('Aim'))
  else pending.add(code)
}
const { settings, key: bind, keys: bindings } = useArenaControls()
const context = computed<Context>(() => {
  const vehicle = ride.value
  if (vehicle) return vehicle.kind === 'plane' ? 'plane' : vehicle.mech ? 'mech' : 'ground'
  const pilot = me.value
  if (pilot?.kit)
    return pilot.dual ? 'escortPair' : pilot.kit.role === 'Damage' ? 'damage' : 'ability'
  return pilot?.dual ? 'paired' : 'solo'
})
const mapping = computed(() => lookup(settings.bindings, context.value))
let sprinting = false
let crouching = false
const measuring = ref(false)
const turnDegrees = ref(0)
function calibrate() {
  turnDegrees.value = 0
  measuring.value = true
  resume()
}
const touchLook = saved('sensitivity')
// Remember what each input started even if the player changes seat or weapon
// before releasing it. Both bindings can hold the same action simultaneously.
const sources = new Map<string, string>()
function startInput(input: string, code: string) {
  if (sources.has(input)) return
  if (code === 'Escape') {
    if (paused.value) resume()
    else pause()
    return
  }
  if (code === 'F3') {
    toggle()
    return
  }
  if (replaying.value && code === 'Space') {
    skipReplay()
    return
  }
  sources.set(input, code)
  if (code === 'Aim' && settings.toggleAim) {
    tap('KeyZ')
    return
  }
  if (
    code === 'Aim' &&
    !keys.has('Aim') &&
    active.value?.kind === 'sniper' &&
    settings.sniperHybrid
  )
    aim.pressSniper(performance.now())
  if (code === 'ControlLeft' && settings.toggleCrouch) {
    crouching = !crouching
    return
  }
  if (
    code === 'ShiftLeft' &&
    settings.toggleSprint &&
    !settings.autoSprint &&
    !ride.value &&
    !me.value?.kit
  ) {
    sprinting = !sprinting
    if (!sprinting) return
  }
  if (code === 'Slot1' || code === 'Slot2' || code === 'KeyQ') {
    for (const other of ['Slot1', 'Slot2', 'KeyQ']) pending.delete(other)
  }
  if (code === 'KeyV' || code === 'KeyZ' || code === 'KeyX' || code === 'Torch') tap(code)
  else press(code)
  showScores.value = keys.has('Tab')
}
function stopInput(input: string) {
  const code = sources.get(input)
  if (!code) return
  sources.delete(input)
  if (!Array.from(sources.values()).includes(code)) {
    if (code === 'Aim' && !settings.toggleAim) {
      if (!settings.sniperHybrid && active.value?.kind === 'sniper') aim.reset()
      else aim.release(performance.now())
    }
    keys.delete(code)
  }
  showScores.value = keys.has('Tab')
}
function wheel(e: WheelEvent) {
  if (!live() || lobby.value || !e.deltaY || e.target !== canvas.value) return
  const direction = e.deltaY < 0 ? 'WheelUp' : 'WheelDown'
  const code = mapping.value.get(direction) ?? mapping.value.get('Wheel')
  if (!code) return
  e.preventDefault()
  startInput(direction, code)
  stopInput(direction)
}
function buttons(e: MouseEvent) {
  const input = 'Mouse' + e.button
  if (e.type === 'mouseup') stopInput(input)
  if (!live() || lobby.value || touch || e.target !== canvas.value) return
  if (e.button === 1 || e.button >= 3) e.preventDefault()
  const code = mapping.value.get(input)
  if (e.type === 'mousedown' && code) startInput(input, code)
}
// Remember short taps that land between simulation frames.
const pending = new Set<string>()
const damage = reactive(new DamageView())
const hitIndex = ref(0)
const range = ref<number>()
const elevation = ref(0)
const zoomAmount = ref(0)
const scopeKind = ref<Weapon>('pulse')
const scopeAmmo = ref(0)
const scopeFocus = ref(0)
const scopedSniper = computed(() => scopeKind.value === 'sniper' && zoomAmount.value > 0)
const onTarget = ref(false)
const hookAim = ref<ReturnType<typeof hookTarget>>()
const crystalCount = ref(0)
const kick = ref(0)
const leftKick = ref(0)
let leftFiredAt = -1000
let firedAt = -1000
const notice = ref('')
let noticeUntil = 0
const knockout = ref('')
const chain = ref(0)
const call = computed(() => calls[Math.min(chain.value, calls.length) - 1])
let knockoutUntil = 0
function press(code: string) {
  if (!keys.has(code)) pending.add(code)
  keys.add(code)
}
function held(code: string) {
  return keys.has(code) || pending.has(code)
}
const me = computed(() => state.value?.players[id.value])
const holdingBall = computed(() => state.value?.ball?.carrier === id.value)
const jetStatus = computed(() => {
  const pilot = me.value
  if (touch && pilot && pilot.v.y > 0 && !pilot.dead && !pilot.jetLocked && !pilot.jet)
    return 'Hold to fly'
  if (!pilot?.jetLocked || pilot.dead) return undefined
  if (pilot.fuel === 100) return touch ? 'Release Fly' : 'Release ' + bind('jump')
  if (pilot.fuel === 0 || pilot.v.y !== 0) return 'Land to refuel'
  const remaining = refillSeconds * (1 - pilot.fuel / 100)
  return 'Charging · ' + (Math.ceil(remaining * 10) / 10).toFixed(1) + 's'
})
const chomp = computed(() => {
  const boss = state.value?.chomp,
    local = me.value
  if (!boss || !local || local.dead || Math.hypot(local.p.x, local.p.z) > 40) return undefined
  return boss
})
const eggDanger = computed(
  () => !!chomp.value?.flight && inSplash(chomp.value.mark, ride.value?.p ?? me.value!.p),
)
const scores = computed(() => state.value?.teamScores ?? state.value?.ctf?.scores)
const signal = shallowRef<{ enemy: boolean; x: number; y: number; label: string }>()
let ping: TeamPing | undefined
let pingUntil = 0
let nextPing = 0
const cooling = ref(false)
const targetPoint = new Vector3()
function receivePing(value: TeamPing) {
  ping = value
  const now = performance.now()
  pingUntil = now + pingDuration * 1000
  if (value.from === id.value) nextPing = now + 1500
  tone(value.enemy ? 700 : 420, 0.13, value.enemy ? 350 : 830, 0.055)
}
function projectPing(now: number, world: View, s: State, player: Pilot) {
  cooling.value = now < nextPing
  if (!ping || now >= pingUntil) {
    signal.value = undefined
    return
  }
  const { at, enemy, from } = ping
  const distance = Math.round(targetPoint.copy(at).distanceTo(player.p))
  targetPoint.y += 0.5
  targetPoint.project(world.lens)
  const behind = targetPoint.z > 1 || targetPoint.z < -1
  const edge = behind
    ? targetPoint.x > 0
      ? -1
      : 1
    : Math.abs(targetPoint.x) > 0.64
      ? Math.sign(targetPoint.x)
      : 0
  const sender = from === player.id ? 'You' : (s.players[from]?.name ?? 'Team')
  const label =
    sender +
    ' · ' +
    (enemy ? 'Enemy' : 'Rally') +
    ' · ' +
    locationName(s, at, look.value) +
    ' · ' +
    distance +
    'm'
  signal.value = {
    enemy,
    x: edge ? 50 + edge * 23 : clamp(50 + targetPoint.x * 50, 27, 73),
    y: edge ? 45 : clamp(50 - targetPoint.y * 50 - 3, 28, 70),
    label: edge < 0 ? '◀ ' + label : edge > 0 ? label + ' ▶' : label,
  }
}
const badge = ref<Medal>('first')
const badgeIndex = ref(0)
const callsByMedal: Partial<Record<Medal, string>> = {
  noscope: 'No Scope',
  sky: 'Sky Strike',
  stick: 'Stick',
  quick: 'Quickdraw',
  long: 'Long Shot',
  reversal: 'Reversal',
}
const ribbon = ref('')
let ribbonUntil = 0
let lastAwards: number[] = []
const done = computed(() => !!state.value && state.value.winner !== -1)
const finale = computed(() => {
  const s = state.value
  if (!s || s.winner === -1) return undefined
  const names = winners.value.map((p) => p.name)
  return {
    outcome: s.winner === -2 ? 'draw' : won(s, id.value) ? 'win' : 'loss',
    title: s.winner === -2 ? 'Draw' : won(s, id.value) ? 'Victory!' : 'Defeat',
    names:
      s.ctf || s.teamScores || s.escort
        ? s.winner >= 0
          ? teams[s.winner] + ' wins'
          : ''
        : names.length > 2
          ? names.slice(0, 2).join(' · ') + ' +' + (names.length - 2)
          : names.join(' · '),
  } as const
})
function barking(seat: number) {
  const alien = state.value?.players[seat]?.alien
  return alien && alien.barkAge < 2.2 ? alien.bark : ''
}
const winners = computed(() => {
  const s = state.value
  return s && s.winner >= 0 ? s.players.filter((p) => won(s, p.id)) : []
})
const clock = computed(() => {
  const e = state.value?.escort
  const remaining = state.value?.time ?? 180
  const record =
    e?.attack && e.first === (state.value?.rules?.target ?? 3) * leg
      ? e.firstTime - e.elapsed
      : Infinity
  const t = Math.max(0, Math.ceil(Math.min(remaining, record)))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
})
const zoneText = computed(() => {
  const s = state.value!
  return s.owner === id.value
    ? 'Holding zone'
    : s.owner === -2
      ? 'Contested'
      : s.owner === -1
        ? 'Capture the zone'
        : s.players[s.owner].name + ' holds zone'
})
const room = computed(() => options.value.room)
const { copied, copyCode } = useInvite(room)
const live = () => !preparing.value && !paused.value && !done.value && !!view
function mouseAim(x: number, y: number, finger = false) {
  const power = view?.zoom.power ?? 1
  const sensitivity = finger
    ? touchLook / power
    : lookScale(
        settings,
        view?.zoom.amount ?? 0,
        power,
        view?.zoom.weapon === 'sniper',
        view?.zoom.focus,
      )
  if (!finger && settings.invert) y = -y
  const turn = x * mouseStep * sensitivity
  if (measuring.value) turnDegrees.value += (turn * 180) / Math.PI
  control.yaw += turn
  control.pitch = clamp(control.pitch - y * mouseStep * sensitivity, -1.23, 1.12)
}
function release() {
  measuring.value = false
  sprinting = crouching = false
  keys.clear()
  aim.reset()
  pending.clear()
  sources.clear()
  drag = false
  stick.value = { x: 0, y: 0 }
  showScores.value = false
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock()
}
let stopBeat: (() => void) | undefined
function silenceBeat() {
  stopBeat?.()
  stopBeat = undefined
}
function pause() {
  if (!done.value && !preparing.value) {
    skipReplay()
    stopEngine()
    silenceBeat()
    suit.reset()
    view?.environment?.listen(false)
    stopAnnouncer()
    paused.value = true
    release()
    unlock()
    session?.hold(control)
  }
}
async function lock() {
  const target = canvas.value
  if (touch || !target || document.pointerLockElement) return
  try {
    if (settings.raw) {
      try {
        await target.requestPointerLock({ unadjustedMovement: true })
        return
      } catch {
        if (!live() || target !== canvas.value || document.pointerLockElement) return
      }
    }
    await target.requestPointerLock()
  } catch {
    // Drag-to-look stays available when pointer lock is denied.
  }
}
function resume() {
  if (course?.complete) return
  view?.environment?.listen(true)
  paused.value = false
  last = performance.now()
  reset()
  if (!state.value?.escort?.setup) void lock()
}
function rename(name: string) {
  session?.rename(name)
  if (game) state.value = { ...game.state }
  emit('rename', name)
}
function keydown(e: KeyboardEvent) {
  if (
    lobby.value ||
    e.defaultPrevented ||
    e.metaKey ||
    (e.ctrlKey &&
      !e.code.startsWith('Control') &&
      !sources.has('ControlLeft') &&
      !sources.has('ControlRight'))
  )
    return
  if (e.code === 'Enter' && live() && game?.state.escort?.setup) {
    e.preventDefault()
    deploy()
    return
  }
  const code = mapping.value.get(e.code)
  if (!code || (!live() && code !== 'Escape' && code !== 'F3')) return
  if (e.code !== 'Escape' && e.target instanceof HTMLInputElement && !live()) return
  e.preventDefault()
  if (!e.repeat) startInput(e.code, code)
}
function keyup(e: KeyboardEvent) {
  stopInput(e.code)
}
function mouse(e: MouseEvent) {
  if (live() && (locked.value || drag)) mouseAim(e.movementX, e.movementY)
}
function lockChange() {
  const was = locked.value
  locked.value = document.pointerLockElement === canvas.value
  if (was && !locked.value && !disposed && !state.value?.escort?.setup) pause()
}
function blur() {
  if (live()) pause()
}
function down(e: PointerEvent) {
  if (!live()) return
  if (e.pointerType === 'touch') {
    const target = e.currentTarget
    if (!(target instanceof HTMLElement)) return
    target.setPointerCapture(e.pointerId)
    let x = e.clientX,
      y = e.clientY
    const move = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) {
        mouseAim((ev.clientX - x) * 2, (ev.clientY - y) * 2, true)
        x = ev.clientX
        y = ev.clientY
      }
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) {
        target.removeEventListener('pointermove', move)
        target.removeEventListener('lostpointercapture', end)
      }
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('lostpointercapture', end)
  } else {
    if (e.button === 0 || e.button === 2) void lock()
    drag = true
  }
}
function guided(control: TrainingControl) {
  return touch && course?.current?.control === control
}
function touchKey(e: PointerEvent, key: string) {
  const target = e.currentTarget
  if (!(target instanceof HTMLElement)) return
  target.setPointerCapture(e.pointerId)
  press(key)
  target.addEventListener('lostpointercapture', () => keys.delete(key), { once: true })
}
function up(e: PointerEvent) {
  if (e.pointerType !== 'touch') {
    drag = false
    for (const input of sources.keys()) if (input.startsWith('Mouse')) stopInput(input)
  }
}
// Render the selected camera immediately, including the first frame before
// the next simulation tick or room echo. Never change the shared pilot.
function cameraPose(current: State) {
  const pilot = current.players[id.value]
  if (pilot.ride >= 0 || pilot.dead || pilot.first === first.value) return current
  const players = current.players.slice()
  players[id.value] = { ...pilot, first: first.value }
  return { ...current, players }
}
function update(now: number) {
  if (!view || !session?.state || disposed) return
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1))
  last = now
  if (paused.value && session.state.winner === -1) {
    // Rooms keep ticking while the menu is up. Refresh scores without
    // drawing a full arena behind the menu or replaying old effects on resume.
    if (session.live) {
      state.value = session.state
      view.syncCover(session.state.integrity)
      session.takeShots()
    }
    frame = requestAnimationFrame(update)
    return
  }
  const snapshot = session.state
  const axis = (a: string, b: string) => Number(held(a)) - Number(held(b))
  control.forward = axis('KeyW', 'KeyS') - stick.value.y
  control.right = axis('KeyD', 'KeyA') + stick.value.x
  control.first = first.value
  control.zoom = !me.value?.dual && (aim.level > 0 || keys.has('Aim'))
  control.tank = pending.has('Digit1')
  control.damage = pending.has('Digit2')
  control.support = pending.has('Digit3')
  control.ability = !!snapshot.escort && pending.has('KeyY')
  if (ride.value || me.value?.dead) sprinting = crouching = false
  control.crouch = !ride.value && (crouching || held('ControlLeft'))
  control.sprint = !touch && !ride.value && !snapshot.escort && (sprinting || settings.autoSprint)
  control.slot1 = pending.has('Slot1')
  control.slot2 = pending.has('Slot2')
  control.repulse = !course && pending.has('KeyL')
  control.wall = !course && pending.has('KeyN')
  control.drop = !course && pending.has('KeyU')
  control.grapple = !course && !snapshot.escort && !ride.value && pending.has('KeyF')
  control.dual = pending.has('KeyX')
  control.altFire = held('KeyT')
  control.altTap = pending.has('KeyT')
  control.dance = pending.has('KeyB') && !ride.value && !me.value?.dead
  control.ping = !course && pending.has('KeyP') && !me.value?.dead && !cooling.value
  control.swap = pending.has(snapshot.escort ? 'KeyG' : 'KeyQ')
  control.ultimate = !!snapshot.escort && pending.has('KeyQ')
  control.take = pending.has('KeyE')
  control.descend = ride.value?.kind === 'plane' && held('KeyC')
  control.melee = !control.descend && pending.has('KeyC')
  control.grenade = !snapshot.escort && pending.has('KeyG')
  control.changeBomb = pending.has('KeyH')
  control.reload = pending.has('KeyR')
  control.jump = (!ride.value || !!ride.value.mech) && pending.has('Space')
  control.fly = held('Space')
  control.fire = held('KeyJ')
  control.fireTap = pending.has('KeyJ')
  control.rocket = ride.value?.kind === 'plane' && pending.has('Rocket')
  control.dash = held('ShiftLeft')
  const aimStep = dt / view.zoom.power
  control.yaw += axis('ArrowRight', 'ArrowLeft') * aimStep * 2.7
  control.pitch = clamp(control.pitch + axis('ArrowUp', 'ArrowDown') * aimStep * 1.7, -1.23, 1.12)
  const pace = snapshot.campaign?.orders.pace ?? 1
  if (session.step(control, { now, dt, highRefresh: view.highRefresh })) pending.clear()
  const shots = session.takeShots()
  view.syncCover(snapshot.integrity, control.yaw)
  view.syncDoors?.(snapshot)
  let best: Shot | undefined
  for (const shot of shots) {
    view.shot(shot)
    if (shot.mend && shot.id === id.value) {
      notice.value = '+' + Math.ceil(shot.mend) + ' HP'
      noticeUntil = now + 380
      tone(680, 0.075, 870, 0.025, 'triangle')
    }
    if (shot.id === id.value && !shot.extra && shot.kind !== 'pop' && shot.kind !== 'jelly') {
      if (shot.offhand) leftFiredAt = now
      else firedAt = now
    }
    if (
      shot.id === id.value &&
      shot.hit !== id.value &&
      shot.ko &&
      (!best || (shot.chain ?? 1) >= (best.chain ?? 1))
    )
      best = shot
    if (shot.id === id.value && (shot.hit >= 0 || shot.chomp) && shot.hit !== id.value) {
      hitIndex.value++
      hitUntil = now + 135
      if (shot.crack || shot.critical) {
        notice.value = shot.critical ? 'Critical!' : 'Shield break'
        noticeUntil = now + 550
      }
    }
  }
  const player = snapshot.players[id.value]
  let special: string | undefined
  if (!course) {
    const awards = player.report.awards
    if (awards.some((n, index) => n > (lastAwards[index] ?? 0))) {
      const fresh = medalIds.filter((_, index) => awards[index] > (lastAwards[index] ?? 0))
      lastAwards = awards.slice()
      badge.value = fresh.find((key) => callsByMedal[key]) ?? fresh.at(-1) ?? 'first'
      badgeIndex.value++
      special = callsByMedal[badge.value]
      ribbon.value = fresh.map((key) => medals[key][0]).join(' · ')
      ribbonUntil = now + 2200
      tone(610, 0.18, 1080, 0.04)
    } else if (now > ribbonUntil) ribbon.value = ''
  }
  damage.advance(player, shots, dt)
  // A single blast can award several KOs. Play just the highest one.
  if (best && !paused.value) {
    knockout.value = snapshot.players[best.hit]?.name ?? 'Opponent'
    chain.value = best.chain ?? 1
    knockoutUntil = now + 1450
    void announce(special && chain.value === 1 ? special : call.value)
  }
  if (now > noticeUntil) notice.value = ''
  if (now > knockoutUntil) knockout.value = ''
  hit.value = now < hitUntil
  // Stop repainting both reticles once the recoil is below a tenth of a pixel.
  leftKick.value = now - leftFiredAt < 400 ? Math.exp(-(now - leftFiredAt) / 68) : 0
  kick.value = now - firedAt < 400 ? Math.exp(-(now - firedAt) / 68) : 0
  if (player.dance && snapshot.winner === -1) {
    stopBeat ??= heartbeat(player.dance)
  } else silenceBeat()
  const vehicle = snapshot.vehicles[player.ride]
  if (vehicle) {
    if (!ride.value) {
      sound('latch', 0.5)
      aim.reset()
    }
    if (vehicle.mech) {
      const m = vehicle.mech,
        last = ride.value?.mech
      if (last) {
        if (m.windup && !last.windup) sound('latch', 0.48, -0.1, 0.58)
        if (last.windup && !m.windup && vehicle.v.y > 0) {
          sound('boost', 0.62, 0, 0.67)
          tone(117, 0.45, 660, 0.06, 'triangle')
        }
        if (m.diving && !last.diving) tone(615, 0.36, 51, 0.085, 'triangle')
        if (m.landed > last.landed) sound('pop', 0.48, 0, 0.62)
        if (Math.floor(m.stride / Math.PI) !== Math.floor(last.stride / Math.PI)) {
          sound('step', 0.51, Math.cos(m.stride) * 0.32, 0.55)
          sound('latch', 0.21, 0, 0.58, 0.034)
        }
      } else {
        tone(74, 0.68, 296, 0.09, 'triangle')
        sound('latch', 0.58, 0.3, 0.72, 0.18)
      }
    }
    if (vehicle.boost && !ride.value?.boost) sound('boost', 0.34)
    if (
      vehicle.airframe &&
      vehicle.airframe.rollCooldown > (ride.value?.airframe?.rollCooldown ?? 0)
    )
      sound('boost', 0.32, vehicle.airframe.rollSide * 0.65, 1.42)
    if (ride.value && vehicle.kind !== ride.value.kind) stopEngine()
    engine ??= motor(vehicle.kind === 'plane')
    engine?.drive(
      vehicle.kind !== 'buggy',
      Math.hypot(vehicle.v.x, vehicle.v.y, vehicle.v.z),
      vehicle.boost,
    )
  } else if (engine) stopEngine()
  if (player.warp > (me.value?.warp ?? 0)) {
    sound('boost', 0.4, 0, 1.22)
    tone(380, 0.52, 1490, 0.072)
    aim.reset()
  }
  if (snapshot.campaign) {
    hearAliens(snapshot, player)
    const line = snapshot.campaign.speech?.line
    if (line && line !== state.value?.campaign?.speech?.line) babble(line)
    const { noise } = snapshot.campaign
    if (noise && noise.count !== state.value?.campaign?.noise?.count) eerie(noise.kind)
    adjustTorch(snapshot)
  }
  if (me.value?.dead && !player.dead) {
    control.yaw =
      snapshot.escort || snapshot.campaign ? player.yaw : Math.atan2(-player.p.x, player.p.z)
    control.pitch = look.value.coastal && first.value ? -0.095 : -0.15
  }
  if (me.value) {
    if (snapshot.winner === -1) suit.update(me.value, player, now, !!knockout.value)
    if (!me.value.dead && !player.dead) {
      if (!me.value.jetLocked && player.jetLocked) tone(310, 0.18, 110, 0.05, 'triangle')
      if (me.value.jetLocked && me.value.fuel < 100 && player.fuel === 100)
        tone(650, 0.17, 1140, 0.045, 'triangle')
    }
    if (me.value.dual !== player.dual) {
      aim.reset()
      keys.delete('Aim')
      if (!player.dual) keys.delete('KeyT')
      sound('latch', 0.35, -0.5, player.dual ? 1.2 : 0.84)
    }
    const switching = player.swapTime > me.value.swapTime
    if (switching) {
      sound('latch', 0.23, 0.32, 0.74)
      sound('latch', 0.3, 0.12, 1.25, player.swapTime * 0.74)
    } else if (me.value.reload && !player.reload) sound('latch', 0.32, 0.26, 1.22)
    if (me.value.slot !== player.slot || switching || player.dead) aim.reset()
  }
  const aiming = { ...player, yaw: control.yaw, pitch: control.pitch }
  hookAim.value = course ? undefined : hookTarget(aiming, snapshot, view.blocks)
  const mainBloom = player.slots[player.slot].kind === 'bloom'
  if (
    player.ride < 0 &&
    (mainBloom || (player.dual && player.slots[1 - player.slot].kind === 'bloom'))
  ) {
    const target = sightTarget(aiming, snapshot.players, view.blocks, snapshot.chomp, !mainBloom)
    onTarget.value = target !== undefined
    crystalCount.value = snapshot.orbs.filter(
      (o) => o.kind === 'bloom' && o.attached === target,
    ).length
  } else if (player.zoom && player.slots[player.slot].kind === 'sniper') {
    const reading = scopeReading(aiming, snapshot, view.blocks)
    range.value = reading.range
    elevation.value = Math.round((aiming.pitch * 180) / Math.PI)
    onTarget.value = reading.tracked
  } else
    onTarget.value =
      !vehicle?.mech && underSight(aiming, snapshot.players, view.blocks, snapshot.chomp)
  // Render between simulation ticks. Keep live look input and hit detection
  // on the authoritative state, including during camera and weapon changes.
  const scene = session.pose(control, view.blocks, now) ?? snapshot
  labels.value = view.draw(cameraPose(scene), control, dt * pace, now / 1000, damage.impact, {
    deep: aim.level === 2,
    lowered: settings.lowered,
    torch: torch.value,
  })
  if (replayEnabled && !course && replayScreen.value && !connectionStatus.value) {
    if (snapshot.winner !== -1 || (me.value?.dead && !player.dead)) skipReplay()
    else if (player.dead) {
      if (me.value && !me.value.dead) replay.capture(view.canvas, now, true)
      replaying.value = replay.play(replayScreen.value, now)
    } else replay.capture(view.canvas, now)
  }
  if (player.team >= 0) projectPing(now, view, snapshot, player)
  if (beacon && course) mark.value = beacon(course, player, now)
  if (props.campaign) pointTheWay(props.campaign, snapshot, player, now)
  record(now)
  zoomAmount.value = view.zoom.amount
  scopeKind.value = view.zoom.weapon
  scopeFocus.value = view.zoom.focus
  const mainHand = player.slots[player.slot]
  if (mainHand.kind === scopeKind.value) scopeAmmo.value = mainHand.ammo
  padLabels.value = view.padLabels
  markers.value = view.objectives
  if (snapshot.escort) {
    const e = snapshot.escort,
      prev = state.value?.escort
    if (e.attack !== prev?.attack) {
      if (e.setup) unlock()
      signal.value = ping = undefined
      nextPing = 0
      control.pitch = -0.1
      aim.reset()
    }
    if (e.setup > 0) control.yaw = player.yaw
    if (e.stage !== (prev?.stage ?? 0) || (e.delivered && !prev?.delivered))
      tone(560, 0.52, 1320, 0.09, 'triangle')
    if (e.grace && !prev?.grace) tone(650, 0.58, 205, 0.1)
    const kit = player.kit!,
      previous = me.value?.kit
    if (previous && !player.dead && !e.setup) {
      if (kit.charge === 100 && previous.charge < 100) {
        tone(620, 0.4, 1240, 0.085, 'triangle')
        notice.value = ultimates[kit.role] + ' ready'
        noticeUntil = now + 1200
      }
      if (kit.ultimate > previous.ultimate) {
        tone(220, 0.7, 1480, 0.14, 'triangle')
        notice.value = ultimates[kit.role] + ' active'
        noticeUntil = now + 800
      }
      if (kit.cooldown > previous.cooldown)
        tone(kit.role === 'Tank' ? 210 : 330, 0.34, kit.role === 'Tank' ? 38 : 660, 0.1, 'triangle')
      if (!kit.cooldown && previous.cooldown && !me.value?.dead) tone(440, 0.1, 710, 0.035)
    }
    if (player.kit?.role === 'Support' && !player.dead && !e.setup) {
      const beat = player.kit.active ? 3 : 2
      const step = Math.floor(e.elapsed * beat)
      if (step !== Math.floor((prev?.elapsed ?? 0) * beat)) {
        const note = (player.kit.active ? [196, 294, 392, 330] : [164, 247, 330, 247])[step % 4]
        tone(note, 0.16, note, 0.027, 'triangle')
      }
    }
  }
  if (snapshot.ctf && snapshot.ctf.event !== lastEvent) {
    lastEvent = snapshot.ctf.event
    const danger = snapshot.ctf.flags[player.team].carrier >= 0
    tone(danger ? 690 : 540, 0.32, danger ? 310 : 1080, 0.055, 'triangle')
  }
  state.value = {
    ...snapshot,
    ...(snapshot.escort && { escort: { ...snapshot.escort } }),
    ...(snapshot.campaign && { campaign: { ...snapshot.campaign } }),
    ...(snapshot.valley && {
      valley: {
        ...snapshot.valley,
        passports: snapshot.valley.passports.map((p) => ({ ...p })),
      },
    }),
    ...(snapshot.chomp && { chomp: { ...snapshot.chomp } }),
    vehicles: snapshot.vehicles.map((v) => ({
      ...v,
      mech: v.mech && { ...v.mech },
      airframe: v.airframe && { ...v.airframe },
    })),
    players: snapshot.players.map((p) => ({
      ...p,
      ...(p.kit && { kit: { ...p.kit } }),
      offhand: { ...p.offhand },
    })),
  }
  showTip.value = !snapshot.escort && !course && now - started < 4500
  intro.value = !snapshot.escort && !course && !props.campaign && now - started < introLength * 1000
  if (course?.complete) {
    localStorage.setItem(earnedKey(course.mission), 'yes')
    pause()
    tone(480, 0.55, 1440, 0.09)
    return
  }
  if (done.value) {
    unlock()
    release()
    paused.value = false
    stopEngine()
    suit.reset()
    view?.environment?.listen(false)
    if (!course) emit('record', player, won(snapshot, id.value), options.value.mode)
    tone(300, 0.8, won(snapshot, id.value) ? 1200 : 140, 0.1)
    intro.value = false
    present(snapshot)
    return
  }
  frame = requestAnimationFrame(update)
}
// Keep the arena alive behind the result for a short, input-free victory shot.
// It renders a calmed copy of the final tick and never steps the simulation.
function present(final: State) {
  const stage = view
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!stage || course || props.campaign) return
  const cast = finaleCast(final, id.value)
  const scene = finaleState(cameraPose(final))
  revealed.value = still
  let opened = 0,
    before = 0
  const step = (now: number) => {
    if (disposed || view !== stage || preparing.value || !done.value) return
    opened ||= now
    const age = (now - opened) / 1000
    if (age >= finaleHold) revealed.value = true
    stage.draw(scene, control, Math.min(0.1, before ? (now - before) / 1000 : 0), now / 1000, 0, {
      finale: { cast, age, still },
    })
    before = now
    if (!still && age < finaleLength) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}
function begin(data: State, layout: Layout) {
  preparing.value = true
  revealed.value = true
  intro.value = false
  skipReplay()
  reset()
  lastAwards = data.players[id.value].report.awards.slice()
  ribbon.value = ''
  signal.value = ping = undefined
  nextPing = 0
  try {
    view = new View(
      canvas.value!,
      { ...options.value, skin: data.players[id.value].skin },
      id.value,
      layout,
    )
  } catch (error) {
    console.error(error)
    emit('exit', 'Could not start 3D graphics. Check that WebGL 2 is enabled.')
    return
  }
  control.yaw = data.players[id.value].yaw
  first.value =
    localStorage.getItem('firstPerson') === null
      ? !look.value.openCourt
      : localStorage.getItem('firstPerson') === 'true'
  control.pitch = look.value.coastal && first.value ? -0.095 : -0.1
  if (course) {
    beacon = academyMarker(view)
    first.value = true
    control.pitch = data.players[0].pitch
  } else if (props.campaign) {
    const stage = view
    beacons = Array.from({ length: beaconCount }, () => academyMarker(stage))
    view.arena.boundary.visible = false
    first.value = true
  }
  preparePilot()
  prepareAnnouncer()
  // Build rigs while the panorama and GLBs load. Warm the actual render targets
  // before the local clock starts. Online snapshots keep arriving during setup.
  const loading = view
  loading.syncCover(data.integrity)
  loading.draw(cameraPose(data), control, 0, performance.now() / 1000, 0, { preparing: true })
  const deadline = performance.now() + (game ? 260 : 100)
  function warm(now: number) {
    if (disposed || loading !== view) return
    if (!loading.arena.skyReady() && now < deadline) {
      frame = requestAnimationFrame(warm)
      return
    }
    loading.syncCover((session?.state ?? data).integrity)
    loading.draw(cameraPose(session?.state ?? data), control, 0, now / 1000, 0)
    frame = requestAnimationFrame((time) => {
      if (disposed || loading !== view) return
      preparing.value = false
      last = started = time
      update(time)
    })
  }
  frame = requestAnimationFrame(warm)
}
const timeout = setTimeout(() => {
  if (!view) emit('exit', 'Connection timed out. Check that the arena server is running.')
}, 12_000)
onMounted(() => {
  window.addEventListener('mousedown', buttons)
  window.addEventListener('mouseup', buttons)
  window.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  document.addEventListener('pointerlockchange', lockChange)
  window.addEventListener('blur', blur)
  window.addEventListener('mousemove', mouse)
  window.addEventListener('pointerup', up)
  if (!props.config.online) {
    game = Game.start(options.value, props.draft, props.campaign)
    game.onPing = receivePing
    if (props.act) game.startAct(props.act)
    if (props.mission) course = new Course(props.mission, game.state)
    session = new LocalMatch(game, () => {
      if (!course) return false
      const previous = course.index
      course.advance()
      if (previous !== course.index) tone(560, 0.2, 930, 0.07, 'triangle')
      return course.complete
    })
    begin(game.state, compileArena(game.options, props.draft))
    return
  }
  session = hosted = new RoomMatch(
    props.config,
    props.play,
    {
      switch: (next) => emit('switch', next),
      welcome({ options: agreed, id: seat, layout }, data, resuming) {
        clearTimeout(timeout)
        options.value = agreed
        id.value = seat
        if (resuming && view) {
          view.syncCover(data.integrity)
          return
        }
        lobby.value = undefined
        rematch.value = false
        if (view) {
          cancelAnimationFrame(frame)
          view.destroy()
          release()
          paused.value = false
          state.value = undefined
          Object.assign(control, input())
          lastEvent = 0
        }
        begin(data, layout)
      },
      ping: receivePing,
      lobby(seat, party) {
        clearTimeout(timeout)
        lobby.value = { seat, party }
        const mine = party.members.find((member) => member.id === seat.id)
        if (mine && mine.skin !== props.config.skin) emit('equip', mine.skin)
      },
      status(message) {
        skipReplay()
        connectionStatus.value = message
        if (message) release()
      },
      exit(reason) {
        if (!disposed) emit('exit', reason)
      },
    },
    props.ticket,
  )
  hosted.connect()
})
onUnmounted(() => {
  disposed = true
  skipReplay()
  clearTimeout(timeout)
  cancelAnimationFrame(frame)
  unlock()
  session?.close()
  stopEngine()
  suit.reset()
  silenceBeat()
  stopAnnouncer()
  view?.destroy()
  window.removeEventListener('mousedown', buttons)
  window.removeEventListener('mouseup', buttons)
  window.removeEventListener('wheel', wheel)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  document.removeEventListener('pointerlockchange', lockChange)
  window.removeEventListener('blur', blur)
  window.removeEventListener('mousemove', mouse)
  window.removeEventListener('pointerup', up)
})
</script>
<template>
  <PartyLobby
    v-if="lobby && (!state || rematch)"
    v-bind="lobby"
    :rematch="rematch"
    :progress="progress"
    @exit="emit('exit')"
    :offline="!!connectionStatus"
    @rename="rename"
    @action="hosted?.act($event)"
  />
  <div v-if="connectionStatus" role="status" class="reconnecting">{{ connectionStatus }}</div>
  <main
    :inert="!!lobby && (!state || rematch)"
    class="arena visor"
    :class="{
      'guide-pickup': guided('KeyE'),
      scopedSniper,
      lowered: settings.lowered && !ride && !me?.dance && !me?.dead,
      preparing,
      replaying: replaying && !showScores,
      finale: done && !revealed,
    }"
    :data-view="me?.dance ? 'dance' : ride ? 'vehicle' : first ? 'first-person' : 'third-person'"
  >
    <canvas
      ref="canvas"
      aria-label="Arena"
      @pointerdown="down"
      @contextmenu.prevent
      @auxclick.prevent
      @pointercancel="up"
    ></canvas>
    <section
      v-show="replaying && !showScores"
      class="elimination"
      aria-label="Elimination replay"
      :class="{ inset: state?.escort }"
    >
      <canvas ref="replayScreen" aria-hidden="true"></canvas>
      <strong>Elimination replay</strong>
      <button type="button" @click="skipReplay">
        Skip replay{{ touch ? '' : ' · ' + bind('jump') }}
      </button>
    </section>
    <div v-if="showFps && !paused" class="frame-meter">{{ reading }}</div>
    <template v-if="state && me && active && !rematch">
      <div
        v-for="(label, i) in padLabels"
        :key="i"
        class="pad-label"
        :style="{ left: label.x + '%', top: label.y + '%', color: label.color }"
      >
        {{ label.name }}
      </div>
      <div v-if="me.warp" class="warp-flash" :style="{ opacity: me.warp }"></div>
      <!-- Build the sight with the weapon so the first zoom frame only reveals it. -->
      <ZoomSight
        :kind="scopeKind"
        :amount="zoomAmount"
        :focus="scopeFocus"
        :ammo="scopeAmmo"
        :range="range"
        :elevation="elevation"
        :kick="zoomAmount ? kick : 0"
        :on-target="!!zoomAmount && onTarget"
      />
      <div
        v-for="mark in markers"
        :key="mark.key"
        class="map-marker"
        :class="{ west: mark.edge < 0, east: mark.edge > 0, sunseed: mark.key === 'sunseed' }"
        :style="{
          left:
            mark.key === 'sunseed' && !mark.edge
              ? 'clamp(4.6em, ' + mark.x + '%, 100% - 4.6em)'
              : mark.x + '%',
          top: mark.key === 'sunseed' ? 'max(var(--clearance), ' + mark.y + '%)' : mark.y + '%',
          color: mark.color,
        }"
      >
        <Sun v-if="mark.key === 'sunseed'" />{{ mark.text }}
      </div>
      <template v-if="!me.dance && (!scopedSniper || touch)">
        <button v-if="site" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">{{ bind('use') }}</kbd>{{ site.label }}
        </button>
        <button v-else-if="terminal && !terminal.timer" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">{{ bind('use') }}</kbd>Raise barrier · 10s
        </button>
        <template v-else-if="matchingPad">
          <button class="pickup" @click="tap('KeyX')">
            <kbd v-if="!touch">{{ bind('pair') }}</kbd>Pair {{ gear[active.kind].name }}
            <small>Replaces {{ gear[me.slots[1 - me.slot].kind].name }}</small>
          </button>
          <button class="pickup restock" @click="tap('KeyE')">
            <kbd v-if="!touch">{{ bind('use') }}</kbd>Restock {{ gear[active.kind].name }}
          </button>
        </template>
        <button v-else-if="pad" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">{{ bind('use') }}</kbd>{{
            pad.kind === 'refill' ? 'Resupply' : 'Take ' + gear[pad.kind].name
          }}
          <small v-if="pad.kind === 'arc'">Three pulses · Chain via gear</small>
          <small v-if="pad.kind === 'thorn'">Arcing slug · Heavy melee</small>
          <small v-if="pad.kind === 'striker'">Tap for three rounds</small>
          <small v-else-if="pad.kind === 'flux'">Hold fire to charge</small>
          <small v-else-if="pad.kind === 'aurora'">Hold to build speed</small>
          <small v-else-if="pad.kind === 'meteor'">Early impacts bounce once</small>
          <small v-else-if="pad.kind === 'dragon'">Short range · Lingering burn</small>
        </button>
        <button v-else-if="salvage && !nearby" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">{{ bind('use') }}</kbd> Recover {{ gear[salvage.kind].name }}
          <small>{{ salvage.ammo }} loaded · {{ salvage.reserve }} spare</small>
        </button>
        <button class="pickup vehicle-prompt" v-else-if="nearby" @click="tap('KeyE')">
          <kbd v-if="!touch">{{ bind('use') }}</kbd>
          {{
            nearby.seat !== 'driver'
              ? 'Join ' + nearby.seat + ' seat'
              : nearby.kind === 'buggy'
                ? 'Drive'
                : 'Pilot'
          }}
          ·
          {{ rides[nearby.kind].name }}
        </button>
      </template>
      <ShieldHud
        :pilot="me"
        :impact="damage.impact"
        :incoming="damage.incoming"
        :yaw="control.yaw"
      />
      <div
        v-for="l in labels"
        :key="l.id"
        class="enemy"
        :class="{ friendly: me.team >= 0 && state.players[l.id]?.team === me.team }"
        :style="{ left: l.x + '%', top: l.y + '%' }"
      >
        <q v-if="barking(l.id)" class="bark">{{ barking(l.id) }}</q>
        {{ l.name }}
        <small v-if="outfit(state.players[l.id].skin).title" class="player-title">{{
          styles.title[outfit(state.players[l.id].skin).title]
        }}</small>
        <div><i :style="{ width: l.shield + '%', background: '#68edff' }"></i></div>
        <div><i :style="{ width: l.health + '%', background: l.immune ? '#55eaff' : '' }"></i></div>
      </div>
      <ValleyHud
        v-if="state.valley && !paused && !done && !course"
        :state="state"
        :me="me"
        :busy="!!knockout || eggDanger"
        :waypoint="destination ? stops.find((stop) => stop.name === destination) : undefined"
      />
      <EscortHud
        v-if="state.escort && !done && !paused && !showScores"
        :e="state.escort"
        :state="state"
        :me="me"
        :clock="clock"
        :touch="touch"
        :local="!options.online"
        @tap="tap"
        @deploy="deploy"
      >
        <button class="draft-menu" aria-label="Pause" @click="pause">
          <Pause fill="currentColor" />
        </button>
        <button v-if="room" class="draft-menu" @click="copyCode">
          Room {{ room }}<Check v-if="copied" /><Copy v-else />
        </button>
      </EscortHud>
      <FlagHud
        v-else-if="scores"
        :scores="scores"
        :target="options.rules?.target ?? targets[options.mode]"
        :ctf="state.ctf"
        :ball="state.ball?.carrier"
        :me="me"
        :clock="course ? '∞' : clock"
      />
      <div v-else-if="!course && !campaign && !state.escort" class="match-info">
        <span>{{ modes[options.mode] }}</span><strong>{{ clock }}</strong
        ><span
          >{{ Math.floor(me.score) }} / {{ options.rules?.target ?? targets[options.mode] }}</span
        >
      </div>
      <div class="objective" v-if="options.mode === 1 && !course">{{ zoneText }}</div>
      <div v-if="ribbon" class="ribbon" role="status" aria-label="Combat medal">
        <CombatBadge :key="badgeIndex" :medal="badge" />{{ ribbon }}
      </div>
      <button
        v-if="(scores || state.escort) && !course"
        class="call-button"
        :disabled="cooling || !!me.dead"
        aria-label="Ping enemy or location"
        :title="'Team ping · ' + bindings('ping')"
        @click="tap('KeyP')"
      >
        <MapPin /><span v-if="!touch">{{ bind('ping') }}</span>
      </button>
      <div
        v-if="signal"
        role="status"
        aria-label="Team ping"
        class="signal"
        :class="{ hostile: signal.enemy }"
        :style="{ left: signal.x + '%', top: signal.y + '%' }"
      >
        <TriangleAlert v-if="signal.enemy" /><MapPin v-else />{{ signal.label }}
      </div>
      <button v-if="!state.escort?.setup" class="pause" aria-label="Pause" @click="pause">
        <Pause fill="currentColor" />
      </button>
      <button class="room" v-if="room && !state.escort?.setup" @click="copyCode">
        Room {{ room }}<Check v-if="copied" /><Copy v-else />
      </button>
      <section v-if="chomp" class="chomp" aria-label="Major Chomp" :class="{ targeted: eggDanger }">
        <b>Major Chomp</b>
        <span v-if="chomp.wait">Hatches in {{ Math.ceil(chomp.wait) }}s</span>
        <template v-else>
          <span>{{ chomp.life }} HP</span>
          <i
            role="meter"
            aria-label="Dinosaur health"
            :aria-valuenow="chomp.life"
            :aria-valuemax="chompHealth"
            aria-valuemin="0"
          >
            <i :style="{ width: (100 * chomp.life) / chompHealth + '%' }"></i>
          </i>
        </template>
      </section>
      <div v-if="eggDanger" class="egg-alert" role="alert">Egg incoming · Dodge!</div>
      <div class="feed" v-if="state.feedTime > 0">{{ state.feed }}</div>
      <MatchReticle
        v-if="!me.dance && !me.dead && (!ride || canShoot(me, ride))"
        :me="me"
        :active="active"
        :ride="ride"
        :yaw="control.yaw"
        :incoming="damage.incoming"
        :on-target="onTarget"
        :hooked="!!hookAim && !scopedSniper"
        :kick="kick"
        :left-kick="leftKick"
        :zoom-amount="zoomAmount"
        :crystal-count="crystalCount"
        :hit="hit ? hitIndex : undefined"
        :finish="!!knockout"
      />
      <MotionTracker
        :state="state"
        :me="me"
        :yaw="control.yaw"
        :zone="options.mode === 1"
        :location="locationName(state, me.p, look)"
      />
      <RideDashboard
        v-if="ride"
        :ride="ride"
        :me="me"
        :state="state"
        :next-seat="nextSeat"
        :roll-label="rollLabel"
        :touch="touch"
      />
      <MatchLoadout
        v-else-if="!me.dance"
        :me="me"
        :active="active"
        :escort="!!state.escort"
        :online="options.online"
        :holding-ball="holdingBall"
        :pairable="!!compatible && !matchingPad"
        :touch="touch"
      />
      <div
        v-if="
          !ride &&
          !me.dual &&
          active.kind === 'flux' &&
          !me.reload &&
          active.ammo &&
          (me.flux.vent || me.flux.charge === 1)
        "
        class="reload"
      >
        {{ me.flux.vent ? 'Venting…' : 'Release to fire' }}
      </div>
      <div
        v-if="
          !ride &&
          !me.dual &&
          !me.dead &&
          !me.reload &&
          active.ammo &&
          heatsUp(active.kind) &&
          me[active.kind].vent
        "
        class="reload"
      >
        Venting…
      </div>
      <div
        v-if="!ride && !me.dual && (me.reload || (!active.ammo && !active.reserve))"
        class="reload"
      >
        {{ me.reload ? 'Reloading…' : me.vacant >= 0 ? 'Empty · Find gear' : 'Empty · Swap gear' }}
      </div>
      <div
        class="abilities"
        v-if="!ride && !me.dance && !state.escort"
        :class="{ depleted: me.jetLocked && me.fuel < 100 }"
      >
        <span v-if="jetStatus" class="jet-status">{{ jetStatus }}</span>
        <i
          class="fuel-track"
          role="meter"
          aria-label="Jetpack fuel"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.floor(me.fuel)"
          ><b :style="{ width: me.fuel + '%' }"></b
        ></i>
        <div>
          <ChevronsRight />{{
            me.sprint
              ? 'Sprint'
              : me.dash > 0
                ? me.dash.toFixed(1) + 's'
                : !touch
                  ? bind('dash') + ' · Dash'
                  : 'Dash'
          }}
        </div>
        <div
          v-if="!course && !touch"
          class="hook-status"
          :class="{ anchored: extended(me.grapple) || hookAim }"
        >
          <span
            >{{ bind('grapple') }} ·
            {{
              extended(me.grapple)
                ? 'Release'
                : me.hookCooldown
                  ? me.hookCooldown.toFixed(1) + 's'
                  : hookAim && retrievable(hookAim.kind)
                    ? 'Retrieve'
                    : 'Grapple'
            }}</span
          >
        </div>
        <div class="jet-fuel">
          <Rocket /><span>{{ Math.floor(me.fuel) }}%</span>
        </div>
      </div>
      <div
        v-if="!course && !ride && !me.dead && !me.dance && !scopedSniper"
        class="field-kit"
        :class="{ mobile: touch }"
      >
        <template v-if="touch">
          <button
            aria-label="Crouch or slide"
            :aria-pressed="me.crouched"
            @pointerdown="touchKey($event, 'ControlLeft')"
          >
            {{ me.slideTime ? 'Slide' : 'Duck' }}
          </button>
          <template v-if="!state.escort">
            <button aria-label="Repulsor" :disabled="!!me.pushTime" @click="tap('KeyL')">
              {{ me.pushTime ? me.pushTime.toFixed(1) : 'Push' }}
            </button>
            <button aria-label="Drop wall" :disabled="!!me.wallTime" @click="tap('KeyN')">
              {{ me.wallTime ? Math.ceil(me.wallTime) : 'Wall' }}
            </button>
            <button
              v-if="!holdingBall"
              :disabled="me.vacant >= 0 && !carried(state, me)"
              @click="tap('KeyU')"
            >
              {{ carried(state, me) ? 'Pass' : 'Drop' }}
            </button>
          </template>
        </template>
        <template v-else>
          <span :class="{ lit: me.crouched }"
            >{{ bind('crouch') }} · {{ me.slideTime ? 'Slide' : 'Duck' }}</span
          >
          <template v-if="!state.escort">
            <span :class="{ cool: me.pushTime }"
              >{{ bind('repulse') }} ·
              {{ me.pushTime ? me.pushTime.toFixed(1) + 's' : 'Push' }}</span
            >
            <span :class="{ cool: me.wallTime }"
              >{{ bind('wall') }} · {{ me.wallTime ? Math.ceil(me.wallTime) + 's' : 'Wall' }}</span
            >
            <span v-if="me.vacant < 0 || carried(state, me)" :class="{ lit: carried(state, me) }"
              >{{ bind('drop') }} · {{ carried(state, me) ? 'Pass' : 'Drop' }}</span
            >
          </template>
        </template>
      </div>
      <div v-if="me.dance && !me.dead" class="dance-status" role="status">
        <Music2 /> Heartbeat <span>{{ touch ? 'Tap ♫ to stop' : bind('dance') + ' to stop' }}</span>
      </div>
      <div class="tip" v-else-if="!me.dead && !holdingBall && showTip && !pad && !nearby && !ride">
        <strong v-if="!intro && !campaign"
          >{{ draft?.name ?? maps[options.map] }} ·
          {{ goal(options.mode, options.rules?.target) }}</strong
        >
        <span v-if="look.hint">{{
          look.hint.replace('{pilot}', touch ? 'Tap Pilot' : bind('use') + ' to pilot')
        }}</span>
        <span v-else-if="!touch"
          >{{ bind('fire') }} to fire · {{ bind('jump') }} jump / hold to fly ·
          {{ bind('use') }} board / pick up · {{ bind('melee') }} melee ·
          {{ bind('camera') }} camera · {{ bind('dance') }} dance</span
        >
        <span v-else>Drag to aim · Tap ↑ to jump · Hold to fly</span>
      </div>
      <TouchControls
        v-if="touch"
        v-model:stick="stick"
        :me="me"
        :active="active"
        :ride="ride"
        :escort="!!state.escort"
        :online="options.online"
        :holding-ball="holdingBall"
        :training="!!course"
        :cue="course?.current?.control"
        :hook-ready="!!hookAim"
        :zoom-level="aim.level"
        :next-seat="nextSeat"
        :roll-label="rollLabel"
        :torch="hasTorch ? torch : undefined"
        @tap="tap"
        @press="press"
        @lift="keys.delete($event)"
      />
      <div
        v-if="knockout"
        :key="me.kos"
        class="knockout"
        :class="{ combo: chain > 1 }"
        role="status"
      >
        <b>{{ call }}</b>
        <strong v-if="chain > 1">×{{ chain }}</strong>
        <span>{{ knockout }}</span>
      </div>
      <div v-else-if="notice" class="knockout break">{{ notice }}</div>
      <div v-if="me.dead > 0 && !state.escort" class="respawn">
        Respawning in {{ Math.ceil(me.dead) }}
      </div>
      <output v-if="measuring" class="turn-meter"
        >Mouse turn · {{ Math.round(Math.abs(turnDegrees)) }}° / 360° · Esc to finish</output
      >
      <AcademyHud
        v-if="course"
        :course="course"
        :task="course.current"
        :index="course.index"
        :mark="mark"
        :score="me.score"
        :paused="paused"
        :touch="touch"
        @resume="resume"
        @train="emit('train', $event)"
        @exit="emit('exit')"
      >
        <PlayerName :name="me.name" @rename="rename" />
        <ControlSettings
          v-if="paused && !course.complete"
          :training="!touch"
          @calibrate="calibrate"
        />
      </AcademyHud>
      <CampaignHud
        v-if="state.campaign"
        :state="state"
        :marks="marks"
        :paused="paused"
        :done="done"
        @resume="resume"
        :next="next"
        @next="emit('next')"
        @retry="emit('retry')"
        @travel="travel"
        @exit="emit('exit')"
      >
        <ControlSettings />
        <GraphicsSettings @change="changeGraphics" />
      </CampaignHud>
      <MatchIntro
        v-if="intro && !paused && !done"
        :map="draft?.name ?? maps[options.map] ?? ''"
        :mode="modes[options.mode] ?? ''"
        :detail="goal(options.mode, options.rules?.target)"
      />
      <MatchFinale v-if="finale && !revealed && !rematch" v-bind="finale" @skip="revealed = true" />
      <MatchMenu
        v-if="
          !rematch &&
          !campaign &&
          ((paused && !course) || (showScores && !paused) || (done && revealed))
        "
        v-model:destination="destination"
        :state="state"
        :me="me"
        :options="options"
        :draft="draft"
        :paused="paused"
        :winners="winners"
        :unlocked="unlocked ?? []"
        :stops="stops"
        :in-party="!!lobby"
        :offline="!!connectionStatus"
        :touch="touch"
        @rename="rename"
        @graphics="changeGraphics"
        @resume="resume"
        @rematch="rematch = true"
        @exit="emit('exit')"
      />
    </template>
  </main>
</template>

<style scoped>
.bark {
  display: block;
  width: max-content;
  margin: 0 auto 0.3em;
  padding: 0.25em 0.6em;
  border-radius: 0.7em;
  background: #fff8e6;
  color: #351c4d;
  font: normal 1.15em/1.1 var(--round);
  text-shadow: none;
  quotes: none;
}
.visor .map-marker.sunseed {
  --clearance: calc(2% + clamp(112px, 10.5vw, 160px));
  display: flex;
  align-items: center;
  gap: 0.42em;
  background: #061932ed;
  border: 1px solid currentColor;
  border-radius: 5px;
  padding: 0.34em 0.6em;
  font: 700 clamp(13px, 1.18vw, 19px)/1 var(--bold);
  letter-spacing: 0.045em;
  box-shadow: 0 2px 6px #04112866;
  z-index: 1;
  min-height: 2em;
}
.sunseed svg {
  width: 1.2em;
  height: 1.2em;
  stroke-width: 3;
}
.visor .sunseed:not(.west, .east) {
  margin-top: -0.2em;
}
.visor .map-marker.sunseed.west {
  transform: translate(-23%, -50%);
}
.visor .map-marker.sunseed.east {
  transform: translate(-77%, -50%);
}
.visor .map-marker.sunseed:after {
  bottom: -9px;
  border-width: 6px;
  left: calc(50% - 6px);
}
.visor .map-marker.sunseed.west:after {
  left: -10px;
  bottom: calc(50% - 3px);
}
.visor .map-marker.sunseed.east:after {
  left: calc(100% - 2px);
  bottom: calc(50% - 3px);
}
@media (max-height: 540px), (max-width: 740px) {
  .visor .map-marker.sunseed {
    font-size: 11px;
    --clearance: 122px;
  }
}
@media (max-width: 600px) {
  .visor .map-marker.sunseed {
    --clearance: 165px;
  }
}
@media (max-height: 490px) and (min-width: 741px) and (pointer: fine) {
  .visor .map-marker.sunseed {
    --clearance: 103px;
  }
}

.draft-menu {
  border-radius: 6px;
  color: white;
  background: #102a47cf;
  border: 1px solid #a6d9fc88;
  padding: 0.65em;
  font: 700 1em var(--bold);
  white-space: nowrap;
  text-transform: uppercase;
}
.visor.guide-pickup .pickup {
  outline: 3px solid #ffe458;
  outline-offset: 3px;
  box-shadow: 0 0 18px #ffbf26b8;
}
</style>

<style scoped>
.turn-meter {
  position: absolute;
  z-index: 12;
  bottom: 18%;
  left: 50%;
  transform: translateX(-50%);
  color: white;
  background: #0b1c39e8;
  border: 1px solid #75edff;
  border-radius: 12px;
  padding: 10px 16px;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
</style>
