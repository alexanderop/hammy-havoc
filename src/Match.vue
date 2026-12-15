<script setup lang="ts">
import { ref, shallowRef, onMounted, onUnmounted, computed } from 'vue'
import {
  Music2,
  Pause,
  Bomb,
  Swords,
  RefreshCw,
  Repeat2,
  ScanEye,
  ZoomIn,
  Rocket,
  ChevronsRight,
  Crosshair,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  Trophy,
} from '@lucide/vue'
import { chompHealth, inSplash } from './chomp'
import { attraction, crossing } from './valley'
import { valleySites } from './valleySites'
import RangerBadge from './RangerBadge.vue'
import ValleyHud from './ValleyHud.vue'
import FlagHud from './FlagHud.vue'
import { teams, teamColors, won } from './flags'
import { nearbyTerminal } from './basinSystems'
import { simulationHz } from './performance'
import { parseRoomMessage } from './roomProtocol'
import { RenderMotion } from './renderMotion'
import { useFrameMeter } from './useFrameMeter'
import ZoomSight from './ZoomSight.vue'
import CampaignHud from './CampaignHud.vue'
import { AlienCalls, voicePosition, type AlienCall } from './alienCalls'
import { novaSpeech } from './novaSpeech'
import { transmission } from './radio'
import { missions, rescueId } from './encounters'
import {
  basin,
  coast,
  type Checkpoint,
  type Options,
  goals,
  modes,
  maps,
  tutorial,
} from './catalog'
import {
  Game,
  clamp,
  detectionRange,
  input,
  standings,
  targets,
  type State,
  type Shot,
} from './game'
import { refillSeconds } from './jetpack'
import { bloom, gear, flux } from './equipment'
import { nearestPad, sightTarget, underSight } from './combat'
import { View } from './view'
import {
  boarding,
  rides,
  crew,
  canShoot,
  seats,
  seatNames,
  openSeat,
  flightCeiling,
} from './vehicles'
import {
  heartbeat,
  motor,
  tone,
  sound,
  ambience,
  starfallMusic,
  calls,
  announce,
  prepareAnnouncer,
  preparePilot,
  voiceTime,
  trackVoice,
  stopAnnouncer,
} from './audio'
import ShieldHud from './ShieldHud.vue'
import { ShieldFeedback } from './shieldFeedback'
import './match.css'
const suit = new ShieldFeedback()
const props = defineProps<{ config: Options; sensitivity: number }>()
const emit = defineEmits<{
  field: []
  escape: []
  launch: [spot: Checkpoint]
  save: [spot: Checkpoint]
  exit: [error?: string]
  record: [kos: number, won: boolean]
}>()
const canvas = ref<HTMLCanvasElement>(),
  options = shallowRef(props.config),
  id = ref(0)
const state = shallowRef<State>(),
  labels = shallowRef<ReturnType<View['draw']>>([])
const { enabled: showFps, reading, reset, toggle, record } = useFrameMeter()
const paused = ref(false),
  showScores = ref(false),
  hit = ref(false),
  intro = ref(true),
  locked = ref(false),
  copied = ref(false)
const touch = matchMedia('(pointer:coarse)').matches
const keys = new Set<string>(),
  control = input(),
  stick = ref({ x: 0, y: 0 })
let engine: ReturnType<typeof motor>
function stopEngine() {
  engine?.stop()
  engine = undefined
}
let music: ReturnType<typeof starfallMusic>
let environment: ReturnType<typeof ambience>
let game: Game | undefined,
  view: View | undefined,
  socket: WebSocket | undefined,
  snapshot: State | undefined
let frame = 0,
  last = 0,
  acc = 0,
  lastSend = 0,
  hitUntil = 0,
  started = 0,
  disposed = false,
  firing = false,
  drag = false
