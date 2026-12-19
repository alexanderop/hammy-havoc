<script setup lang="ts">
import type { Destination } from '../lobby'
import PartyReturn from '../PartyReturn.vue'
import PlayerName from '../PlayerName.vue'
import { ref, shallowRef, computed, onMounted, onUnmounted, triggerRef } from 'vue'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flag,
  Users,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  Bot,
  Gauge,
  Zap,
  Shield,
  Radio,
} from '@lucide/vue'
import { difficulty } from '../catalog'
import {
  chassis,
  clock,
  controls,
  driver,
  type Race,
  specs,
  standings,
  step,
  tick,
  type Car,
} from './simulation'
import { cards, powers } from './powerDeck'
import { icons } from './powerIcons'
import { incomingPower } from './racePowers'
import { finishReplay } from './replay'
import { inputDevice } from './input'
import { createView, type Marker } from './view'
import { connectRace } from './connection'
import type { Frame, RaceLobby } from './protocol'
import RaceParty from './RaceParty.vue'
import { winningMap } from '../lobby'
import RaceHud from './RaceHud.vue'
import { tone } from '../audio'
import { raceAudio } from './audio'
import { characters, characterNames, savedCharacter, type Character } from './characters'
import DriverBadge from './DriverBadge.vue'
import TrackPicker from './TrackPicker.vue'
import CupResults from './CupResults.vue'
import { course, defaultCourse, knownTrack } from './tracks/registry'
import { goldenPaw, raceEvents, eventRace, nextRound, settleCup } from './grandPrix'
import './race.css'
import './hud.css'

const props = defineProps<{
  name: string
  skin: number
  muted: boolean
  music: boolean
  online: boolean
  destination?: Destination | undefined
}>()
const emit = defineEmits<{
  switch: [next: Destination]
  exit: []
  sound: []
  rename: [name: string]
}>()
const canvas = ref<HTMLCanvasElement>()
const character = ref(savedCharacter(localStorage.getItem('raceCharacter')))
const car = ref<Car>(chassis.find((c) => c === localStorage.getItem('raceCar')) ?? 'buggy')
const level = ref(1)
const params = new URLSearchParams(location.search)
const invite = params.get('room')?.toUpperCase() ?? ''
const invited = props.online && params.get('mode') === 'race' && /^[A-Z0-9]{5}$/.test(invite)
const mode = ref<'Solo' | 'Host' | 'Join'>(invited ? 'Join' : 'Solo')
const lobby = shallowRef<RaceLobby>()
const connectionStatus = ref('')
const leading = computed(() =>
  lobby.value ? raceEvents[winningMap(lobby.value.members.map((m) => m.vote))] : undefined,
)
const modes = ['Solo', 'Host', 'Join'] as const
const phase = ref<'garage' | 'connecting' | 'room' | 'racing' | 'results'>('garage')
const paused = ref(false),
  ready = ref(false),
  issue = ref(''),
  code = ref(invited ? invite : ''),
  host = ref(0),
  id = ref(0)
