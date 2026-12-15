<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, triggerRef } from 'vue'
import { Pause, Play, RotateCcw, Mail, Sunrise, Navigation, Rocket } from '@lucide/vue'
import {
  ambience,
  announce,
  motor,
  sound,
  stopAnnouncer,
  tone,
  voiceLevel,
  voiceTime,
} from './audio'
import { clamp } from './arena'
import { logbook } from './voyage/save'
import { saved } from './savedSettings'
import { Morning, flight, finale } from './marigold/mission'
import { stations } from './marigold/receiver'
import { marigoldView } from './marigold/view'

const props = defineProps<{ sensitivity: number; music: boolean }>()
const emit = defineEmits<{ exit: []; select: [id: number] }>()
const book = logbook()
let prior = book.entry(1).seconds
const canvas = ref<HTMLCanvasElement>()
const mission = shallowRef(new Morning(saved('marigoldStage'), saved('marigoldCards')))
const paused = ref(false)
const complete = ref(false)
const failed = ref(false)
const touch = matchMedia('(pointer:coarse)').matches
const marker = shallowRef({ x: 50, y: 35, metres: 13, arrow: '◆' })
const keys = new Set<string>()
let view: ReturnType<typeof marigoldView> | undefined
let frame = 0,
  last = 0,
  steps = 0,
  note = 0,
  nextNote = 0
let waves: ReturnType<typeof ambience>
let engine: ReturnType<typeof motor>
let moving: number | undefined, looking: number | undefined
let originX = 0,
  originY = 0,
  lastX = 0,
  lastY = 0,
  side = 0,
  forward = 0
