<script setup lang="ts">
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
  race,
  specs,
  standings,
  step,
  tick,
  type Car,
} from './simulation'
import { cards, powers } from './powerDeck'
import { icons } from './powerIcons'
import { incomingPower } from './racePowers'
import { inputDevice } from './input'
import { createView, type Marker } from './view'
import { connectRace } from './connection'
import type { Frame } from './protocol'
import RaceHud from './RaceHud.vue'
import { tone } from '../audio'
import { raceAudio } from './audio'
import './race.css'
import './hud.css'

const props = defineProps<{
  name: string
  skin: number
  muted: boolean
  music: boolean
  online: boolean
}>()
const emit = defineEmits<{ exit: []; sound: []; rename: [name: string] }>()
const canvas = ref<HTMLCanvasElement>()
const car = ref<Car>(chassis.find((c) => c === localStorage.getItem('raceCar')) ?? 'buggy')
const level = ref(1)
const mode = ref<'Solo' | 'Host' | 'Join'>('Solo')
const modes = ['Solo', 'Host', 'Join'] as const
const phase = ref<'garage' | 'connecting' | 'room' | 'racing' | 'results'>('garage')
const paused = ref(false),
  ready = ref(false),
  issue = ref(''),
  code = ref(''),
  host = ref(0),
  id = ref(0)
const record = ref(Number(localStorage.getItem('slipstreamBest')) || 0),
  newBest = ref(false)