const requested = params.get('track') ?? ''
const selection = ref(
  knownTrack(requested) || requested === goldenPaw.id ? requested : defaultCourse.id,
)
const state = shallowRef(eventRace(selection.value, level.value, props.skin))
const track = computed(() => course(state.value.track))
const newBest = ref(false)
const replay = finishReplay()
const replaying = ref(false)
const replayReady = ref(false)
function playFinish() {
  replaying.value = replay.begin()
}
function recordKey() {
  return track.value.id === defaultCourse.id ? 'slipstreamBest' : 'slipstreamBest:' + track.value.id
}
function readRecord() {
  const value = Number(localStorage.getItem(recordKey()))
  return Number.isFinite(value) && value > 0 ? value : 0
}
const record = ref(readRecord())
function loadRace(next: Race) {
  replay.clear()
  replaying.value = replayReady.value = false
  state.value = next
  record.value = readRecord()
  newBest.value = false
  paused.value = false
  acc = 0
  resetControls()
  markers.value = []
  if (view && canvas.value && view.track !== track.value) {
    const renderer = view.renderer
    view.destroy(true)
    view = createView(canvas.value, track.value, renderer)
  }
}
function selectEvent(event: string) {
  selection.value = event
  loadRace(eventRace(event, level.value, props.skin))
  choose(car.value)
}
function advance() {
  if (socket) {
    socket.send('next')
    return
  }
  const next = nextRound(state.value)
  if (next) {
    loadRace(next)
    restartAudio()
    phase.value = 'racing'
  }
}
function restartAudio() {
  audio?.stop()
  audio = raceAudio(state.value.track)
}
const markers = shallowRef<Marker[]>([])
const me = computed(() => ({ ...state.value.drivers[id.value] }))
const order = computed(() => standings(state.value))
const finishPlace = computed(() =>
  me.value.finish ? order.value.findIndex((q) => q.id === id.value) + 1 : 0,
)
const machine = computed(() => specs[car.value])
const entry = () => ({
  name: props.name,
  skin: props.skin,
  character: character.value,
  car: car.value,
})
const isGarage = computed(() => phase.value === 'garage' || phase.value === 'connecting')
const device = inputDevice()
const autoGas = ref(false)
function resetControls() {
  reverse.value = false
  autoGas.value = false
  device.reset()
}
function readControls() {
  const data = device.read()
  gamepad.value = data.usingPad
  if (autoGas.value) data.input.gas = true
  return data
}
const touchButtons = [
  ['KeyA', '◀'],
  ['KeyD', '▶'],
  ['KeyS', 'Brake'],
  ['KeyE', 'Item'],
  ['ShiftLeft', 'Drift'],
  ['KeyC', 'Rear'],
]
let audio: ReturnType<typeof raceAudio> | undefined
let view: ReturnType<typeof createView> | undefined
let socket: ReturnType<typeof connectRace> | undefined
let frame = 0,
  last = 0,
  acc = 0,
  received = 0,
  lastSend = 0
