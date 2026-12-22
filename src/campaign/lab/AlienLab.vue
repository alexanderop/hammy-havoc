<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { aim, Game, input, pt, type State } from '../../game'
import type { Options } from '../../catalog'
import { compileArena } from '../../maps/compiler'
import { View } from '../../view'
import { perform, type Action, type AlienKind, type Move } from '../alien'
import { DebugLines } from '../debugLines'
import type { Gesture } from '../gestures'
import { Puppet } from './puppet'
import { edge, stage } from './range'
import { routines, speedOf, type Beat } from './routines'

defineEmits<{ exit: [] }>()
const params = new URLSearchParams(location.search)
const pick = <V extends string>(all: readonly V[], key: string, fallback: V) =>
  all.find((value) => value === params.get(key)) ?? fallback
const number = (key: string, fallback: number) => {
  const text = params.get(key)
  const value = Number(text)
  return text !== null && Number.isFinite(value) ? value : fallback
}

const kinds = ['squeaker', 'alpha', 'bulwark', 'crusher', 'stalker', 'nibbler', 'infected'] as const
const actions = [
  'sleep',
  'guard',
  'startle',
  'fight',
  'suppress',
  'peek',
  'throw',
  'taunt',
  'cover',
  'search',
  'charge',
  'flee',
  'cower',
  'martyr',
  'recover',
  'aim',
  'leap',
  'swarm',
  'slam',
  'brace',
] as const satisfies readonly Action[]
const moves = ['walk', 'sidestep', 'scoot', 'backpedal'] as const satisfies readonly Move[]
const tabs = ['inspect', 'showcase'] as const
type Tab = (typeof tabs)[number]
const tab = ref<Tab>(pick(tabs, 'tab', 'showcase'))
const settings = reactive({
  kind: pick(kinds, 'kind', 'alpha'),
  action: pick<Action>(actions, 'action', 'fight'),
  move: pick<Move>(moves, 'move', 'walk'),
  speed: number('speed', 0),
  heading: number('heading', 0),
  turn: number('turn', 0),
  pitch: number('pitch', 0),
  low: params.has('low'),
  fire: params.has('fire'),
})
const rates = [0.1, 0.25, 0.5, 1] as const
const rate = ref(1)
const paused = ref(false)
const bones = ref(params.has('bones'))
const names = ref(true)
const hidden = ref(false)
// A phone has no room for the panel and the alien. Start with the alien.
const folded = ref(matchMedia('(max-width: 640px), (max-height: 480px)').matches)
const film = ref(false)
const canvas = ref<HTMLCanvasElement>()
const strip = ref<HTMLCanvasElement>()
const failed = ref('')
/** The performer the camera is following in the showcase. */
const focused = ref(0)
const labels = shallowRef<{ id: number; x: number; y: number; title: string; note: string }[]>([])
const readout = shallowRef<[string, string][]>([])
const angles = { Front: 0, 'Three-quarter': 0.7, Side: Math.PI / 2, Back: Math.PI } as const
type Angle = keyof typeof angles
// SAFETY: `angles` is the only source of its own keys.
const viewpoints = Object.keys(angles) as Angle[]
/** Where to look and from how far away, so each alien fills the same share of the frame. */
const frames: Record<AlienKind, { height: number; room: number }> = {
  squeaker: { height: 0.95, room: 5.4 },
  alpha: { height: 1.3, room: 7.6 },
  bulwark: { height: 1.05, room: 6.2 },
  crusher: { height: 1.7, room: 10 },
  stalker: { height: 1.55, room: 8.4 },
  nibbler: { height: 0.5, room: 3.4 },
  infected: { height: 0.95, room: 5.4 },
}