const shots: Shot[] = []
const renderMotion = new RenderMotion()
const tick = 1 / simulationHz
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
const crewmates = computed(() => {
  const pilot = me.value
  if (!pilot || ride.value?.kind !== 'buggy') return []
  return seats
    .filter((seat) => seat !== pilot.seat)
    .map((seat) => ({
      seat,
      name: crew(state.value!, pilot.ride, seat)?.name,
    }))
})
const nearby = computed(() =>
  state.value && me.value && view ? boarding(me.value, state.value, view.blocks) : undefined,
)
const pad = computed(() =>
  me.value && !me.value.dead && !ride.value ? nearestPad(me.value, state.value!.pads) : undefined,
)
const active = computed(() => me.value?.slots[me.value.slot])
const coastal = computed(() => options.value.map === coast)
const canyon = computed(() => options.value.map === basin)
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
const toggleZoom = ref(false)
function tap(code: string) {
  if (!live()) return
  if (aboard.value && code === 'KeyV') return
  if (ride.value && (code === 'KeyV' || code === 'KeyZ')) return
  if (code === 'KeyV') {
    first.value = !first.value
    localStorage.setItem('firstPerson', String(first.value))
  } else if (code === 'KeyZ') toggleZoom.value = !toggleZoom.value
  else pending.add(code)
}
function wheel() {
  if (!ride.value?.airframe) tap('KeyQ')
}
function buttons(e: MouseEvent) {
  // A tap on an overlay button can be followed by a synthetic mouse press.
  if (!live() || (e.type === 'mousedown' && (touch || e.target !== canvas.value))) return
  firing = (e.buttons & 1) !== 0
  const plane = ride.value?.kind === 'plane'
  if (plane && e.type === 'mousedown' && e.button === 2) pending.add('Rocket')
  if (!plane && e.buttons & 2) keys.add('Aim')
  else keys.delete('Aim')
  if (e.type === 'mousedown' && e.button === 0) pending.add('KeyF')
}
// Remember short taps that land between simulation frames.
const pending = new Set<string>()
const bearing = ref(0)
const dangerUntil = ref(0)
const hitIndex = ref(0)
const zoomAmount = ref(0)
const onTarget = ref(false)
const crystalCount = ref(0)
const kick = ref(0)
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
const run = computed(() => state.value?.campaign)
const mission = computed(() => (run.value ? missions[run.value.mission] : undefined))
const aboard = computed(() => options.value.campaign?.mission === rescueId)
const lastMission = computed(() => aboard.value || run.value?.mission === rescueId - 1)
const comms = shallowRef<ReturnType<typeof transmission>>()
const linkFrame = ref<HTMLElement>()
const onScreen = computed(() => comms.value?.nova && !paused.value && !done.value)
const chatter = new AlienCalls()
const enemyCall = shallowRef<AlienCall>()
let lastLine = -1
let lineStart = 0
let lineEnd = 0
function radio(now: number) {
  const c = snapshot?.campaign
  if (!c || !aboard.value || c.elapsed < 0.06) return
  const next = transmission(c)
  if (next.id !== lastLine && (!comms.value || next.id < 6 || next.id === 7)) {
    lastLine = next.id
    comms.value = next
    // A cold shader compile can outlast the first subtitle. Keep the radio
    // channel until decode completes, with a fallback for a stalled fetch.
    lineStart = performance.now()
    lineEnd = lineStart + 10_000
    tone(1120, 0.1, 1570, 0.042)
    void announce('line' + next.id, undefined, true).then(() => {
      if (comms.value === next) {
        lineStart = performance.now()
        lineEnd = lineStart + next.duration
      }
    })
  }
  if (now > lineEnd) comms.value = undefined
}
const me = computed(() => state.value?.players[id.value])
const jetStatus = computed(() => {
  const pilot = me.value
  if (touch && pilot && pilot.v.y > 0 && !pilot.dead && !pilot.jetLocked && !pilot.jet)
    return 'Hold to fly'
  if (!pilot?.jetLocked || pilot.dead) return undefined
  if (pilot.fuel === 100) return touch ? 'Release Fly' : 'Release Space'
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
const done = computed(() => !!state.value && state.value.winner !== -1)
const ranks = computed(() => (state.value ? standings(state.value) : []))
const clock = computed(() => {
  const t = Math.max(0, Math.ceil(state.value?.time ?? 180))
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
// Keep the objective on the radar rim when spawning in a distant corner.
const zonePin = computed(() => {
  const pos = me.value!.p
  const scale = Math.min(1, 45 / Math.hypot(pos.x, pos.z))
  return { left: 50 - pos.x * scale + '%', top: 50 - pos.z * scale + '%' }
})
const room = computed(() => options.value.room)
const live = () => !paused.value && !done.value && !!view
function mouseAim(x: number, y: number) {
  const sensitivity = props.sensitivity / (view?.zoom.power ?? 1)
  control.yaw += x * 0.000029 * sensitivity
  control.pitch = clamp(control.pitch - y * 0.000029 * sensitivity, -1.23, 1.12)
}
function release() {
  keys.clear()
  toggleZoom.value = false
  pending.clear()
  firing = drag = false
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
  if (!done.value) {
    stopEngine()
    silenceBeat()
    suit.reset()
    environment?.listen(false)
    music?.quiet()
    stopAnnouncer()
    enemyCall.value = undefined
    if (comms.value) {
      lastLine = -1
      comms.value = undefined
    }
    paused.value = true
    release()
    unlock()
    if (socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ ...input(), yaw: control.yaw, pitch: control.pitch }))
  }
}
function lock() {
  if (touch || document.pointerLockElement) return
  try {
    canvas.value?.requestPointerLock()?.catch(() => {})
  } catch {}
}
function resume() {
  environment?.listen(true)
  paused.value = false
  last = performance.now()
  reset()
  lock()
}
function keydown(e: KeyboardEvent) {
  if (e.code === 'F3') {
    e.preventDefault()
    if (!e.repeat) toggle()
    return
  }
  if (e.code === 'Escape') {
    if (paused.value) resume()
    else pause()
    return
  }
  if (!live()) return
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault()
  if (e.code === 'KeyV' || e.code === 'KeyZ') {
    if (!e.repeat) tap(e.code)
    return
  }
  press(e.code)
  showScores.value = keys.has('Tab')
}
function keyup(e: KeyboardEvent) {
  keys.delete(e.code)
  showScores.value = keys.has('Tab')
}
function mouse(e: MouseEvent) {
  if (live() && (locked.value || drag)) mouseAim(e.movementX, e.movementY)
}
function lockChange() {
  const was = locked.value
  locked.value = document.pointerLockElement === canvas.value
  if (was && !locked.value && !disposed) pause()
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
        mouseAim((ev.clientX - x) * 2, (ev.clientY - y) * 2)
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
    lock()
    drag = true
    buttons(e)
  }
}
function moveStick(e: PointerEvent) {
  const target = e.currentTarget
  if (!(target instanceof HTMLElement)) return
  if (e.type === 'pointerdown') target.setPointerCapture(e.pointerId)
  if (!target.hasPointerCapture(e.pointerId)) return
  const b = target.getBoundingClientRect()
  stick.value = {
    x: clamp(((e.clientX - b.left - b.width / 2) * 2) / b.width, -1, 1),
    y: clamp(((e.clientY - b.top - b.height / 2) * 2) / b.height, -1, 1),
  }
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
    drag = firing = false
    keys.delete('Aim')
  }
}
function update(now: number) {
  if (!view || !snapshot || disposed) return
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1))
  last = now
  if (paused.value && snapshot.winner === -1) {
    // Rooms keep ticking while the menu is up. Refresh scores without
    // drawing a full arena behind the menu or replaying old effects on resume.
    if (!game) {
      state.value = snapshot
      shots.length = 0
    }
    frame = requestAnimationFrame(update)
    return
  }
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  control.forward = axis('KeyW', 'KeyS') - stick.value.y
  control.right = axis('KeyD', 'KeyA') + stick.value.x
  control.first = first.value
  control.zoom = toggleZoom.value || keys.has('Aim')
  control.dance = pending.has('KeyB') && !ride.value && !me.value?.dead
  control.swap = pending.has('KeyQ')
  control.take = pending.has('KeyE')
  control.descend = ride.value?.kind === 'plane' && held('KeyC')
  control.melee = !control.descend && pending.has('KeyC')
  control.grenade = pending.has('KeyG')
  control.changeBomb = pending.has('KeyH')
  control.reload = pending.has('KeyR')
  control.jump = !ride.value && pending.has('Space')
  control.fly = held('Space')
  control.fire = firing || held('KeyF')
  control.fireTap = pending.has('KeyF')
  control.rocket = ride.value?.kind === 'plane' && pending.has('Rocket')
  control.dash = held('ShiftLeft') || held('ShiftRight')
  const aimStep = dt / view.zoom.power
  control.yaw += axis('ArrowRight', 'ArrowLeft') * aimStep * 2.7
  control.pitch = clamp(control.pitch + axis('ArrowUp', 'ArrowDown') * aimStep * 1.7, -1.23, 1.12)
  const interpolateLocal =
    game && (view.highRefresh || snapshot.players[0].ride < 0 || snapshot.players[0].cockpit)
  if (game) {
    acc += dt
    game.inputs[0] = control
    while (acc >= tick) {
      if (interpolateLocal && acc < 2 * tick) renderMotion.capture(snapshot)
      game.step(tick)
      pending.clear()
      acc -= tick
    }
    shots.push(...game.shots.splice(0))
  } else if (socket?.readyState === WebSocket.OPEN && now - lastSend > 33) {
    socket.send(JSON.stringify(control))
    lastSend = now
    pending.clear()
  }
  let best: Shot | undefined
  for (const shot of shots) {
    view.shot(shot)
    if (shot.id === id.value && !shot.extra && shot.kind !== 'pop' && shot.kind !== 'jelly')
      firedAt = now
    if (shot.hit === id.value && shot.id !== id.value) {
      const here = snapshot.players[id.value].p
      bearing.value = Math.atan2(shot.start.x - here.x, here.z - shot.start.z)
      dangerUntil.value = 0.85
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
  // A single blast can award several KOs. Play just the highest one.
  if (best && !paused.value) {
    // A hit can land on the same frame the next compartment replaces the squad.
    const roster =
      snapshot.campaign?.stage === run.value?.stage ? snapshot.players : state.value?.players
    knockout.value = roster?.[best.hit]?.name ?? 'Alien'
    chain.value = best.chain ?? 1
    knockoutUntil = now + 1450
    if (!aboard.value) void announce(call.value)
  }
  shots.length = 0
  if (now > noticeUntil) notice.value = ''
  if (now > knockoutUntil) knockout.value = ''
  hit.value = now < hitUntil
  kick.value = Math.exp(-(now - firedAt) / 68)
  dangerUntil.value = Math.max(0, dangerUntil.value - dt)
  const player = snapshot.players[id.value]
  const current = snapshot.campaign
  if (player.dance && snapshot.winner === -1 && !current?.rescued) {
    stopBeat ??= heartbeat(player.dance)
  } else silenceBeat()
  radio(now)
  if (current) {
    const playing = enemyCall.value
    const busy =
      !!comms.value ||
      (!aboard.value && now < knockoutUntil && localStorage.getItem('announcer') !== 'off')
    if (
      playing &&
      (busy ||
        player.dead ||
        snapshot.winner !== -1 ||
        playing.speaker.dead ||
        !snapshot.players.includes(playing.speaker) ||
        now > playing.until)
    ) {
      if (!busy) stopAnnouncer()
      enemyCall.value = undefined
    }
    const next = chatter.choose(snapshot, now, busy || !!enemyCall.value)
    if (next) {
      enemyCall.value = next
      void announce(next.key, undefined, false, next)
    }
    if (enemyCall.value) trackVoice(voicePosition(enemyCall.value.speaker, player))
    view.speaker = enemyCall.value?.speaker.id
    music?.mix(
      current.stage,
      !!current.remaining && !player.dead,
      !!comms.value || !!enemyCall.value,
    )
  }
  if (current && current.stage !== run.value?.stage)
    emit('save', {
      mission: current.mission,
      stage: current.stage,
      kos: player.kos,
      core: current.core,
    })
  const vehicle = snapshot.vehicles[player.ride]
  if (vehicle) {
    if (!ride.value) {
      sound('latch', 0.5)
      toggleZoom.value = false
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
    toggleZoom.value = false
  }
  if (me.value?.dead && !player.dead) {
    control.yaw = current ? player.yaw : Math.atan2(-player.p.x, player.p.z)
    control.pitch = current ? -0.06 : coastal.value && first.value ? -0.095 : -0.15
  }
  if (me.value) {
    if (snapshot.winner === -1 && !current?.rescued)
      suit.update(
        me.value,
        player,
        now,
        !!comms.value ||
          !!enemyCall.value ||
          !!knockout.value ||
          current?.stage !== run.value?.stage,
      )
    if (!me.value.dead && !player.dead) {
      if (!me.value.jetLocked && player.jetLocked) tone(310, 0.18, 110, 0.05, 'triangle')
      if (me.value.jetLocked && me.value.fuel < 100 && player.fuel === 100)
        tone(650, 0.17, 1140, 0.045, 'triangle')
    }
    if ((me.value.reload && !player.reload) || player.swapTime > me.value.swapTime)
      sound('latch', 0.32, 0.26, 1.22)
    if (me.value.slot !== player.slot || player.dead) toggleZoom.value = false
  }
  const aiming = { ...player, yaw: control.yaw, pitch: control.pitch }
  if (player.ride < 0 && player.slots[player.slot].kind === 'bloom') {
    const target = sightTarget(aiming, snapshot.players, view.blocks, snapshot.chomp)
    onTarget.value = target !== undefined
    crystalCount.value = snapshot.orbs.filter(
      (o) => o.kind === 'bloom' && o.attached === target,
    ).length
  } else onTarget.value = underSight(aiming, snapshot.players, view.blocks, snapshot.chomp)
  const callNow = comms.value
  const age = voiceTime() ?? Math.max(0, (now - lineStart) / 1000)
  const speech = callNow?.nova && snapshot.winner < 0 ? novaSpeech(callNow.id, age) : undefined
  // Render between simulation ticks. Keep live look input and hit detection
  // on the authoritative state, including during camera and weapon changes.
  const scene = interpolateLocal
    ? renderMotion.sample(snapshot, acc / tick)
    : game
      ? snapshot
      : renderMotion.sampleRoom(snapshot, now)
  labels.value = view.draw(scene, control, dt, now / 1000, speech, linkFrame.value)
  record(now)
  zoomAmount.value = view.zoom.amount
  padLabels.value = view.padLabels
  markers.value = view.objectives
  if (snapshot.ctf && snapshot.ctf.event !== lastEvent) {
    lastEvent = snapshot.ctf.event
    const danger = snapshot.ctf.flags[player.team].carrier >= 0
    tone(danger ? 690 : 540, 0.32, danger ? 310 : 1080, 0.055, 'triangle')
  }
  state.value = {
    ...snapshot,
    ...(current && { campaign: { ...current } }),
    ...(snapshot.valley && {
      valley: {
        ...snapshot.valley,
        passports: snapshot.valley.passports.map((p) => ({ ...p })),
      },
    }),
    ...(snapshot.chomp && { chomp: { ...snapshot.chomp } }),
    vehicles: snapshot.vehicles.map((v) => ({ ...v, airframe: v.airframe && { ...v.airframe } })),
    players: snapshot.players.map((p) => ({ ...p })),
  }
  intro.value = now - started < 4500
  if (done.value) {
    unlock()
    release()
    paused.value = false
    stopEngine()
    suit.reset()
    environment?.listen(false)
    music?.quiet()
    if (aboard.value) emit('escape')
    else if (current)
      emit('save', {
        mission: aboard.value ? rescueId : lastMission.value ? 0 : current.mission + 1,
        stage: 0,
      })
    else emit('record', player.kos, won(snapshot, id.value))
    tone(300, 0.8, won(snapshot, id.value) ? 1200 : 140, 0.1)
    return
  }
  frame = requestAnimationFrame(update)
}
function begin(data: State) {
  snapshot = data
  try {
    view = new View(
      canvas.value!,
      { ...options.value, skin: data.players[id.value].skin },
      id.value,
    )
  } catch (error) {
    console.error(error)
    emit('exit', 'Could not start 3D graphics. Check that WebGL 2 is enabled.')
    return
  }
  control.yaw = data.players[id.value].yaw
  first.value = aboard.value
    ? true
    : localStorage.getItem('firstPerson') === null
      ? !!data.campaign || coastal.value || canyon.value
      : localStorage.getItem('firstPerson') === 'true'
  control.pitch = data.campaign ? -0.06 : coastal.value && first.value ? -0.095 : -0.1
  environment = ambience(coastal.value, aboard.value)
  preparePilot()
  if (aboard.value) music = starfallMusic()
  else prepareAnnouncer()
  last = started = performance.now()
  update(last)
}
async function copyCode() {
  try {
    await navigator.clipboard.writeText(room.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {
    window.prompt('Room code', room.value)
  }
}
const timeout = setTimeout(() => {
  if (!view) emit('exit', 'Connection timed out. Check that the arena server is running.')
}, 12_000)
onMounted(() => {
  window.addEventListener('mousedown', buttons)
  window.addEventListener('mouseup', buttons)
  window.addEventListener('wheel', wheel)
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  document.addEventListener('pointerlockchange', lockChange)
  window.addEventListener('blur', blur)
  window.addEventListener('mousemove', mouse)
  window.addEventListener('pointerup', up)
  if (!props.config.online) {
    game = new Game(options.value)
    begin(game.state)
    return
  }
  socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/arena',
  )
  socket.addEventListener('open', () => socket?.send(JSON.stringify(props.config)), { once: true })
  socket.addEventListener('message', (event) => {
    const msg = parseRoomMessage(
      event.data,
      snapshot ? { id: id.value, options: options.value } : undefined,
    )
    if (!msg) {
      socket?.close(4003, 'Invalid game message.')
      return
    }
    if ('options' in msg) {
      options.value = msg.options
      id.value = msg.id
      begin(msg.state)
    } else {
      if (snapshot) renderMotion.captureRoom(snapshot, msg.state, id.value)
      snapshot = msg.state
      if (!document.hidden) shots.push(...msg.shots)
    }
  })
  socket.addEventListener('close', (e) => {
    if (!disposed && !done.value) emit('exit', e.reason || 'Disconnected from the arena server.')
  })
})
onUnmounted(() => {
  disposed = true
  clearTimeout(timeout)
  cancelAnimationFrame(frame)
  unlock()
  socket?.close()
  stopEngine()
  suit.reset()
  silenceBeat()
  music?.stop()
  environment?.stop()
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
  <main
    class="arena visor"
    :class="{ rescued: run?.rescued, transmitting: onScreen }"
    :data-view="me?.dance ? 'dance' : ride ? 'vehicle' : first ? 'first-person' : 'third-person'"
  >
    <canvas ref="canvas" aria-label="Arena" @pointerdown="down" @contextmenu.prevent></canvas>
    <div
      v-if="aboard"
      ref="linkFrame"
      class="nova-link"
      :aria-hidden="!onScreen"
      role="img"
      aria-label="Princess Nova video feed"
    >
      <span class="live"><i></i>Live</span>
      <span class="callsign">Nova</span>
    </div>
    <div v-if="showFps && !paused" class="frame-meter">{{ reading }}</div>
    <template v-if="state && me && active">
      <div
        v-for="(label, i) in padLabels"
        :key="i"
        class="pad-label"
        :style="{ left: label.x + '%', top: label.y + '%', color: label.color }"
      >
        {{ label.name }}
      </div>
      <div v-if="me.warp" class="warp-flash" :style="{ opacity: me.warp }"></div>
      <ZoomSight
        v-if="zoomAmount"
        :kind="active.kind"
        :amount="zoomAmount"
        :ammo="active.ammo"
        :kick="kick"
        :on-target="onTarget"
      />
      <div
        v-for="mark in markers"
        :key="mark.key"
        class="map-marker"
        :class="{ west: mark.edge < 0, east: mark.edge > 0 }"
        :style="{ left: mark.x + '%', top: mark.y + '%', color: mark.color }"
      >
        {{ mark.text }}
      </div>
      <template v-if="!me.dance">
        <button v-if="site" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">E</kbd>{{ site.label }}
        </button>
        <button v-else-if="terminal && !terminal.timer" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">E</kbd>Raise barrier · 10s
        </button>
        <button v-else-if="pad" class="pickup" @click="tap('KeyE')">
          <kbd v-if="!touch">E</kbd
          >{{ pad.kind === 'refill' ? 'Resupply' : 'Take ' + gear[pad.kind].name }}
          <small v-if="pad.kind === 'flux'">Hold fire to charge</small>
        </button>
        <button class="pickup vehicle-prompt" v-else-if="nearby" @click="tap('KeyE')">
          <kbd v-if="!touch">E</kbd>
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
      <ShieldHud :pilot="me" :angle="dangerUntil ? bearing - control.yaw : undefined" />
      <div
        v-for="l in labels"
        :key="l.id"
        class="enemy"
        :class="{ friendly: state.ctf && state.players[l.id]?.team === me.team }"
        :style="{ left: l.x + '%', top: l.y + '%' }"
      >
        {{ l.name }}
        <div><i :style="{ width: l.shield + '%', background: '#68edff' }"></i></div>
        <div><i :style="{ width: l.health + '%', background: l.immune ? '#55eaff' : '' }"></i></div>
      </div>
      <ValleyHud
        v-if="state.valley && !paused && !done"
        :state="state"
        :me="me"
        :busy="!!knockout || eggDanger"
        :waypoint="destination ? stops.find((stop) => stop.name === destination) : undefined"
      />
      <CampaignHud v-if="run && !done" :state="state" :run="run" :me="me" />
      <FlagHud v-if="state.ctf" :ctf="state.ctf" :me="me" :clock="clock" />
      <div v-else-if="!run" class="match-info">
        <span>{{ modes[options.mode] }}</span><strong>{{ clock }}</strong
        ><span>{{ Math.floor(me.score) }} / {{ targets[options.mode] }}</span>
      </div>
      <div class="objective" v-if="options.mode === 1">{{ zoneText }}</div>
      <button class="pause" aria-label="Pause" @click="pause"><Pause fill="currentColor" /></button>
      <button class="room" v-if="room" @click="copyCode">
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
      <div class="feed" v-if="!run && state.feedTime > 0">{{ state.feed }}</div>
      <div
        class="reticle"
        v-if="!me.dance && !run?.rescued && !me.dead && (!ride || canShoot(me, ride))"
        :class="[ride ? 'pulse' : active.kind, { zoomed: me.zoom, onTarget }]"
      >
        <svg
          v-if="dangerUntil"
          class="incoming"
          viewBox="0 0 100 100"
          :style="{
            transform: 'rotate(' + (bearing - control.yaw) + 'rad)',
            opacity: Math.min(1, dangerUntil * 3),
          }"
          aria-hidden="true"
        >
          <path d="M29 12 Q50 -1 71 12 L50 7 Z" fill="currentColor" />
          <path d="M42 13 50 9 58 13" fill="none" stroke="currentColor" />
        </svg>
        <svg class="sight" viewBox="0 0 80 80" aria-hidden="true">
          <g
            :opacity="active.kind === 'bloom' || active.kind === 'flux' ? 1 : 1 - zoomAmount"
            :style="{ transform: 'scale(' + (1 + kick * 0.27) + ')' }"
            class="brackets"
          >
            <g v-if="!ride && active.kind === 'flux'">
              <g v-for="i in 3" :key="i" :transform="'rotate(' + i * 120 + ' 40 40)'">
                <path d="M28 26 Q40 17 52 26 M40 17 V22" />
              </g>
            </g>
            <g v-else-if="!ride && active.kind === 'bloom'">
              <path
                v-for="i in bloom.threshold"
                :key="i"
                :transform="'rotate(' + ((i - 1) * 360) / bloom.threshold + ' 40 40)'"
                :d="onTarget ? 'M34 19L40 25 46 19' : 'M34 18L40 15 46 18'"
              />
            </g>
            <g v-for="i in 4" v-else :key="i" :transform="'rotate(' + i * 90 + ' 40 40)'">
              <path
                v-if="!ride && active.kind === 'sword'"
                :d="onTarget ? 'M31 21L40 30L49 21 M40 13V20' : 'M29 22L40 15L51 22'"
              />
              <template v-else>
                <path d="M31 19 A23 23 0 0 1 49 19" />
                <path d="M40 11 V17" />
              </template>
            </g>
          </g>
          <g
            v-if="!ride && active.kind === 'bloom'"
            fill="#ff66cc"
            stroke="#fff1fd"
            stroke-width="1"
          >
            <path
              v-for="i in crystalCount"
              :key="i"
              :transform="'rotate(' + ((i - 1) * 360) / bloom.threshold + ' 40 40)'"
              d="M40 5L44 11 40 16 36 11Z"
            />
          </g>
          <g v-if="!ride && active.kind === 'flux'" transform="rotate(-90 40 40)">
            <circle
              v-if="me.flux.heat && !me.flux.vent"
              cx="40"
              cy="40"
              r="34"
              pathLength="1"
              :stroke-dasharray="me.flux.heat + ' 1'"
              stroke="#ffb45c"
              style="fill: none"
              stroke-width="2.5"
            />
            <circle
              v-if="me.flux.charge || me.flux.vent"
              cx="40"
              cy="40"
              r="28"
              pathLength="1"
              :stroke-dasharray="(me.flux.charge || me.flux.heat) + ' 1'"
              :stroke="me.flux.vent ? '#ff8b47' : gear.flux.color"
              style="fill: none"
              stroke-width="4"
            />
          </g>
          <circle :opacity="1 - zoomAmount" cx="40" cy="40" r="1.9" fill="white" stroke="none" />
          <path
            v-if="hit"
            :key="hitIndex"
            class="hit-mark"
            :class="{ finish: knockout }"
            d="M32 32 25 25M48 32 55 25M32 48 25 55M48 48 55 55"
          />
        </svg>
      </div>
      <div v-if="!touch" class="radar" aria-label="Radar">
        <i class="you"></i>
        <div :style="{ transform: 'rotate(' + -me.yaw + 'rad)' }">
          <i v-if="options.mode === 1" class="center" :style="zonePin"></i>
          <i
            v-if="chomp && !chomp.wait"
            class="chomp-pin"
            :style="{ left: 50 + chomp.p.x - me.p.x + '%', top: 50 + chomp.p.z - me.p.z + '%' }"
          ></i>
          <template v-for="(drop, i) in state.pads" :key="'pad' + i"
            ><i
              v-if="!drop.wait"
              class="pin"
              :style="{
                left: 50 + drop.p.x - me.p.x + '%',
                top: 50 + drop.p.z - me.p.z + '%',
                background: drop.kind === 'refill' ? '#65ffbe' : gear[drop.kind].color,
              }"
            ></i
          ></template>
          <template v-for="(v, n) in state.vehicles" :key="'vehicle' + n">
            <i
              v-if="!v.wait && n !== me.ride"
              class="car-pin"
              :style="{
                left: 50 + v.p.x - me.p.x + '%',
                top: 50 + v.p.z - me.p.z + '%',
                background: rides[v.kind].color,
              }"
            ></i>
          </template>
          <template v-for="p in state.players" :key="p.id">
            <i
              v-if="
                p.id !== me.id &&
                (!ride || me.ride !== p.ride) &&
                !p.dead &&
                Math.hypot(p.p.x - me.p.x, p.p.z - me.p.z) <= detectionRange
              "
              :class="{ friendly: state.ctf && p.team === me.team }"
              :style="{ left: 50 + p.p.x - me.p.x + '%', top: 50 + p.p.z - me.p.z + '%' }"
            ></i>
          </template>
        </div>
      </div>
      <section v-if="ride" class="dashboard" aria-label="Vehicle">
        <div class="ride-heading">
          <b
            >{{ rides[ride.kind].name }} ·
            {{ ride.kind === 'buggy' ? seatNames[me.seat] : 'Pilot' }}</b
          >
          <strong
            ><span v-if="ride.braking" class="braking">Brake · </span
            >{{
              Math.round(Math.hypot(ride.v.x, ride.airframe ? ride.v.y : 0, ride.v.z) * 3.6)
            }}
            km/h</strong
          >
        </div>
        <div class="ride-gauge" :style="{ '--tint': rides[ride.kind].color }">
          Hull <i><b :style="{ width: (100 * ride.hull) / rides[ride.kind].hull + '%' }"></b></i>
          {{ ride.disabled ? 'EMP' : ride.locked ? 'Cooling' : 'Heat' }}
          <i
            ><b
              :style="{
                width: (ride.disabled ? ride.disabled / flux.disableTime : ride.heat) * 100 + '%',
                background: ride.locked ? '#ff5362' : '#ffaf58',
              }"
            ></b
          ></i>
        </div>
        <div v-if="crewmates.length" class="crew-list">
          <div v-for="mate in crewmates" :key="mate.seat" :class="{ vacant: !mate.name }">
            {{ seatNames[mate.seat] }} · {{ mate.name || 'Seat open' }}
            <b v-if="!touch && nextSeat === mate.seat">Q</b>
          </div>
        </div>
        <template v-if="ride.kind === 'plane'">
          <div
            class="rocket-status"
            :class="{ ready: !ride.disabled && !ride.rocketCooldown && !ride.boost }"
          >
            <Rocket /> {{ touch ? 'Rocket' : 'Right click · Rocket' }}
            <strong>{{
              ride.disabled
                ? 'Disabled'
                : ride.rocketCooldown
                  ? (Math.ceil(ride.rocketCooldown * 10) / 10).toFixed(1) + 's'
                  : ride.boost
                    ? 'Release boost'
                    : 'Ready'
            }}</strong>
          </div>
          <div class="ride-heading">
            <span>Altitude {{ Math.floor(ride.p.y) }} / {{ flightCeiling }} m</span>
            <strong v-if="!touch">{{ ride.airframe?.canRoll ? 'Q · ' : '' }}{{ rollLabel }}</strong>
          </div>
          <div>
            {{
              ride.boost
                ? 'Boost · Look up to climb or down to dive'
                : touch
                  ? '↑ climb · ↓ land'
                  : 'Space climb · C descend · Shift boost · E exit'
            }}
          </div>
        </template>
        <div v-else-if="!touch">
          {{
            me.seat === 'passenger'
              ? 'Mouse · Look around'
              : me.seat === 'gunner'
                ? 'Rear turret · Aim + fire'
                : ride.kind === 'skimmer'
                  ? 'WASD · Fire or Shift boost'
                  : 'WASD · Mouse steer · Space brake · Shift boost'
          }}
          · E exit
        </div>
        <div v-else-if="ride.kind === 'skimmer'">Release boost to fire</div>
      </section>
      <section
        v-else-if="!me.dance"
        class="kit"
        aria-label="Equipment"
        :style="{ '--accent': gear[active.kind].color }"
      >
        <div class="equipped" :class="{ low: active.ammo <= gear[active.kind].size * 0.24 }">
          <svg class="silhouette" viewBox="0 0 96 32" aria-hidden="true" fill="currentColor">
            <path
              v-if="active.kind === 'pulse'"
              fill-rule="evenodd"
              d="M2 12h11l6-6h24l4-4h14l4 4h11l6 3h12v17H77l-10-6H53l-5 10H37l3-11H20l-5-3H2zM24 10v2h11v-2zM49 10v2h23v-2z"
            />
            <path
              v-else-if="active.kind === 'flux'"
              d="M15 10Q38 -5 60 6L74 17 64 21 68 31H52L46 20 24 19 18 15 43 14 38 10Z"
            />
            <path v-else-if="active.kind === 'pistol'" d="M22 4h49l3 9-9 3 6 14H55l-5-14H27z" />
            <path
              v-else-if="active.kind === 'sniper'"
              d="M0 13h39l5-4h8V6h-6V2h25v4h-8v3h15l4 4h14v11H81l-8-5h-9l-5 9H49l4-10H39l-2-2H0z"
            />
            <path
              v-else-if="active.kind === 'shotgun'"
              d="M3 9h52l4-4h11l5 4h17l3 15H81l-11-6H54l-3 10H41l2-10H17v-5H3z"
            />
            <path
              v-else-if="active.kind === 'bloom'"
              d="M7 16 24 11 19 3 33 10 34 1 43 10 51 1 54 11 70 4 64 13 83 12 70 22 59 23 62 30 49 30 43 23 24 21Z"
            />
            <path
              v-else-if="active.kind === 'rocket'"
              fill-rule="evenodd"
              d="M1 7h8v1h23V5h13l4-5h22l4 5h7v3h9v14h-5v4H75v-3H62l2 8H53l-2-8H32v-3H9v1H1v-6h27v-2H1ZM51 5h17l-2-2H53Z"
            />
            <path v-else d="M0 15 26 7l45 4 6-9v11h18v6H77v11l-6-9-45 3z" />
          </svg>
          <span>{{ gear[active.kind].name }}</span>
          <strong
            >{{ active.ammo
            }}<small v-if="active.kind !== 'sword'"> / {{ active.reserve }}</small></strong
          >
        </div>
        <div class="charge" :style="{ '--cells': gear[active.kind].size }">
          <i
            :style="{
              width:
                (me.reload
                  ? 1 - me.reload / gear[active.kind].reload
                  : active.ammo / gear[active.kind].size) *
                  100 +
                '%',
            }"
          ></i>
        </div>
        <div class="backup">
          {{ touch ? 'Swap' : 'Q' }} · {{ gear[me.slots[1 - me.slot].kind].name }}
        </div>
        <div class="bomb">
          <Bomb />{{ touch ? '' : 'G · ' }}{{ me.bomb === 'pop' ? 'Bounce' : 'Sticky' }} ×
          {{ me.bombs[me.bomb] }}<small v-if="!touch">H · Switch</small>
        </div>
      </section>
      <div
        v-if="
          !ride &&
          active.kind === 'flux' &&
          !me.reload &&
          active.ammo &&
          (me.flux.vent || me.flux.charge === 1)
        "
        class="reload"
      >
        {{ me.flux.vent ? 'Venting…' : 'Release to fire' }}
      </div>
      <div v-if="!ride && (me.reload || (!active.ammo && !active.reserve))" class="reload">
        {{ me.reload ? 'Reloading…' : 'Empty · Swap gear' }}
      </div>
      <div
        class="abilities"
        v-if="!ride && !me.dance"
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
                  ? 'Shift · Dash'
                  : 'Dash'
          }}
        </div>
        <div class="jet-fuel">
          <Rocket /><span>{{ Math.floor(me.fuel) }}%</span>
        </div>
      </div>
      <div v-if="me.dance && !me.dead" class="dance-status" role="status">
        <Music2 /> Heartbeat <span>{{ touch ? 'Tap ♫ to stop' : 'B to stop' }}</span>
      </div>
      <div class="tip" v-else-if="!run && !me.dead && intro && !pad && !nearby && !ride">
        <strong v-if="intro">{{ maps[options.map] }} · {{ goals[options.mode] }}</strong>
        <span v-if="!touch">{{
          canyon
            ? 'E board · Cyan sky ports · Find three golden crabs · B dance'
            : 'Click to fire · Space jump / hold to fly · E board / pick up · C melee · V camera · B dance'
        }}</span>
        <span v-else>Drag to aim · Tap ↑ to jump · Hold to fly</span>
      </div>
      <template v-if="touch">
        <div v-if="ride" class="touchkit seats">
          <button
            v-if="ride.airframe"
            aria-label="Barrel roll"
            :disabled="!ride.airframe.canRoll"
            @click="tap('KeyQ')"
          >
            {{ ride.airframe.rollCooldown ? rollLabel : 'Roll' }}
          </button>
          <button v-if="nextSeat" @click="tap('KeyQ')">Switch to {{ seatNames[nextSeat] }}</button>
          <button @click="tap('KeyE')">Exit vehicle</button>
        </div>
        <div v-else class="touchkit">
          <button
            aria-label="Dance"
            :aria-pressed="!!me.dance"
            :class="{ on: me.dance }"
            @click="tap('KeyB')"
          >
            <Music2 />
          </button>
          <button aria-label="Swap" @click="tap('KeyQ')"><Repeat2 /></button>
          <button aria-label="Reload" @click="tap('KeyR')"><RefreshCw /></button>
          <button aria-label="Zoom" :class="{ on: toggleZoom }" @click="tap('KeyZ')">
            <ZoomIn />
          </button>
          <button v-if="!aboard" aria-label="Camera" @click="tap('KeyV')"><ScanEye /></button>
          <button aria-label="Change grenade" @click="tap('KeyH')">
            {{ me.bomb === 'pop' ? 'B' : 'S' }}
          </button>
        </div>
        <button v-if="!ride" class="action toss" aria-label="Throw grenade" @click="tap('KeyG')">
          <Bomb />
        </button>
        <button v-if="!ride" class="action strike" aria-label="Melee" @click="tap('KeyC')">
          <Swords />
        </button>
        <button
          v-if="ride?.kind === 'plane'"
          class="action strike launch"
          aria-label="Launch rocket"
          :disabled="!!ride.disabled || !!ride.rocketCooldown || ride.boost"
          @click="tap('Rocket')"
        >
          <Rocket />
        </button>
        <div
          class="stick"
          @pointerdown="moveStick"
          @pointermove="moveStick"
          @lostpointercapture="stick = { x: 0, y: 0 }"
        >
          <i :style="{ translate: stick.x * 65 + '% ' + stick.y * 65 + '%' }"></i>
        </div>
        <button
          v-if="!ride || canShoot(me, ride)"
          class="action blast"
          aria-label="Fire"
          @pointerdown="touchKey($event, 'KeyF')"
        >
          <Crosshair />
        </button>
        <button
          v-if="ride?.kind === 'plane'"
          class="action toss"
          aria-label="Descend"
          @pointerdown="touchKey($event, 'KeyC')"
        >
          <ArrowDown />
        </button>
        <button
          v-if="!ride || ride.kind === 'plane'"
          class="action fly"
          :class="{ depleted: !ride && me.jetLocked && me.fuel < 100 }"
          aria-label="Fly"
          @pointerdown="touchKey($event, 'Space')"
        >
          <ArrowUp />
        </button>
        <button
          v-if="ride?.kind === 'buggy' && me.seat === 'driver'"
          class="action fly handbrake"
          aria-label="Handbrake"
          @pointerdown="touchKey($event, 'Space')"
        >
          Brake
        </button>
        <button
          v-if="!ride || me.seat === 'driver'"
          class="action dash"
          :aria-label="ride ? 'Boost' : 'Dash'"
          @pointerdown="touchKey($event, 'ShiftLeft')"
        >
          <ChevronsRight />
        </button>
      </template>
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
      <div
        class="radio-line"
        role="status"
        v-if="comms && !paused && !done"
        :class="{ nova: comms.nova }"
      >
        <strong><i></i>{{ comms.speaker }}</strong
        ><span>{{ comms.text }}</span>
      </div>
      <div v-else-if="enemyCall && !paused && !done" class="radio-line alien" role="status">
        <strong :class="enemyCall.speaker.species"><i></i>{{ enemyCall.speaker.name }}</strong>
        <span>{{ enemyCall.text }}</span>
      </div>
      <div v-if="me.dead > 0" class="respawn">
        {{ run ? 'Returning in' : 'Respawning in' }} {{ Math.ceil(me.dead) }}
      </div>
      <div v-if="paused || showScores || done" class="veil">
        <section v-if="mission && run" class="panel extra modal campaign-menu">
          <p class="eyebrow">
            {{
              aboard ? 'Starfall  /  Deck 0' + (run.stage + 1) : 'Campaign  /  ' + maps[options.map]
            }}
          </p>
          <h2>
            {{
              done
                ? aboard
                  ? 'Princess Nova rescued'
                  : lastMission
                    ? 'Campaign complete'
                    : 'Mission complete'
                : mission.name
            }}
          </h2>
          <p>
            {{ done ? mission.name : mission.stages[run.stage].name }} · {{ me.kos }} aliens
            defeated · {{ Math.floor(run.elapsed / 60) }}m {{ Math.floor(run.elapsed % 60) }}s
          </p>
          <div class="mission-path">
            <span
              v-for="(stage, n) in mission.stages"
              :key="stage.name"
              :class="{ reached: done || n <= run.stage }"
            >
              <Check v-if="done || n < run.stage" /><Crosshair v-else />{{ stage.name }}
            </span>
          </div>
          <template v-if="paused">
            <p>
              {{
                aboard
                  ? 'Rescue Princess Nova from the aliens. Follow the radio calls to reach the hangar. Dash into aliens or plasma to strike back and recharge your dash.'
                  : 'Defeat the aliens to advance.'
              }}
            </p>
            <p v-if="!touch">
              Click to fire · Tap Space to jump · Hold to fly · E to interact · G for grenades · Q
              to swap
            </p>
            <button class="cta" @click="resume">Resume</button>
            <button
              class="join"
              @click="
                emit('launch', {
                  mission: run.mission,
                  stage: run.stage,
                  kos: run.checkpointKills,
                  core: run.core,
                })
              "
            >
              Restart encounter
            </button>
            <button
              v-if="run.stage || (!aboard && run.mission)"
              class="join"
              @click="emit('launch', { mission: aboard ? rescueId : 0, stage: 0 })"
            >
              Restart campaign
            </button>
          </template>
          <button
            v-if="done"
            class="cta"
            @click="
              emit('launch', {
                mission: aboard ? rescueId : lastMission ? 0 : run.mission + 1,
                stage: 0,
              })
            "
          >
            {{ lastMission ? 'Play again' : 'Next mission · ' + missions[run.mission + 1].name }}
          </button>
          <button v-if="aboard && (paused || done)" class="join" @click="emit('field')">
            Outdoor missions
          </button>
          <button v-if="paused || done" class="join" @click="emit('exit')">
            {{ done ? 'Back to lobby' : 'Save and leave' }}
          </button>
        </section>
        <section v-else class="panel extra modal">
          <h2>
            {{
              done
                ? state.winner === -2
                  ? 'Draw'
                  : won(state, id)
                    ? 'Victory!'
                    : 'Match over'
                : paused
                  ? room
                    ? 'Match menu'
                    : 'Paused'
                  : 'Standings'
            }}
          </h2>
          <p>{{ modes[options.mode] }} · {{ goals[options.mode] }}</p>
          <p>
            {{ maps[options.map] }} · {{ state.players.length }} players · {{ state.radius * 2 }} ×
            {{ state.depth * 2 }}
          </p>
          <p v-if="state.ctf" class="team-result">
            Red {{ state.ctf.scores[0] }} &nbsp; / &nbsp; {{ state.ctf.scores[1] }} Blue
          </p>
          <div class="rank">
            <strong>Player</strong><span>KOs</span><span>{{ state.ctf ? 'Flags' : 'Score' }}</span>
          </div>
          <div
            class="rank"
            v-for="(player, i) in ranks"
            :key="player.id"
            :class="{ mine: player.id === id }"
          >
            <b v-if="state.ctf" :style="{ color: teamColors[player.team] }"
              >{{ teams[player.team] }}&nbsp;</b
            >
            <Trophy v-else-if="i === 0" />
            <RangerBadge :skin="player.skin" labeled /><strong
              >{{ player.name }}
              {{ player.id === id ? '(You)' : player.bot ? '· Bot' : '' }}</strong
            ><span>{{ player.kos }}</span
            ><span>{{ Math.floor(player.score) }}</span>
          </div>
          <template v-if="paused">
            <label v-if="state.valley" class="waypoint-picker"
              >Waypoint
              <select v-model="destination">
                <option value="">Off</option>
                <option v-for="stop in stops" :key="stop.name">{{ stop.name }}</option>
              </select>
            </label>
            <p v-if="room">Online play continues while this menu is open.</p>
            <button v-if="room" class="join" @click="copyCode">
              {{ copied ? 'Copied!' : 'Room ' + room }}<Copy />
            </button>
            <p v-if="!touch">
              {{
                tutorial
                  .slice(0, -2)
                  .map((t) => t.join(' '))
                  .join(' • ')
              }}
            </p>
            <button class="cta" @click="resume">Resume</button>
          </template>
          <button v-if="paused || done" :class="done ? 'cta' : 'join'" @click="emit('exit')">
            {{ done ? 'Back to lobby' : 'Leave match' }}
          </button>
        </section>
      </div>
    </template>
  </main>
</template>
