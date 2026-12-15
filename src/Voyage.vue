<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, triggerRef } from 'vue'
import { Pause, Navigation, Rocket, Mail, Play, Orbit, RotateCcw } from '@lucide/vue'
import { clamp } from './arena'
import { unlockAudio, voiceLevel } from './audio'
import { Journey } from './voyage/journey'
import { dialogue } from './voyage/dialogue'
import { chapters, story } from './voyage/chapters'
import { glyphs } from './voyage/panel'
import { logbook, trimColors, total } from './voyage/save'
import { Radio } from './voyage/sound'
import { voyageView } from './voyage/view'

const props = defineProps<{ id: number; sensitivity: number }>()
const emit = defineEmits<{ exit: []; select: [id: number]; restart: [] }>()
const book = logbook()
const chapter = chapters[props.id - 2]
const saved = book.entry(props.id)
const run = shallowRef(
  new Journey(
    chapter,
    saved.stage,
    saved.cards,
    saved.complete && !saved.stage ? 0 : saved.seconds,
  ),
)
const m = run.value
const canvas = ref<HTMLCanvasElement>()
const touch = matchMedia('(pointer:coarse)').matches
const marker = shallowRef({ x: 50, y: 45, metres: 0, arrow: '◆' })
const paused = ref(false)
const failed = ref(false)
const radio = new Radio()
const trim = trimColors[book.paint()]
const held = new Set<string>()
let view: ReturnType<typeof voyageView> | undefined
let last = 0,
  frame = 0,
  lastSave = 0
let moving: number | undefined, looking: number | undefined
let x = 0,
  y = 0,
  lx = 0,
  ly = 0,
  side = 0,
  forward = 0