const state = shallowRef(race(level.value, props.skin))
const markers = shallowRef<Marker[]>([])
const me = computed(() => ({ ...state.value.drivers[id.value] }))
const order = computed(() => standings(state.value))
const finishPlace = computed(() =>
  me.value.finish ? order.value.findIndex((q) => q.id === id.value) + 1 : 0,
)
const machine = computed(() => specs[car.value])
const entry = () => ({ name: props.name, skin: props.skin, car: car.value })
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
  ['Space', 'Fire'],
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
  paused.value = false
  id.value = 0
  phase.value = 'garage'
  resetControls()
  state.value = race(level.value, props.skin)
  choose(car.value)
}
function selectMode(next: (typeof modes)[number]) {
  mode.value = next
  issue.value = ''
}
function begin() {
  paused.value = false
  issue.value = ''
  newBest.value = false
  resetControls()
  tone(340, 0.27, 1120)
  audio?.stop()
  audio = raceAudio()
  acc = 0
  if (mode.value === 'Solo') {
    state.value = race(level.value, props.skin)
    state.value.drivers[0] = driver(0, entry(), false)
    phase.value = 'racing'
    return
  }
  phase.value = 'connecting'
  socket = connectRace(
    {
      ...entry(),
      room: mode.value === 'Host' ? '' : code.value.toUpperCase().trim(),
      level: level.value,
    },
    receive,
    (reason) => {
      if (phase.value === 'results') return
      issue.value = reason || 'Race connection lost. Try again.'
      garage()
    },
  )
}
function receive(data: Frame) {
  id.value = data.id
  host.value = data.host
  code.value = data.room
  state.value = data.state
  if (phase.value === 'results') return
  phase.value = data.started ? 'racing' : 'room'
  if (data.started) {
    received = performance.now()
  }
}
function toggle() {
  if (phase.value !== 'racing') return
  resetControls()
  paused.value = !paused.value
}
function onKey(e: KeyboardEvent) {
  if (e.code === 'Escape' && !e.repeat) {
    if (phase.value === 'garage') emit('exit')
    else if (phase.value === 'racing') toggle()
    else garage()
    return
  }
  if (phase.value !== 'racing' || paused.value) return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (!e.repeat) device.key(e.code, true)
}
function up(e: KeyboardEvent) {
  device.key(e.code, false)
}
function mouseUp() {
  device.key('Mouse', false)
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
  if (phase.value === 'results' && !socket && state.value.drivers.some((q) => !q.finish)) {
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
      }
      state.value = { ...state.value }
    }
    if (me.value.finish) {
      phase.value = 'results'
      paused.value = false
      if (!record.value || me.value.finish < record.value) {
        newBest.value = true
        record.value = me.value.finish
        localStorage.setItem('slipstreamBest', String(record.value))
      }
    }
  }
  audio?.update(
    me.value,
    state.value,
    !paused.value && !props.muted && (active || phase.value === 'results'),
    props.music,
    incomingPower(state.value, me.value),
    finishPlace.value,
  )
  if (!paused.value || socket) {
    const elapsed = socket ? (now - received) / 1000 : acc
    markers.value = view.draw(
      state.value,
      id.value,
      dt,
      isGarage.value,
      reverse.value && active,
      active ? elapsed : 0,
      finishPlace.value,
    )
  }
  frame = requestAnimationFrame(animate)
}
onMounted(async () => {
  choose(car.value)
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  window.addEventListener('pointerup', mouseUp)
  await document.fonts.ready
  if (!canvas.value) return
  try {
    view = createView(canvas.value)
    ready.value = true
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
  window.removeEventListener('pointerup', mouseUp)
  cancelAnimationFrame(frame)
  socket?.close()
  socket = undefined
  audio?.stop()
  view?.destroy()
})
</script>
<template>
  <main
    class="slipstream"
    :class="{
      boosting: phase === 'racing' && (me.boost || me.comet),
      damaged: phase === 'racing' && me.hit > 0.76,
    }"
  >
    <canvas
      ref="canvas"
      aria-label="Aurora Run"
      @pointerdown="
        (e) => {
          if (phase === 'racing' && !paused && e.button === 0) device.key('Mouse', true)
        }
      "
    ></canvas>
    <template v-if="isGarage">
      <div class="garage-bg"></div>
      <button class="race-back" @click="emit('exit')"><ArrowLeft /> Lobby</button>
      <div class="course-brand">
        <small><Flag /> Hammy Havoc <i></i> Combat racing</small>
        <h1>Slip<span>stream</span></h1>
        <b>Aurora Run</b> <span>3 laps &nbsp; / &nbsp; 8 racers &nbsp; / &nbsp; 2.38 km</span>
      </div>
      <div class="race-settings">
        <div class="garage-title">
          <h2>Choose your ride</h2>
          <PlayerName v-if="phase === 'garage'" :name="name" compact @rename="rename" />
          <button aria-label="Toggle race sound" @click="emit('sound')">
            <VolumeX v-if="muted" /><Volume2 v-else />
          </button>
        </div>
        <div class="car-options">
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
          @click="begin"
        >
          <Play fill="currentColor" />{{
            !ready
              ? 'Loading…'
              : phase === 'connecting'
                ? 'Connecting…'
                : mode === 'Solo'
                  ? 'Start race'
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
            ['Space', 'Fire'],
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
    <div v-else-if="phase === 'room'" class="race-cover">
      <section class="race-panel">
        <small>Share your room code</small>
        <h2 class="room-code">{{ code }}</h2>
        <PlayerName :name="me.name" online @rename="rename" />
        <div v-for="q in state.drivers" :key="q.id" class="grid-row" :class="{ you: q.id === id }">
          <span>{{ q.name }} {{ q.id === id ? '· YOU' : '' }}</span
          ><span>{{ specs[q.car].name }}</span
          ><b>{{ q.bot ? 'BOT' : q.id === host ? 'HOST' : 'READY' }}</b>
        </div>
        <button v-if="id === host" class="race-primary" @click="socket?.send('start')">
          <Flag />Start race
        </button>
        <p v-else>Waiting for the host to start</p>
        <button class="secondary" @click="garage">Leave room</button>
      </section>
    </div>
    <template v-else-if="phase === 'racing'">
      <RaceHud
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
            Tap Drift to hop a peel. Tap on the blue arrows for a stunt boost on landing. Steer as
            you tap to corkscrew. On the second jump, steer the glider or hold Brake to dive. Bump
            other racers in the blue tunnels for a shared boost.
          </p>
          <p>
            Hold Space or click to fire. Stacked ? boxes fill both slots. Press E or tap Item to use
            the first and move the next one up. Drive through coins for +1% top speed each, up to
            10. A spinout or fall resets your coins to zero.
          </p>
          <p>
            Gamepad · Steer with the left stick, RT / LT for gas and brake, RB to drift, X to fire,
            B for items and LB to look back. Hold C or Rear for the same view.
          </p>
          <details class="power-guide">
            <summary>Item guide · {{ powers.length }} items</summary>
            <p>
              The further you trail, the stronger the draw. Comet steers for you. Drop a Banana to
              stop a Tracker. Block a Crown with Aegis or use Nova just before it lands.
            </p>
            <div v-for="name in powers" :key="name" :style="{ color: cards[name][1] }">
              <component :is="icons[name]" /><b>{{ name }}</b
              ><span>{{ cards[name][0] }}</span>
            </div>
          </details>
          <button class="race-primary" @click="toggle"><Play />Resume</button>
          <button v-if="!socket" class="secondary" @click="begin"><RotateCcw />Restart race</button>
          <button class="secondary" @click="emit('sound')">
            {{ muted ? 'Enable sound' : 'Mute sound' }}
          </button>
          <button class="secondary" @click="garage">Return to garage</button>
        </section>
      </div>
    </template>
    <div v-else class="race-cover results">
      <div class="finish-flag" aria-hidden="true">Finish!</div>
      <section class="race-panel">
        <small>{{ newBest ? 'New personal best' : 'Aurora Run · Finish' }}</small>
        <h2>
          <template v-if="finishPlace === 1">Victory!</template>
          <template v-else
            >{{ finishPlace
            }}{{ finishPlace === 2 ? 'nd' : finishPlace === 3 ? 'rd' : 'th' }} place</template
          >
        </h2>
        <div v-for="(q, index) in order" :key="q.id" class="grid-row" :class="{ you: q.id === id }">
          <span>{{ index + 1 }} &nbsp; {{ q.name }}</span
          ><span>{{ specs[q.car].name }}</span
          ><b>{{ q.finish ? clock(q.finish) : 'Racing' }}</b>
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
          {{ me.kos }} {{ me.kos === 1 ? 'spinout' : 'spinouts' }} &nbsp; / &nbsp; {{ me.coins }}
          {{ me.coins === 1 ? 'coin' : 'coins' }} at the flag
        </p>
        <button v-if="mode === 'Solo'" class="race-primary" @click="begin">
          <RotateCcw />Race again
        </button>
        <button class="secondary" @click="garage">Return to garage</button>
      </section>
    </div>
  </main>
</template>