const repertoire: Partial<Record<AlienKind, readonly Gesture[]>> = {
  squeaker: ['alarm', 'wake', 'point', 'stagger', 'stumble', 'scratch', 'peer', 'fumble', 'cheer'],
  alpha: ['roar', 'order', 'stun', 'stagger', 'sniff', 'flex', 'laugh'],
  bulwark: ['bang', 'stun', 'stagger', 'polish', 'peer'],
  crusher: ['thump', 'stagger', 'yawn', 'scratch'],
  stalker: ['land', 'flail', 'stagger', 'scan', 'polish'],
  infected: ['rise', 'screech', 'twitch', 'stagger', 'wake'],
}
const gestureNames = computed(() => repertoire[settings.kind] ?? [])

const tick = 1 / 60
const camera = new T.PerspectiveCamera(42, 1, 0.1, 200)
let view: View | undefined
let controls: OrbitControls | undefined
let skeleton: DebugLines | undefined
let scene: State | undefined
let puppets: Puppet[] = []
let frame = 0,
  last = 0,
  acc = 0,
  clock = 0
const idle = input()
const follow = new T.Vector3()

const beat = computed<Beat>(() => ({
  time: Infinity,
  action: settings.action,
  move: settings.move,
  speed: settings.speed,
  heading: (settings.heading * Math.PI) / 180,
  turn: settings.turn,
  low: settings.low,
  fire: settings.fire,
}))
const subject = () => (tab.value === 'inspect' ? puppets[0] : undefined)
const star = () => subject() ?? puppets.find(({ pilot }) => pilot.id === focused.value)