function commit() {
  book.save(props.id, m.stage, m.bits, m.seconds, m.finished)
  lastSave = m.saves
}
function release() {
  held.clear()
  side = forward = 0
  moving = looking = undefined
  if (document.pointerLockElement === canvas.value) document.exitPointerLock()
}
function pause() {
  if (m.finished || failed.value || paused.value) return
  release()
  radio.pause()
  commit()
  paused.value = true
}
function resume() {
  paused.value = false
  last = performance.now()
  radio.resume()
}
function retry() {
  m.restartLeg()
  resume()
}
function refresh() {
  if (m.saves !== lastSave) commit()
  if (m.finished) {
    radio.pause()
    release()
  } else radio.sync(m)
  triggerRef(run)
}
function use() {
  if (paused.value || failed.value || m.finished) return
  m.interact()
  if (m.panel || m.sequence || (m.goal.fork && !m.forked)) release()
  refresh()
}
function press(i: number) {
  m.press(i)
  refresh()
}
function choose(k: number) {
  m.choose(k)
  refresh()
}
function face() {
  m.face()
}
function down(e: KeyboardEvent) {
  if (e.code === 'Escape') {
    if (!e.repeat) {
      if (paused.value) resume()
      else if (m.panel) {
        m.panel = undefined
        triggerRef(run)
      } else pause()
    }
    return
  }
  if (paused.value || m.finished || failed.value) return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  unlockAudio()
  if (m.goal.fork && !m.forked) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') choose(0)
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') choose(-1)
    if (e.code === 'KeyD' || e.code === 'ArrowRight') choose(1)
    return
  }
  if (m.panel) {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') m.panel.turn(-1)
    if (e.code === 'KeyD' || e.code === 'ArrowRight') m.panel.turn(1)
    if (e.code === 'KeyR') m.panel.replay()
    if (e.code === 'KeyE' || e.code === 'Space') use()
    if (/^Digit[1-4]$/.test(e.code)) press(Number(e.code.slice(-1)) - 1)
    return
  }
  if (e.code === 'KeyE') use()
  if (e.code === 'KeyF') face()
  if (e.code === 'KeyR') m.restartLeg()
  held.add(e.code)
}
function up(e: KeyboardEvent) {
  held.delete(e.code)
}
function look(dx: number, dy: number) {
  if (paused.value || m.sequence || m.panel || (m.goal.fork && !m.forked)) return
  const factor = props.sensitivity * 0.000032
  m.yaw += dx * factor
  m.pitch = clamp(m.pitch - dy * factor, -1.23, 1.15)
}
function mouse(e: MouseEvent) {
  if (document.pointerLockElement === canvas.value) look(e.movementX, e.movementY)
}
function pointer(e: PointerEvent) {
  if (!canvas.value || paused.value || m.finished || m.sequence || m.panel) return
  unlockAudio()
  if (e.pointerType === 'mouse') {
    held.add('Mouse')
    void canvas.value.requestPointerLock?.()?.catch(() => {})
  }
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.46) {
    moving = e.pointerId
    x = e.clientX
    y = e.clientY
  } else {
    looking = e.pointerId
    lx = e.clientX
    ly = e.clientY
  }
  canvas.value.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (e.pointerId === moving) {
    side = clamp((e.clientX - x) / 42, -1, 1)
    forward = clamp((y - e.clientY) / 42, -1, 1)
  }
  if (e.pointerId === looking && !document.pointerLockElement) {
    look((e.clientX - lx) * 2, (e.clientY - ly) * 2)
    lx = e.clientX
    ly = e.clientY
  }
}
function end(e: PointerEvent) {
  if (e.pointerType === 'mouse') held.delete('Mouse')
  if (e.pointerId === moving) {
    moving = undefined
    side = forward = 0
  }
  if (e.pointerId === looking) looking = undefined
}
function hold(e: PointerEvent, key: string) {
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.setPointerCapture(e.pointerId)
  held.add(key)
}
function step(time: number) {
  frame = requestAnimationFrame(step)
  if (!view || paused.value || m.finished) return
  const dt = clamp((time - last) / 1000, 0, 0.12)
  last = time
  const input = {
    forward: clamp(
      forward +
        Number(held.has('KeyW') || held.has('ArrowUp')) -
        Number(held.has('KeyS') || held.has('ArrowDown')),
      -1,
      1,
    ),
    side: clamp(side + Number(held.has('KeyD')) - Number(held.has('KeyA')), -1, 1),
    turn: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')),
    boost:
      held.has('ShiftLeft') || held.has('ShiftRight') || (m.mode === 'buggy' && held.has('Space')),
    guide: held.has('KeyF'),
    rise: held.has('Space'),
    fire: held.has('Mouse') || held.has('KeyQ'),
  }
  const steps = Math.ceil(dt * 60)
  for (let i = 0; i < steps; i++) m.tick(dt / steps, input)
  refresh()
  marker.value = view.draw(voiceLevel())
}
function unload() {
  if (!m.finished && !failed.value) commit()
}
onMounted(() => {
  if (!canvas.value) return
  try {
    view = voyageView(canvas.value, m, trim)
    marker.value = view.draw(0)
  } catch (error) {
    console.error(error)
    failed.value = true
    return
  }
  radio.start(props.id)
  commit()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('mouseup', mouseUp)
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', unload)
  document.addEventListener('mousemove', mouse)
  last = performance.now()
  frame = requestAnimationFrame(step)
})
function mouseUp() {
  held.delete('Mouse')
}
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', down)
  window.removeEventListener('keyup', up)
  window.removeEventListener('mouseup', mouseUp)
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', unload)
  document.removeEventListener('mousemove', mouse)
  release()
  radio.close()
  view?.close()
})
</script>
<template>
  <main class="voyage" :style="{ '--accent': trim }">
    <canvas
      ref="canvas"
      :aria-label="chapter.place"
      @pointerdown="pointer"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @lostpointercapture="end"
    />
    <template v-if="!paused && !run.finished && !failed">
      <div v-if="run.hurt > 0" class="hurt" :style="{ opacity: run.hurt }"></div>
      <button class="pause" aria-label="Pause" @click="pause"><Pause fill="currentColor" /></button>
      <section v-if="run.panel" class="station" role="dialog" :aria-label="run.goal.action">
        <small
          >{{ chapter.place }} ·
          {{
            run.panel.task === 'power'
              ? 'Circuit'
              : run.panel.task === 'align'
                ? 'Alignment'
                : 'Echo'
          }}
          {{ run.panel.task === 'power' ? '' : run.panel.round + 1 + ' / 3' }}</small
        >
        <h2>{{ run.goal.action }}</h2>
        <p>{{ run.panel.hint }}</p>
        <div v-if="run.panel.task === 'align'" class="meter">
          <i :style="{ left: 100 * (run.panel.window - 0.112) + '%' }"></i>
          <b :style="{ left: 100 * run.panel.pointer + '%' }"></b>
        </div>
        <div v-else class="dial" :class="{ error: run.panel.error }">
          <button
            v-for="(glyph, i) in glyphs"
            :key="i"
            :aria-label="'Dial ' + (i + 1)"
            :class="{
              select: run.panel.cursor === i,
              lit:
                run.panel.task === 'echo'
                  ? run.panel.preview === i && run.panel.time % 0.74 < 0.58
                  : run.panel.values[i] === 0,
            }"
            @click="press(i)"
          >
            <span>{{
              run.panel.task === 'power' ? glyphs[run.panel.values[i]] : glyph
            }}</span><small>{{ i + 1 }}</small>
          </button>
        </div>
        <div v-if="run.panel.task === 'echo'" class="pattern">
          <i v-for="i in run.panel.count" :key="i" :class="{ lit: i <= run.panel.entered }"></i>
        </div>
        <p v-if="run.panel.error" class="error">Try again</p>
        <p v-else-if="!touch">
          {{ run.panel.task === 'align' ? 'E to lock' : '1 – 4 or ← → and E' }}
        </p>
        <button v-if="run.panel.task === 'align'" class="primary" @click="use">
          Lock alignment
        </button>
        <button v-if="run.panel.task === 'echo'" @click="run.panel.replay()">
          Replay sequence
        </button>
        <button @click="run.panel = undefined">Step away</button>
      </section>
      <section
        v-else-if="run.goal.fork && !run.forked"
        class="station"
        role="dialog"
        aria-label="Choose a route"
      >
        <small>Fork in the road</small>
        <h2>{{ run.goal.title }}</h2>
        <button class="primary" @click="choose(-1)">← {{ run.goal.fork.left }}</button>
        <button v-if="run.goal.fork.middle" class="primary" @click="choose(0)">
          ↑ {{ run.goal.fork.middle }}
        </button>
        <button class="primary" @click="choose(1)">{{ run.goal.fork.right }} →</button>
      </section>
      <template v-else-if="!run.sequence">
        <section class="mission" aria-label="Mission objective">
          <small>{{ String(id).padStart(2, '0') }} / {{ chapter.place }}</small>
          <h2>{{ run.goal.title }}</h2>
          <div class="rail">
            <span
              v-for="i in chapter.stops.length"
              :key="i"
              :class="{ done: i <= run.stage, now: i === run.stage + 1 }"
            ></span>
          </div>
          <div class="hint" v-if="run.hint">{{ run.hint }}</div>
        </section>
        <div class="vitals">
          <div class="row">
            <Mail /> {{ total(run.bits) }} / 3 <b>{{ run.mode }}</b>
          </div>
          <div class="shield"><i :style="{ width: run.shield + '%' }"></i></div>
          <div v-if="run.goal.hazard === 'frost'" class="shield heat">
            <i :style="{ width: run.warmth + '%' }"></i>
          </div>
        </div>
        <div
          v-if="marker.metres > 3 && !run.prompt"
          class="pin"
          :style="{ left: marker.x + '%', top: marker.y + '%' }"
        >
          {{ marker.metres }} m<strong>{{ marker.arrow }}</strong>
        </div>
        <div v-if="run.drones.length" class="reticle">+</div>
        <button class="prompt primary" v-if="run.prompt" @click="use">
          <kbd v-if="!touch">E</kbd>{{ run.prompt }}
        </button>
        <div class="controls">
          <span v-if="!touch"
            >WASD {{ run.mode === 'buggy' ? 'Drive' : 'Move' }} · Mouse / ← → Look · Shift Boost ·
            Space {{ run.flying ? 'Climb' : run.mode === 'buggy' ? 'Boost' : 'Jump'
            }}<template v-if="run.drones.length"> · Q Pulse</template></span
          >
          <span v-else>Left move · Right look</span>
          <button
            @pointerdown="hold($event, 'KeyF')"
            @lostpointercapture="held.delete('KeyF')"
            @click="face"
          >
            <Navigation />{{ touch ? 'Guide' : 'F Guide' }}
          </button>
        </div>
        <div class="pads" v-if="touch">
          <button
            v-if="run.drones.length"
            @pointerdown="hold($event, 'KeyQ')"
            @lostpointercapture="held.delete('KeyQ')"
          >
            Pulse
          </button>
          <button @pointerdown="hold($event, 'Space')" @lostpointercapture="held.delete('Space')">
            <Rocket />{{ run.flying ? 'Climb' : run.mode === 'buggy' ? 'Boost' : 'Jump' }}
          </button>
        </div>
      </template>
      <div v-else class="letterbox"></div>
      <p class="caption" role="status" v-if="run.sequence">
        {{
          run.goal.task === 'ending'
            ? 'Weeks later · Port Marigold'
            : run.sceneTime < 3.1
              ? '[The ship falls silent]'
              : '[A very loud crunch]'
        }}
      </p>
      <p class="caption" role="status" v-else-if="run.noticeUntil > run.clock">
        <b>Field notes</b>{{ run.notice }}
      </p>
      <p
        class="caption"
        role="status"
        v-else-if="run.voice && (run.clock - run.voiceAt < 6 || radio.active)"
      >
        <b>{{ dialogue[run.voice].speaker }}</b>{{ dialogue[run.voice].line }}
      </p>
    </template>
    <div v-else class="veil">
      <section
        class="station"
        role="dialog"
        :aria-label="run.finished ? 'Mission complete' : 'Starfall'"
      >
        <small
          >{{
            failed
              ? 'Renderer unavailable'
              : run.finished
                ? id === 12
                  ? 'Starfall · The end'
                  : 'Mission complete'
                : 'Paused'
          }}
          · {{ chapter.place }}</small
        >
        <h2>
          {{ run.finished && id === 12 ? 'Every world deserves a way home.' : chapter.title }}
        </h2>
        <p>
          {{
            failed ? 'The scene needs WebGL.' : run.finished ? chapter.aftermath : run.goal.title
          }}
        </p>
        <p v-if="!failed">
          {{ total(run.bits) }} of 3 postcards · {{ Math.floor(run.seconds / 60) }} min
        </p>
        <button class="primary" v-if="run.finished && id < 12" @click="emit('select', id + 1)">
          <Orbit />Next · {{ story[id].place }}
        </button>
        <button v-if="paused" class="primary" @click="resume"><Play />Resume</button>
        <button v-if="paused" @click="retry">Retry section</button>
        <button v-if="!failed" @click="emit('restart')">
          <RotateCcw />{{ run.finished ? 'Replay' : 'Restart' }} mission
        </button>
        <button @click="emit('select', 0)">All missions</button>
        <button @click="emit('exit')">
          {{ run.finished || failed ? 'Back to lobby' : 'Save and leave' }}
        </button>
      </section>
    </div>
  </main>
</template>
<style scoped src="./voyage/play.css"></style>