const reverse = ref(false)
const gamepad = ref(false)
function rename(name: string) {
  if (socket) {
    if (!socket.active) return
    socket.send({ rename: name })
  } else {
    state.value.drivers[id.value].name = name
    triggerRef(state)
  }
  emit('rename', name)
}
function chooseDriver(next: Character) {
  character.value = next
  localStorage.setItem('raceCharacter', next)
  state.value.drivers[0].character = next
  triggerRef(state)
}
function choose(next: Car) {
  car.value = next
  localStorage.setItem('raceCar', next)
  state.value.drivers[0] = driver(0, entry(), false)
  triggerRef(state)
}
function garage() {
  audio?.stop()
  audio = undefined
  socket?.close()
  socket = undefined
  connectionStatus.value = ''
  lobby.value = undefined
  paused.value = false
  id.value = 0
  phase.value = 'garage'
  selectEvent(selection.value)
}
function selectMode(next: (typeof modes)[number]) {
  mode.value = next
  issue.value = ''
}
function begin(ticket?: string) {
  paused.value = false
  issue.value = ''
  newBest.value = false
  resetControls()
  tone(340, 0.27, 1120)
  acc = 0
  if (mode.value === 'Solo') {
    loadRace(eventRace(selection.value, level.value, props.skin))
    restartAudio()
    state.value.drivers[0] = driver(0, entry(), false)
    phase.value = 'racing'
    return
  }
  restartAudio()
  phase.value = 'connecting'
  socket = connectRace(
    {
      ...entry(),
      event: selection.value,
      room: mode.value === 'Host' ? '' : code.value.toUpperCase().trim(),
      level: level.value,
    },
    receive,
    receiveLobby,
    (message) => {
      connectionStatus.value = message
      resetControls()
    },
    (reason) => {
      issue.value = reason || 'Race connection lost. Try again.'
      garage()
    },
    (next) => emit('switch', next),
    ticket,
  )
}
function showLobby() {
  const event = leading.value
  if (!event || !lobby.value) return
  const previous = state.value.cup ? goldenPaw.id : state.value.track
  if (phase.value !== 'room' || previous !== event.id) {
    loadRace(eventRace(event.id, lobby.value.level, props.skin))
    state.value.drivers[id.value] = driver(id.value, entry(), false)
    phase.value = 'room'
  }
}
function receiveLobby(data: RaceLobby) {
  lobby.value = data
  code.value = data.room
  id.value = data.id
  host.value = data.members[0].id
  const mine = data.members.find((m) => m.id === data.id)!
  car.value = mine.car
  character.value = mine.character
  if (localStorage.getItem('raceCar') !== mine.car) localStorage.setItem('raceCar', mine.car)
  if (localStorage.getItem('raceCharacter') !== mine.character)
    localStorage.setItem('raceCharacter', mine.character)
  if (!data.rematch || phase.value === 'room' || phase.value === 'connecting') {
    showLobby()
    Object.assign(state.value.drivers[id.value], { car: mine.car, character: mine.character })
    triggerRef(state)
  }
}
function receive(data: Frame) {
  if (!data.started && lobby.value?.rematch) return
  id.value = data.id
  host.value = data.host
  code.value = data.room
  if (
    phase.value === 'connecting' ||
    lobby.value ||
    state.value.track !== data.state.track ||
    state.value.cup?.round !== data.state.cup?.round
  ) {
    lobby.value = undefined
    loadRace(data.state)
    restartAudio()
    phase.value = 'racing'
  } else state.value = data.state
  received = performance.now()
}
function toggle() {
  if (phase.value !== 'racing') return
  resetControls()
  paused.value = !paused.value
}
function onKey(e: KeyboardEvent) {
  if (
    phase.value === 'room' &&
    (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
  )
    return
  if (e.code === 'Escape' && !e.repeat) {
    if (replaying.value) {
      replaying.value = false
      return
    }
    if (phase.value === 'garage') emit('exit')
    else if (phase.value === 'racing') toggle()
    else if (phase.value === 'room') return
    else if (lobby.value?.rematch) showLobby()
    else garage()
    return
  }
  if (phase.value !== 'racing' || paused.value) return
  if (e.code.startsWith('Arrow')) e.preventDefault()
  if (!e.repeat) device.key(e.code, true)
}
function up(e: KeyboardEvent) {
  device.key(e.code, false)
}
function blur() {
  resetControls()
  if (phase.value === 'racing' && !socket) paused.value = true
}
function animate(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (!view) return
  const active = phase.value === 'racing'
  if (
    phase.value === 'results' &&
    !socket &&
    !state.value.cup &&
    state.value.drivers.some((q) => !q.finish)
  ) {
    acc += dt
    while (acc >= tick) {
      step(state.value, [])
      acc -= tick
    }
    state.value = { ...state.value }
  }
  if (active && (!paused.value || socket)) {
    if (socket) {
      if (now - lastSend > 25 && socket.active) {
        const data = readControls()
        reverse.value = data.reverse
        lastSend = now
        socket.send(paused.value ? controls() : data.input)
      }
    } else {
      acc += dt
      while (acc >= tick) {
        const data = readControls()
        reverse.value = data.reverse
        step(state.value, [data.input])
        acc -= tick
        if (state.value.drivers[id.value].finish) {
          settleCup(state.value)
          break
        }
      }
      state.value = { ...state.value }
    }
    replay.capture(state.value, id.value)
    if (me.value.finish || state.value.cup?.awarded || lobby.value?.rematch) {
      replayReady.value = replay.begin()
      phase.value = 'results'
      paused.value = false
      const finish = me.value.finish
      if (finish?.by === 'human' && (!record.value || finish.time < record.value)) {
        newBest.value = true
        record.value = finish.time
        localStorage.setItem(recordKey(), String(record.value))
      }
    }
  }
  const clip = replaying.value ? replay.sample(dt) : undefined
  if (!clip && replaying.value) replaying.value = false
  audio?.update(
    me.value,
    state.value,
    !replaying.value && !paused.value && !props.muted && (active || phase.value === 'results'),
    props.music,
    incomingPower(state.value, me.value),
    finishPlace.value,
  )
  if (!paused.value || socket) {
    const elapsed = socket ? (now - received) / 1000 : acc
    markers.value = view.draw(
      clip?.frame ?? state.value,
      id.value,
      dt,
      phase.value === 'room' ? 'room' : isGarage.value,
      reverse.value && active,
      clip?.elapsed ?? (active ? elapsed : 0),
      clip ? 0 : finishPlace.value,
      undefined,
      !!clip,
    )
  }
  frame = requestAnimationFrame(animate)
}
onMounted(async () => {
  choose(car.value)
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  await document.fonts.ready
  if (!canvas.value) return
  try {
    view = createView(canvas.value, track.value)
    ready.value = true
    if (props.destination) {
      mode.value = 'Join'
      code.value = props.destination.room
      begin(props.destination.ticket)
    }
    frame = requestAnimationFrame(animate)
  } catch (error) {
    console.error(error)
    issue.value = 'Could not start 3D racing. Check WebGL support.'
  }
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('keyup', up)
  window.removeEventListener('blur', blur)
  cancelAnimationFrame(frame)
  socket?.close()
  socket = undefined
  audio?.stop()
  view?.destroy()
})
</script>
<template>
  <div v-if="connectionStatus" role="status" class="reconnecting">{{ connectionStatus }}</div>
  <RaceParty
    :offline="!!connectionStatus"
    v-if="phase === 'room' && lobby && leading"
    :party="lobby"
    :leader="leading"
    @action="socket?.send($event)"
    @rename="rename"
    @exit="garage"
  />
  <main
    :inert="phase === 'room'"
    class="slipstream"
    :class="{
      boosting: phase === 'racing' && (me.boost || me.comet),
      damaged: phase === 'racing' && me.hit > 0.76,
    }"
  >
    <canvas ref="canvas" :aria-label="track.name"></canvas>
    <template v-if="isGarage">
      <div class="garage-bg"></div>
      <button class="race-back" @click="emit('exit')"><ArrowLeft /> Lobby</button>
      <div class="course-brand">
        <small><Flag /> Hammy Havoc <i></i> Combat racing</small>
        <h1>Slip<span>stream</span></h1>
        <b>{{ track.name }}</b>
        <span
          >3 laps &nbsp; / &nbsp; 8 racers &nbsp; / &nbsp;
          {{ (track.length / 1000).toFixed(2) }} km</span
        >
        <p>{{ state.cup ? 'Golden Paw Cup · Race 1 of 4' : track.tip }}</p>
      </div>
      <TrackPicker
        v-if="phase === 'garage' && mode !== 'Join'"
        :selection="selection"
        @select="selectEvent"
      />
      <div class="race-settings">
        <div class="garage-title">
          <h2 aria-live="polite">{{ characterNames[character] }}</h2>
          <PlayerName v-if="phase === 'garage'" :name="name" compact @rename="rename" />
          <button aria-label="Toggle race sound" @click="emit('sound')">
            <VolumeX v-if="muted" /><Volume2 v-else />
          </button>
        </div>
        <div class="driver-options" role="group" aria-label="Choose your driver">
          <button
            v-for="c in characters"
            :key="c"
            :aria-pressed="character === c"
            :aria-label="characterNames[c]"
            :title="characterNames[c]"
            :disabled="phase === 'connecting'"
            @click="chooseDriver(c)"
          >
            <DriverBadge :character="c" />
            {{ characterNames[c].split(' ')[0] }}
          </button>
        </div>
        <div class="car-options" role="group" aria-label="Choose your ride">
          <button v-for="(c, i) in chassis" :key="c" :aria-pressed="car === c" @click="choose(c)">
            <component :is="[Shield, Zap, Gauge][i]" />{{ specs[c].name }}
          </button>
        </div>
        <p>{{ machine.description }}</p>
        <div class="race-stats">
          <div
            v-for="[label, value] in [
              ['Speed', machine.max / 56],
              ['Launch', machine.acceleration / 34],
              ['Grip', machine.grip / 1.16],
              ['Armor', machine.armor / 122],
            ]"
            :key="label"
          >
            <span>{{ label }}</span>
            <div><i :style="{ width: Number(value) * 100 + '%' }"></i></div>
          </div>
        </div>
        <div v-if="online" class="race-modes">
          <button v-for="m in modes" :key="m" :aria-pressed="m === mode" @click="selectMode(m)">
            <component :is="m === 'Solo' ? Bot : m === 'Host' ? Radio : Users" />{{ m }}
          </button>
        </div>
        <label v-if="mode === 'Join'" class="race-difficulty"
          >Room code
          <input v-model.trim="code" placeholder="XXXXX" maxlength="5" autocomplete="off"
        /></label>
        <div v-else class="race-difficulty">
          Rival skill
          <button aria-label="Easier rivals" @click="level = (level + 2) % 3">
            <ChevronLeft /></button
          ><b>{{ difficulty[level] }}</b
          ><button aria-label="Harder rivals" @click="level = (level + 1) % 3">
            <ChevronRight />
          </button>
        </div>
        <button
          class="race-primary"
          :disabled="!ready || phase === 'connecting' || (mode === 'Join' && code.length !== 5)"
          @click="begin()"
        >
          <Play fill="currentColor" />{{
            !ready
              ? 'Loading…'
              : phase === 'connecting'
                ? 'Connecting…'
                : mode === 'Solo'
                  ? state.cup
                    ? 'Start Grand Prix'
                    : 'Start race'
                  : mode === 'Host'
                    ? 'Create room'
                    : 'Join room'
          }}
        </button>
        <div v-if="issue" role="alert">{{ issue }}</div>
        <div v-else-if="record" class="best">
          <Trophy /> Personal best &nbsp; {{ clock(record) }}
        </div>
      </div>
      <div class="race-keys">
        <span
          v-for="[key, action] in [
            ['WASD', 'Drive'],
            ['Shift', 'Drift · release to boost'],
            ['E', 'Use item'],
            ['C', 'Look back'],
            ['Esc', 'Menu'],
          ]"
          :key="key"
          ><kbd>{{ key }}</kbd
          >{{ action }}</span
        >
      </div>
    </template>
    <template v-else-if="phase === 'racing'">
      <RaceHud
        :key="track.id"
        :state="state"
        :id="id"
        :markers="markers"
        :reverse="reverse"
        :gamepad="gamepad"
        @pause="toggle"
      />
      <div class="race-touch">
        <button
          v-for="[key, label] in touchButtons"
          :key="key"
          :class="{
            'item-ready': key === 'KeyE' && me.power,
            held: (key === 'ShiftLeft' && me.driftHeld) || (key === 'KeyC' && reverse),
          }"
          :aria-label="key === 'KeyA' ? 'Steer left' : key === 'KeyD' ? 'Steer right' : label"
          @pointerdown.prevent="device.touch($event, key)"
          @lostpointercapture="device.release"
          @pointerup="device.release"
          @pointercancel="device.release"
        >
          {{ label }}
        </button>
        <button :aria-pressed="autoGas" aria-label="Automatic gas" @click="autoGas = !autoGas">
          Gas
        </button>
      </div>
      <div v-if="paused" class="race-cover">
        <section class="race-panel">
          <h2>{{ socket ? 'Race in progress' : 'Paused' }}</h2>
          <PlayerName :name="me.name" :online="!!socket" @rename="rename" />
          <p>
            Steer with WASD or arrows. Hold Shift or Drift into a bend. Countersteer to go wider, or
            tap Brake with gas held to tighten the turn. Release Drift on blue, gold or pink sparks
            to boost. Pink lasts longest.
          </p>
          <p>
            Tap Drift to hop a peel. Hold it straight until gold, then release to jump. Tap at
            takeoff for a stunt boost. Steer as you tap to corkscrew. At the wing beacons, steer the
            glider or hold Brake to dive. Bump other racers in the blue tunnels for a shared boost.
          </p>
          <p v-if="track.split">
            Follow the teal current. Hit the small blue ramps to grind left or ride the wall on the
            right. Tap Drift to jump off. Glide left for the double or dive right onto the orange
            boost. At the split, choose speed on the left or items on the right.
          </p>
          <p>
            Beat rivals to a ? box or steer for a free one. Stacked boxes fill both slots. Press E
            or tap Item. Trio and Bunch have three separate charges. Drive through coins for +1% top
            speed each, up to 10. At ten, collect more to repair your shield. Recover spilled coins
            after a hit.
          </p>
          <p>
            Gamepad · Steer with the left stick, RT / LT for gas and brake, RB to drift, B for items
            and LB to look back. Hold C or Rear for the same view.
          </p>
          <details class="power-guide">
            <summary>Item guide · {{ powers.length }} items</summary>
            <p>
              The further you trail, the stronger the draw. Comet steers for you. A trailing peel
              stops one Tracker. Drop it to set a trap. Block a Crown with Aegis or use Nova just
              before it lands.
            </p>
            <div v-for="name in powers" :key="name" :style="{ color: cards[name][1] }">
              <component :is="icons[name]" /><b>{{ name }}</b
              ><span>{{ cards[name][0] }}</span>
            </div>
          </details>
          <button class="race-primary" @click="toggle"><Play />Resume</button>
          <button v-if="!socket" class="secondary" @click="begin()">
            <RotateCcw />{{ state.cup ? 'Restart cup' : 'Restart race' }}
          </button>
          <button class="secondary" @click="emit('sound')">
            {{ muted ? 'Enable sound' : 'Mute sound' }}
          </button>
          <button class="secondary" @click="garage">Return to garage</button>
        </section>
      </div>
    </template>
    <button v-else-if="replaying" class="replay-back" @click="replaying = false">
      Finish replay · Back to results
    </button>
    <CupResults
      :replay="replayReady"
      @replay="playFinish"
      v-else-if="phase === 'results' && state.cup"
      :rematch="!!lobby?.rematch"
      :state="state"
      :id="id"
      :host="!socket || host === id"
      :new-best="newBest"
      @next="advance"
      @exit="garage"
      @restart="socket ? showLobby() : begin()"
    />
    <div v-else-if="phase === 'results'" class="race-cover results">
      <div class="finish-flag" aria-hidden="true">Finish!</div>
      <section class="race-panel">
        <small>{{
          me.finish?.by === 'bot'
            ? 'Bot finish'
            : newBest
              ? 'New personal best'
              : track.name + ' · Finish'
        }}</small>
        <h2>
          <template v-if="!finishPlace">Race over</template>
          <template v-else-if="finishPlace === 1">Victory!</template>
          <template v-else
            >{{ finishPlace
            }}{{ finishPlace === 2 ? 'nd' : finishPlace === 3 ? 'rd' : 'th' }} place</template
          >
        </h2>
        <div v-for="(q, index) in order" :key="q.id" class="grid-row" :class="{ you: q.id === id }">
          <span>{{ index + 1 }} <DriverBadge :character="q.character" /> {{ q.name }}</span
          ><span>{{ specs[q.car].name }}</span
          ><b>{{ q.finish ? clock(q.finish.time) : lobby?.rematch ? 'DNF' : 'Racing' }}</b>
        </div>
        <div class="lap-results">
          <div
            v-for="(split, i) in me.lapTimes"
            :key="i"
            :class="{ fastest: split === Math.min(...me.lapTimes) }"
          >
            Lap {{ i + 1 }} <b>{{ clock(split) }}</b>
          </div>
        </div>
        <p>
          {{ me.kos }} {{ me.kos === 1 ? 'spinout' : 'spinouts' }} &nbsp; / &nbsp;
          {{ me.stunts }} tricks · {{ me.rides }} rides · {{ me.blocks }} blocks
        </p>
        <button v-if="replayReady" class="secondary" @click="playFinish">Watch finish</button>
        <PartyReturn v-if="lobby?.rematch" race @back="showLobby" />
        <p v-else-if="socket">Waiting for the other drivers…</p>
        <button v-else class="race-primary" @click="begin()"><RotateCcw />Race again</button>
        <button v-if="!lobby?.rematch" class="secondary" @click="garage">
          {{ socket ? 'Leave party' : 'Return to garage' }}
        </button>
      </section>
    </div>
  </main>
</template>