const melody = [392, 494, 587, 784, 740, 587, 494, 440, 330, 392, 494, 659, 587, 494, 440, 392]
const speaking = ref(false)
let clip: string | undefined
let offset = 0
function speak() {
  if (!clip) return
  speaking.value = true
  void announce(
    'marigold-' + clip,
    () => {
      speaking.value = false
    },
    true,
    undefined,
    offset,
  )
}
function syncDialogue(m: Morning) {
  const next = m.dialogue?.clip
  if (next === clip) return
  clip = next
  offset = 0
  if (clip && m.until <= m.time) speak()
  else {
    stopAnnouncer()
    speaking.value = false
  }
}
function audio() {
  waves ??= ambience(true)
}
function release() {
  keys.clear()
  moving = looking = undefined
  side = forward = 0
  if (document.pointerLockElement === canvas.value) document.exitPointerLock()
  engine?.stop()
  engine = undefined
  waves?.listen(false)
}
function pause() {
  if (complete.value || failed.value || paused.value) return
  paused.value = true
  save()
  offset = voiceTime() ?? offset
  stopAnnouncer()
  release()
}
function resume() {
  paused.value = false
  if (speaking.value) speak()
  last = performance.now()
  waves?.listen(mission.value.stage !== finale && !mission.value.receiver)
}
function restart() {
  clip = undefined
  speaking.value = false
  prior = 0
  mission.value = new Morning()
  book.save(1, 0, 0, 0)
  localStorage.removeItem('marigoldStage')
  localStorage.removeItem('marigoldCards')
  complete.value = false
  nextNote = note = steps = 0
  resume()
  syncDialogue(mission.value)
}
function save() {
  const m = mission.value
  book.save(1, 0, m.cards, prior + m.time)
  localStorage.setItem('marigoldStage', String(Math.min(m.stage, flight)))
  localStorage.setItem('marigoldCards', String(m.cards))
}
function tune(delta: number) {
  const radio = mission.value.receiver
  if (!radio || radio.response) return
  radio.tune(delta)
  const f = 220 + radio.strength * 38
  tone(f, 0.12, f, 0.035)
}
function interact() {
  const m = mission.value
  if (paused.value || complete.value || !m.prompt) return
  audio()
  m.interact()
  syncDialogue(m)
  save()
  if (m.receiver) {
    release()
    if (m.receiver.response) tone(329, 0.5, 493, 0.06)
    else tone(145, 0.21, 85, 0.035)
  } else sound('latch', 0.22)
  if (m.stage === finale) {
    release()
    tone(1020, 0.6, 50, 0.07)
  }
}
function down(e: KeyboardEvent) {
  if (e.code === 'Escape') {
    if (!e.repeat && !complete.value) {
      if (paused.value) resume()
      else pause()
    }
    return
  }
  if (paused.value || complete.value || failed.value || mission.value.stage === finale) return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  audio()
  if (mission.value.receiver) {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') tune(-1)
    if (e.code === 'KeyD' || e.code === 'ArrowRight') tune(1)
    if (e.code === 'KeyE') interact()
    return
  }
  keys.add(e.code)
  if (e.code === 'KeyE') interact()
  if (e.code === 'KeyF') mission.value.faceGoal()
}
function up(e: KeyboardEvent) {
  keys.delete(e.code)
}
function look(dx: number, dy: number) {
  const m = mission.value
  if (m.receiver) return
  const sensitivity = props.sensitivity * 0.000032
  m.yaw += dx * sensitivity
  m.pitch = clamp(m.pitch - dy * sensitivity, -1.23, 1.15)
}
function startPointer(e: PointerEvent) {
  const el = canvas.value
  if (!el || mission.value.receiver || paused.value || mission.value.stage === finale) return
  audio()
  if (e.pointerType === 'mouse' && el.requestPointerLock) {
    void el.requestPointerLock()?.catch(() => {})
  }
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45) {
    moving = e.pointerId
    originX = e.clientX
    originY = e.clientY
  } else {
    looking = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
  }
  el.setPointerCapture(e.pointerId)
}
function movePointer(e: PointerEvent) {
  if (paused.value || mission.value.stage === finale) return
  if (moving === e.pointerId) {
    side = clamp((e.clientX - originX) / 40, -1, 1)
    forward = clamp((originY - e.clientY) / 40, -1, 1)
  } else if (looking === e.pointerId && !document.pointerLockElement) {
    look((e.clientX - lastX) * 2, (e.clientY - lastY) * 2)
    lastX = e.clientX
    lastY = e.clientY
  }
}
function mouse(e: MouseEvent) {
  if (
    document.pointerLockElement === canvas.value &&
    !paused.value &&
    mission.value.stage !== finale
  )
    look(e.movementX, e.movementY)
}
function endPointer(e: PointerEvent) {
  if (e.pointerId === moving) {
    moving = undefined
    side = forward = 0
  }
  if (e.pointerId === looking) looking = undefined
}
function jet(e: PointerEvent) {
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.setPointerCapture(e.pointerId)
  keys.add('Space')
}
function playFrame(now: number) {
  if (!view) return
  frame = requestAnimationFrame(playFrame)
  if (paused.value || complete.value) return
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1))
  last = now
  const m = mission.value
  const old = m.stage
  const controls = {
    forward: clamp(
      forward +
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')),
      -1,
      1,
    ),
    side: clamp(side + Number(keys.has('KeyD')) - Number(keys.has('KeyA')), -1, 1),
    turn: Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
    jet: keys.has('Space'),
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  }
  const substeps = Math.ceil(dt * 60)
  for (let i = 0; i < substeps; i++) m.tick(dt / substeps, controls)
  syncDialogue(m)
  if (m.stage !== old) {
    save()
    if (m.stage < old) sound('splash')
    else tone(480 + 80 * (m.stage - flight), 0.33, 1040)
  }
  if (m.stage === finale) {
    if (m.elapsed >= 3 && m.elapsed - dt < 3) tone(88, 3.8, 31, 0.14, 'triangle')
    if (m.elapsed >= 10) {
      complete.value = true
      book.save(1, 0, m.cards, prior + m.time, true)
      stopAnnouncer()
      localStorage.removeItem('marigoldStage')
      localStorage.removeItem('marigoldCards')
      release()
    }
  } else if (waves && !m.receiver) {
    if (m.driving || (m.flying && controls.jet)) {
      engine ??= motor()
      engine?.drive(m.flying, Math.abs(m.speed), false)
    } else {
      engine?.stop()
      engine = undefined
      steps += dt * m.speed
      if (steps > 2.3 && !m.y) {
        steps = 0
        sound('step', 0.11)
      }
    }
    if (props.music && m.time > nextNote) {
      const f = melody[note % melody.length]
      tone(f, 0.92, f, 0.018, 'triangle')
      if (note % 4 === 0) tone(f / 2, 1.6, f / 2, 0.016)
      note++
      nextNote = m.time + (note % 16 === 0 ? 8 : note % 4 === 0 ? 1.4 : 0.46)
    }
  }
  triggerRef(mission)
  marker.value = view.draw(m, voiceLevel())
}
onMounted(() => {
  if (!canvas.value) return
  try {
    view = marigoldView(canvas.value)
  } catch (error) {
    console.error(error)
    failed.value = true
    return
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', pause)
  document.addEventListener('mousemove', mouse)
  frame = requestAnimationFrame(playFrame)
})
onUnmounted(() => {
  window.removeEventListener('keydown', down)
  window.removeEventListener('keyup', up)
  window.removeEventListener('blur', pause)
  document.removeEventListener('mousemove', mouse)
  cancelAnimationFrame(frame)
  stopAnnouncer()
  release()
  waves?.stop()
  view?.close()
})
</script>
<template>
  <main class="morning">
    <canvas
      ref="canvas"
      aria-label="Port Marigold"
      @pointerdown="startPointer"
      @pointermove="movePointer"
      @pointerup="endPointer"
      @lostpointercapture="endPointer"
      @pointercancel="endPointer"
    />
    <template v-if="!paused && !complete && !failed">
      <button class="pause" aria-label="Pause" @click="pause"><Pause fill="currentColor" /></button>
      <section v-if="mission.receiver" class="radio-dial" aria-label="Lighthouse radio">
        <small
          >MARIGOLD RADIO &nbsp; / &nbsp; {{ mission.receiver.index + 1 }} OF
          {{ stations.length }}</small
        >
        <strong>{{ mission.receiver.station.name }}</strong>
        <template v-if="!mission.receiver.response">
          <div class="tuner">
            <button aria-label="Previous channel" @click="tune(-1)">◀</button>
            <span>CH {{ String(mission.receiver.channel + 1).padStart(2, '0') }}</span>
            <button aria-label="Next channel" @click="tune(1)">▶</button>
          </div>
          <div
            class="ticks"
            role="meter"
            aria-label="Signal strength"
            :aria-valuenow="mission.receiver.strength"
            aria-valuemin="0"
            aria-valuemax="10"
          >
            <i v-for="i in 10" :key="i" :class="{ done: i <= mission.receiver.strength }" />
          </div>
          <div v-if="mission.receiver.strength < 10">
            {{ touch ? 'Tap' : 'Press' }} ◀ / ▶ to find the strongest signal
          </div>
          <div v-else>Signal locked</div>
        </template>
        <p v-else role="status">
          <b>{{ mission.receiver.station.speaker }}</b> {{ mission.receiver.station.line }}
        </p>
        <button
          class="receive"
          :disabled="!mission.receiver.response && mission.receiver.strength < 10"
          @click="interact"
        >
          <kbd v-if="!touch">E</kbd>{{ mission.prompt }}
        </button>
      </section>
      <template v-else-if="mission.stage < finale">
        <div class="goal" aria-label="Mission objective">
          <small><Sunrise />01 &nbsp; / &nbsp; PORT MARIGOLD</small>
          <strong>{{ mission.goal.title }}</strong>
          <div class="ticks">
            <i v-for="i in finale" :key="i" :class="{ done: i <= mission.stage }" />
          </div>
        </div>
        <span class="cards"><Mail />{{ mission.cardCount }} / 3</span>
        <span
          v-if="marker.metres > 3"
          class="marker"
          :style="{ left: marker.x + '%', top: marker.y + '%' }"
          >{{ marker.metres }} m<b>{{ marker.arrow }}</b></span
        >
        <button v-if="mission.prompt" class="prompt" @click="interact">
          <kbd v-if="!touch">E</kbd>{{ mission.prompt }}
        </button>
        <p
          v-if="mission.until > mission.time || mission.elapsed < 6 || speaking"
          class="subtitle"
          role="status"
        >
          <b>{{ mission.until > mission.time ? 'Field notes' : mission.goal.speaker }}</b>{{
            mission.until > mission.time ? mission.notice : mission.goal.line
          }}
        </p>
        <div v-if="touch" class="stick">MOVE</div>
        <button
          v-if="touch && mission.flying"
          class="jet"
          aria-label="Hold to fly"
          @pointerdown="jet"
          @lostpointercapture="keys.delete('Space')"
        >
          <Rocket />
        </button>
        <div class="controls-row">
          <span v-if="touch">Drag left to move · Right to look</span>
          <span v-else
            >{{
              mission.driving
                ? 'W S  Drive   ·   A D  Steer'
                : mission.flying
                  ? 'Space  Jetpack   ·   W A S D  Move'
                  : 'W A S D  Move   ·   Shift  Run'
            }}
            &nbsp; · &nbsp; Mouse / ← → Look</span
          >
          <button @click="mission.faceGoal()">
            <Navigation />{{ touch ? 'Face goal' : 'F  Face goal' }}
          </button>
        </div>
      </template>
      <template v-else>
        <div class="cinema"></div>
        <p class="subtitle" v-if="mission.dialogue">
          <b>{{ mission.dialogue.speaker }}</b>{{ mission.dialogue.line }}
        </p>
        <p class="subtitle" v-else><b>Radio</b>[Signal lost]</p>
      </template>
    </template>
    <div v-else class="veil">
      <section role="dialog" :aria-label="complete ? 'Mission complete' : 'Port Marigold'">
        <small><Sunrise /> STARFALL &nbsp; / &nbsp; 01</small>
        <h2>
          {{
            failed
              ? 'Harbour unavailable'
              : complete
                ? 'Another Beautiful Morning'
                : 'Port Marigold'
          }}
        </h2>
        <p v-if="failed">The 3D scene could not load. Check WebGL support.</p>
        <p v-else-if="complete">Mission complete · {{ mission.cardCount }} of 3 postcards found</p>
        <p v-else>{{ mission.goal.title }}</p>
        <button v-if="paused && !failed" @click="resume"><Play />Resume</button>
        <button v-if="complete" @click="emit('select', 2)">
          <Play />Next · Emerald Archipelago
        </button>
        <button @click="emit('select', 0)">All missions</button>
        <button v-if="!failed" @click="restart">
          <RotateCcw />{{ complete ? 'Replay' : 'Restart' }} mission
        </button>
        <button @click="emit('exit')">
          {{ complete || failed ? 'Back to lobby' : 'Save and leave' }}
        </button>
      </section>
    </div>
  </main>
</template>
<style scoped>
.morning {
  position: fixed;
  inset: 0;
  isolation: isolate;
  overflow: hidden;
  font-size: clamp(14px, 1.65vw, 20px);
  background: #193458;
  user-select: none;
  touch-action: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.morning button {
  touch-action: none;
}
.goal,
.pause,
.cards,
.prompt,
.controls-row,
.subtitle,
.stick,
.jet,
.marker {
  position: absolute;
}
.goal,
.cards,
.subtitle,
.controls-row span,
.marker {
  pointer-events: none;
}
.goal {
  top: 4%;
  left: 3%;
  padding: 0.69em 2em 0.75em 0.93em;
  background: linear-gradient(100deg, #0b2137f7 65%, #102d44ad);
  clip-path: polygon(0 0, 100% 0, calc(100% - 1em) 100%, 0 100%);
  border-left: 0.24em solid #ffc444;
}
small,
.cards,
.subtitle b,
.controls-row,
.stick {
  font: 800 0.85em var(--bold);
  letter-spacing: 0.08em;
}
small,
.cards,
.controls-row,
.controls-row button {
  display: flex;
  align-items: center;
  gap: 0.56em;
}
small,
.subtitle b {
  color: #ffcf56;
}
.goal strong {
  display: block;
  font: 800 1.4em var(--bold);
  margin: 0.1em 0 0.28em;
}
.ticks {
  display: flex;
  gap: 0.16em;
}
.ticks i {
  height: 3px;
  flex: 1;
  background: #ffffff42;
}
.ticks .done {
  background: #ffcf56;
}
.pause,
.cards,
.controls-row button,
.subtitle,
.prompt,
.jet {
  border-radius: 0.5em;
  background: #0a1c30e8;
  box-shadow: 0 2px 6px #04142838;
}
.pause,
.cards {
  top: 4%;
  height: 2.5em;
}
.pause {
  right: 3%;
  width: 2.5em;
}
.cards {
  right: calc(3% + 3.6em);
  padding: 0 1em;
  font-size: 1em;
  color: #ffdd79;
}
.prompt,
.subtitle,
.marker {
  left: 50%;
  translate: -50% -50%;
  white-space: nowrap;
}
.prompt {
  top: 62%;
  padding: 0.5em 0.9em;
  background: #ffcf56;
  color: #10273d;
  font: 800 1.25em var(--bold);
}
kbd {
  font: inherit;
  background: #10273d;
  color: white;
  padding: 0.05em 0.37em;
  border-radius: 0.2em;
}
.marker {
  display: grid;
  justify-items: center;
  gap: 0.1em;
  color: white;
  text-shadow:
    0 1px 3px #000,
    0 0 5px #000;
  font: 800 1.05em var(--bold);
}
.marker b {
  color: #ffdc60;
  font-size: 1.55em;
  -webkit-text-stroke: 1px #684011;
}
.subtitle {
  margin: 0;
  top: 82%;
  max-width: 76%;
  white-space: normal;
  text-align: center;
  padding: 0.5em 1em;
  font-size: 0.95em;
}
.subtitle b {
  display: block;
  text-transform: uppercase;
  font-size: 1.03em;
}
.controls-row {
  bottom: 3%;
  left: 3%;
  right: 3%;
  justify-content: space-between;
  pointer-events: none;
}
.controls-row span {
  text-shadow:
    0 1px 3px #000,
    0 0 6px #000;
}
.controls-row button {
  pointer-events: auto;
  font: inherit;
  padding: 0.45em 0.83em;
}
.cinema {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-block: 8vh solid #06111f;
}
.veil {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: #03152888;
  backdrop-filter: blur(5px);
}
.veil section {
  display: grid;
  gap: 0.55em;
  background: #0d2439;
  padding: 1.6em;
  border-top: 4px solid #ffc444;
  border-radius: 0.65em;
  max-height: 96%;
  overflow: auto;
}
.veil h2 {
  margin: 0;
  font: 800 2em var(--bold);
}
.veil p {
  margin: 0 0 0.7em;
  font-size: 1em;
}
.veil button {
  background: #203e58;
  border-radius: 0.4em;
  padding: 0.6em 1em;
}
.veil button:first-of-type {
  background: #ffca45;
  color: #0b1c34;
}
.stick,
.jet {
  bottom: 18%;
  width: 4.7em;
  height: 4.7em;
  border: 2px solid #fff9;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.stick {
  pointer-events: none;
  left: 4%;
  background: #10273d88;
}
.jet {
  right: 4%;
}
@media (max-width: 640px), (max-height: 440px) {
  .goal {
    font-size: 0.82em;
    max-width: 64%;
  }
  .cards,
  .pause {
    font-size: 0.85em;
  }
  .subtitle {
    max-width: 65%;
    top: 78%;
    font-size: 0.87em;
  }
  .controls-row {
    letter-spacing: 0;
  }
  .prompt {
    top: 56%;
  }
}

.radio-dial {
  position: absolute;
  bottom: 5%;
  left: 50%;
  translate: -50% 0;
  max-width: 90%;
  width: 26em;
  padding: 1em 1.4em;
  background: #071e32ed;
  border-top: 3px solid #ffc444;
  border-radius: 0.65em;
  text-align: center;
  display: grid;
  gap: 0.45em;
  font-size: 0.94em;
}
.radio-dial small,
.tuner {
  justify-content: center;
}
.radio-dial strong,
.tuner,
.receive {
  font: 800 1.42em var(--bold);
}
.tuner {
  display: flex;
  align-items: center;
  gap: 1em;
}
.tuner button,
.receive {
  padding: 0.25em 0.75em;
  background: #ffca45;
  color: #0b1c34;
  border-radius: 0.3em;
}
.radio-dial .ticks i {
  height: 0.6em;
}
.radio-dial p {
  margin: 0.5em 0;
  line-height: 1.55;
}
.radio-dial b {
  color: #65eedf;
  display: block;
}
.receive:disabled {
  opacity: 0.5;
  cursor: default;
}
@media (max-height: 460px) {
  .radio-dial {
    font-size: 12px;
    bottom: 2%;
  }
}
</style>