function options(players: number): Options {
  return {
    name: 'Target',
    skin: 0,
    map: 1,
    mode: 0,
    level: 1,
    players,
    online: false,
    room: '',
  }
}
function look(eye: T.Vector3, target: T.Vector3) {
  camera.position.copy(eye)
  controls?.target.copy(target)
  controls?.update()
  follow.set(0, 0, 0)
}
function visit(id: number) {
  focused.value = focused.value === id ? 0 : id
  if (focused.value) face('Three-quarter')
  else overview()
}
// Shift the crowd clear of the panel on a wide screen.
const overview = () => {
  const { innerWidth, innerHeight } = window
  const aside = innerWidth > 640 && !folded.value ? -11 : 0
  const back = Math.max(1, 1.5 / (innerWidth / innerHeight))
  look(new T.Vector3(aside, 32 * back, 46 * back), new T.Vector3(aside, 0, -1))
}
function face(angle: Angle) {
  const puppet = star()
  if (!puppet) return
  const { p, yaw } = puppet.pilot
  const way = aim(yaw + angles[angle], angle === 'Three-quarter' ? 0.16 : 0.06)
  const { height, room } = frames[puppet.kind]
  const target = new T.Vector3(p.x, height, p.z)
  look(
    target.clone().addScaledVector(way, room * Math.max(1, (0.9 * innerHeight) / innerWidth)),
    target,
  )
  follow.set(p.x, p.y, p.z)
}
// A row per family, spaced so each routine can run in place.
const rows: AlienKind[][] = [
  ['squeaker'],
  ['alpha'],
  ['bulwark'],
  ['crusher'],
  ['stalker', 'nibbler', 'infected'],
]
function gallery() {
  // The renderer looks pilots up by seat, so the numbers have to run on.
  let seat = 1
  puppets = rows.flatMap((family, row) => {
    const cast = routines.filter((routine) => family.includes(routine.kind))
    return cast.map((routine, i) => {
      const at = pt((i - (cast.length - 1) / 2) * 8.4, 0, 21 - row * 10.5)
      return new Puppet(seat++, routine.kind, at, Math.PI, routine)
    })
  })
}
function build() {
  cancelAnimationFrame(frame)
  controls?.dispose()
  skeleton = undefined
  view?.destroy()
  view = undefined
  failed.value = ''
  labels.value = []
  acc = clock = focused.value = 0
  const config = options(2)
  const { state } = new Game(config, stage, 7)
  scene = state
  try {
    view = new View(canvas.value!, config, 0, compileArena(config, stage))
  } catch (error) {
    console.error(error)
    failed.value = 'The lab needs WebGL 2.'
    return
  }
  view.arena.boundary.visible = false
  skeleton = new DebugLines(view.scene)
  controls = new OrbitControls(camera, canvas.value)
  controls.maxPolarAngle = 1.56
  controls.enableDamping = true
  // Only the camera's pilot stays from the match. It has no body here.
  const [observer] = state.players
  observer.dead = 0.5
  observer.p = pt(0, 0, edge - 2)
  if (tab.value === 'inspect')
    puppets = [new Puppet(1, settings.kind, pt(), number('yaw', Math.PI))]
  else gallery()
  state.players = [observer, ...puppets.map((puppet) => puppet.pilot)]
  if (tab.value === 'inspect') face(pick(viewpoints, 'view', 'Three-quarter'))
  else overview()
  last = performance.now()
  frame = requestAnimationFrame(run)
}
function step(dt: number) {
  clock += dt
  for (const puppet of puppets) puppet.step(dt, subject() && beat.value)
  const single = subject()
  if (!single) return
  single.pilot.pitch = settings.pitch
  // Wrap at the edge of the floor. Feet replant and the camera comes along.
  const { p } = single.pilot
  for (const axis of ['x', 'z'] as const)
    if (Math.abs(p[axis]) > edge - 6) {
      const shift = -Math.sign(p[axis]) * 2 * (edge - 6)
      p[axis] += shift
      follow[axis] += shift
      camera.position[axis] += shift
      if (controls) controls.target[axis] += shift
    }
}
function draw(dt: number) {
  if (!view || !scene || !controls) return
  const single = star()
  if (single) {
    const { p } = single.pilot
    const dx = p.x - follow.x,
      dy = p.y - follow.y,
      dz = p.z - follow.z
    const shift = new T.Vector3(dx, dy, dz)
    camera.position.add(shift)
    controls.target.add(shift)
    follow.set(p.x, p.y, p.z)
  }
  controls.update()
  const { x, y, z } = camera.position
  const { target } = controls
  overlay(dt)
  view.draw(scene, idle, dt, clock, 0, {
    observe: { eye: pt(x, y, z), focus: pt(target.x, target.y, target.z), fov: camera.fov },
  })
}
function overlay(dt: number) {
  if (!skeleton || !view) return
  skeleton.lines.visible = bones.value
  if (!bones.value) return
  skeleton.clear()
  for (const rig of view.alienRigs()) {
    skeleton.rig(rig)
    for (const print of rig.feet.landed) skeleton.track(print.at)
  }
  skeleton.finish(dt)
}
const spot = new T.Vector3()
function annotate() {
  if (!view) return
  if (tab.value === 'showcase' && names.value)
    labels.value = puppets.flatMap(({ pilot, routine }) => {
      spot.set(pilot.p.x, 2 * frames[pilot.alien!.kind].height + 0.5, pilot.p.z).project(view!.lens)
      if (!routine || Math.abs(spot.z) > 1) return []
      const { name: title, note } = routine
      return { id: pilot.id, x: 50 + 50 * spot.x, y: 50 - 50 * spot.y, title, note }
    })
  else labels.value = []
  const single = subject()
  const [rig] = view.alienRigs()
  if (!single || !rig) return
  const { alien, pilot } = single
  readout.value = [
    ['Action', alien.action + ' · ' + alien.held.toFixed(1) + ' s'],
    ['Gesture', alien.gesture ? alien.gesture + ' ' + alien.gestureAge.toFixed(2) : 'none'],
    ['Speed', Math.hypot(pilot.v.x, pilot.v.z).toFixed(2)],
    ['Stride', rig.feet.phase.toFixed(2)],
    ['Lean', rig.pose.lean.at.toFixed(2) + ' → ' + rig.target.lean.toFixed(2)],
    ['Crouch', rig.pose.drop.at.toFixed(2) + ' → ' + rig.target.drop.toFixed(2)],
  ]
}
function run(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  let shown = 0
  if (!paused.value && !film.value) {
    acc += dt * rate.value
    // Slow motion steps the pose at the display rate instead of repeating frames.
    const size = tick * Math.min(1, rate.value * 2)
    while (acc >= size) {
      step(size)
      acc -= size
      shown += size
    }
  }
  if (!film.value) draw(shown)
  annotate()
  frame = requestAnimationFrame(run)
}
function nudge() {
  paused.value = true
  step(tick)
  draw(tick)
}
/** Sixteen frames of whatever happens next, side by side. */
function shoot(gap: number, cells = 16) {
  const target = strip.value
  if (!view || !target) return
  film.value = true
  const columns = 8
  const { width, height } = view.canvas
  const side = Math.min(width, height) * 0.8
  const size = 300
  target.width = columns * size
  target.height = Math.ceil(cells / columns) * size
  const paper = target.getContext('2d')!
  for (let i = 0; i < cells; i++) {
    for (let left = gap; left > 1e-6; left -= tick) {
      step(tick)
      draw(tick)
    }
    const x = (i % columns) * size,
      y = Math.floor(i / columns) * size
    paper.drawImage(
      view.canvas,
      (width - side) / 2,
      (height - side) / 2,
      side,
      side,
      x,
      y,
      size,
      size,
    )
    paper.fillStyle = '#04162dcc'
    paper.fillRect(x, y, 58, 20)
    paper.fillStyle = '#ffe261'
    paper.font = '700 13px sans-serif'
    paper.fillText(((i + 1) * gap).toFixed(2) + ' s', x + 6, y + 15)
  }
}
function save() {
  if (!strip.value) return
  const link = document.createElement('a')
  link.href = strip.value.toDataURL('image/png')
  link.download = settings.kind + '-' + settings.action + '.png'
  link.click()
}
function closeFilm() {
  film.value = false
  last = performance.now()
}
function act(gesture: Gesture) {
  const puppet = subject()
  if (puppet) perform(puppet.alien, gesture)
}
/** Picking an action always plays it from the start, even the same one again. */
function replay(action: Action) {
  settings.action = action
  subject()?.begin(beat.value)
}
const hits = { Front: 0, Right: Math.PI / 2, Back: Math.PI, Left: -Math.PI / 2 }
function walk(move: Move) {
  settings.move = move
  settings.speed = Math.round(speedOf(settings.kind, settings.action) * 10) / 10
  settings.heading = move === 'walk' ? 0 : move === 'backpedal' ? 180 : 90
}
function link() {
  const query = new URLSearchParams({ campaign: 'lab', tab: tab.value })
  if (tab.value === 'inspect')
    for (const [key, value] of Object.entries(settings))
      if (value !== false) query.set(key, String(value))
  if (bones.value) query.set('bones', '')
  return '?' + query.toString()
}
function key(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.repeat) return
  if (event.code === 'KeyH') hidden.value = !hidden.value
  if (event.code === 'Space') {
    event.preventDefault()
    paused.value = !paused.value
  }
  if (event.code === 'Period') nudge()
  if (event.code === 'KeyB') bones.value = !bones.value
  if (event.code === 'Escape' && film.value) closeFilm()
}
const swap = (kind: AlienKind) => (settings.kind = kind)
watch(tab, build)
watch(
  () => settings.kind,
  () => tab.value === 'inspect' && build(),
)
watch([tab, settings, bones], () => history.replaceState(history.state, '', link()))
onMounted(() => {
  build()
  window.addEventListener('keydown', key)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  controls?.dispose()
  view?.destroy()
})
defineExpose({ shoot })
</script>
<template>
  <main class="lab">
    <canvas ref="canvas" class="stage" aria-label="Alien preview"></canvas>
    <p v-if="failed" class="failed" role="alert">{{ failed }}</p>
    <template v-if="!film">
      <button
        v-for="label in labels"
        :key="label.id"
        class="tag"
        :aria-pressed="focused === label.id"
        :style="{ left: label.x + '%', top: label.y + '%' }"
        @click="visit(label.id)"
      >
        <b>{{ label.title }}</b><span v-if="focused === label.id">{{ label.note }}</span>
      </button>
    </template>
    <aside v-show="!hidden && !film">
      <div class="title">
        <h1>Alien Lab</h1>
        <button class="fold" :aria-expanded="!folded" @click="folded = !folded">
          {{ folded ? 'Controls' : 'Fold' }}
        </button>
        <button @click="$emit('exit')">Exit</button>
      </div>
      <div v-show="!folded">
        <div class="row tabs" role="tablist">
          <button
            v-for="name in tabs"
            :key="name"
            role="tab"
            :aria-selected="tab === name"
            @click="tab = name"
          >
            {{ name }}
          </button>
        </div>
        <fieldset>
          <legend>Time</legend>
          <div class="row">
            <button :aria-pressed="paused" @click="paused = !paused">
              {{ paused ? 'Play' : 'Pause' }}
            </button>
            <button @click="nudge">Step</button>
            <button v-for="r in rates" :key="r" :aria-pressed="rate === r" @click="rate = r">
              {{ r }}×
            </button>
          </div>
        </fieldset>
        <template v-if="tab === 'inspect'">
          <div class="row">
            <button
              v-for="kind in kinds"
              :key="kind"
              :aria-pressed="settings.kind === kind"
              @click="swap(kind)"
            >
              {{ kind }}
            </button>
          </div>
          <fieldset>
            <legend>Action</legend>
            <div class="row">
              <button
                v-for="action in actions"
                :key="action"
                :aria-pressed="settings.action === action"
                @click="replay(action)"
              >
                {{ action }}
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Move</legend>
            <div class="row">
              <button
                v-for="move in moves"
                :key="move"
                :aria-pressed="settings.move === move"
                @click="walk(move)"
              >
                {{ move }}
              </button>
            </div>
            <label
              >Speed<input
                v-model.number="settings.speed"
                type="range"
                min="0"
                max="12"
                step="0.1"
              /><output>{{ settings.speed.toFixed(1) }}</output></label
            >
            <label
              >Heading<input
                v-model.number="settings.heading"
                type="range"
                min="-180"
                max="180"
                step="15"
              /><output>{{ settings.heading }}°</output></label
            >
            <label
              >Turn<input
                v-model.number="settings.turn"
                type="range"
                min="-4"
                max="4"
                step="0.1"
              /><output>{{ settings.turn.toFixed(1) }}</output></label
            >
            <label
              >Aim<input
                v-model.number="settings.pitch"
                type="range"
                min="-0.7"
                max="0.7"
                step="0.05"
              /><output>{{ settings.pitch.toFixed(2) }}</output></label
            >
            <div class="row">
              <button :aria-pressed="settings.low" @click="settings.low = !settings.low">
                Low
              </button>
              <button :aria-pressed="settings.fire" @click="settings.fire = !settings.fire">
                Fire
              </button>
              <button @click="subject()?.dive(1.57)">Dive right</button>
              <button @click="subject()?.dive(-1.57)">Dive left</button>
              <button @click="subject()?.begin({ ...beat, swipe: true })">Swipe</button>
              <button @click="subject()?.begin({ ...beat, leap: true })">Jump</button>
            </div>
          </fieldset>
          <fieldset v-if="gestureNames.length">
            <legend>Gesture</legend>
            <div class="row">
              <button v-for="name in gestureNames" :key="name" @click="act(name)">
                {{ name }}
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Hit from</legend>
            <div class="row">
              <button v-for="(from, side) in hits" :key="side" @click="subject()?.hit(from, 0.25)">
                {{ side }}
              </button>
              <button @click="subject()?.hit(0, 0.3, false, true)">Break shield</button>
            </div>
            <div class="row">
              <button
                v-for="(from, side) in hits"
                :key="side"
                @click="subject()?.hit(from, 0.8, true)"
              >
                KO {{ side.toLowerCase() }}
              </button>
              <button @click="subject()?.reset()">Revive</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Camera</legend>
            <div class="row">
              <button v-for="(_, name) in angles" :key="name" @click="face(name)">
                {{ name }}
              </button>
            </div>
          </fieldset>
          <dl>
            <template v-for="[name, value] in readout" :key="name">
              <dt>{{ name }}</dt>
              <dd>{{ value }}</dd>
            </template>
          </dl>
        </template>
        <div class="row">
          <button :aria-pressed="bones" @click="bones = !bones">Skeleton · B</button>
          <button v-if="tab === 'showcase'" :aria-pressed="names" @click="names = !names">
            Names
          </button>
          <button @click="shoot(0.05)">Filmstrip</button>
          <button @click="shoot(0.1)">Long strip</button>
        </div>
        <p class="keys">Drag to orbit · Space pause · . step · H hide</p>
      </div>
    </aside>
    <section v-show="film" class="film" aria-label="Filmstrip">
      <canvas ref="strip"></canvas>
      <div class="row">
        <button @click="save">Save PNG</button>
        <button @click="closeFilm">Close</button>
      </div>
    </section>
  </main>
</template>
<style scoped>
.stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  display: block;
  touch-action: none;
}
aside {
  position: fixed;
  inset: 12px auto auto 12px;
  width: min(330px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  overflow: auto;
  padding: 14px 16px;
  border: 1px solid #a6efff55;
  border-radius: 12px;
  background: linear-gradient(112deg, #052438f2, #04162dee);
  color: #d9f6ff;
  font:
    700 13px/1.35 'Nunito Sans',
    sans-serif;
}
.title {
  display: flex;
  align-items: center;
  gap: 6px;
}
h1 {
  flex: 1;
  margin: 0;
  color: #ffdc54;
  font: normal 24px var(--round);
}
fieldset {
  margin: 10px 0 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0;
  color: var(--ice);
  font: 700 13px var(--bold);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}
button {
  min-height: 30px;
  padding: 4px 9px;
  border: 1px solid #a6efff33;
  border-radius: 6px;
  background: #123a54;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
button:hover {
  background: #1c5270;
}
button[aria-pressed='true'],
button[aria-selected='true'] {
  background: #ffdc54;
  color: #0a2233;
}
.tabs button {
  flex: 1;
  text-transform: capitalize;
}
label {
  display: grid;
  grid-template-columns: 58px 1fr 42px;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
}
input[type='range'] {
  width: 100%;
  accent-color: #ffdc54;
}
output,
dd {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 10px;
  margin: 12px 0 0;
}
dt {
  color: var(--ice);
}
dd {
  margin: 0;
}
.keys {
  margin: 10px 0 0;
  opacity: 0.75;
}
.tag {
  position: fixed;
  translate: -50% -100%;
  max-width: 190px;
  padding: 5px 9px;
  border-radius: 8px;
  background: #04162ddb;
  color: #d9f6ff;
  font:
    600 11px/1.25 'Nunito Sans',
    sans-serif;
  text-align: center;
}
.tag b {
  display: block;
  color: #ffdc54;
  font: normal 15px var(--round);
}
.film {
  position: fixed;
  inset: 0;
  display: grid;
  place-content: center;
  gap: 10px;
  padding: 16px;
  background: #020c18f2;
  color: #d9f6ff;
}
.film canvas {
  width: 100%;
  max-height: 84dvh;
  object-fit: contain;
}
.failed {
  position: fixed;
  inset: auto 0 40%;
  text-align: center;
}
@media (max-width: 640px) {
  aside {
    max-height: 46dvh;
  }
  button {
    min-height: 40px;
  }
}
</style>
