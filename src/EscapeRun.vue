<script setup lang="ts">
import { ref, shallowRef, onMounted, onUnmounted } from 'vue'
import { Pause, Play, RotateCcw, Orbit } from '@lucide/vue'
import { Escape, sectorLength, sectors, hull, carrierHP, type XY } from './escape'
import { useFrameMeter } from './useFrameMeter'
import { escapeView } from './escapeView'
import { starfallMusic, motor, tone } from './audio'

const props = defineProps<{ sector: number; campaign: boolean; rings: number; kills: number }>()
const emit = defineEmits<{
  exit: [error?: string]
  restart: []
  checkpoint: [sector: number, rings: number, kills: number]
  complete: []
}>()
const canvas = ref<HTMLCanvasElement>()
const { enabled: showFps, reading, reset, toggle, record } = useFrameMeter()
const touch = matchMedia('(pointer:coarse)').matches
const status = ref<'ready' | 'flying' | 'paused' | 'down' | 'home'>('ready')
const flight = new Escape(props.sector, props.rings, props.kills)
const hud = ref({
  stage: flight.sector,
  shield: flight.shield,
  rings: 0,
  kills: 0,
  roll: 0,
  boost: false,
  flash: 0,
  lock: false,
  boss: 0,
  drones: 0,
  progress: 0,
})
let view: ReturnType<typeof escapeView> | undefined
const markers = shallowRef<ReturnType<ReturnType<typeof escapeView>['draw']>>()
let last = 0,
  id = 0,
  engine: ReturnType<typeof motor>,
  music: ReturnType<typeof starfallMusic>
const keys = new Set<string>()
let roll = false,
  lastTap = -Infinity
let pointer: XY | undefined,
  fire = false
function pause(next: typeof status.value) {
  keys.clear()
  pointer = undefined
  fire = roll = false
  status.value = next
  engine?.stop()
  engine = undefined
  music?.quiet()
}
function fly() {
  if (status.value === 'home') {
    emit('exit')
    return
  }
  if (status.value === 'down') flight.retry()
  if (status.value === 'flying') return
  reset()
  status.value = 'flying'
  engine = motor()
  music ??= starfallMusic()
  tone(245, 0.44, 784, 0.052)
  last = performance.now()
}
function target(e: PointerEvent) {
  if (status.value !== 'flying') return
  if (e.type === 'pointerdown') {
    canvas.value?.setPointerCapture(e.pointerId)
    fire = true
    if (e.pointerType === 'touch') {
      if (e.timeStamp - lastTap < 310) roll = true
      lastTap = e.timeStamp
    }
  }
  if (e.pointerType !== 'mouse' && !fire) return
  if (
    e.pointerType === 'mouse' &&
    (e.type === 'pointerdown' ||
      [...keys].some((k) => k.startsWith('Arrow') || ['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(k)))
  )
    return
  pointer = { x: 22 * (e.clientX / innerWidth - 0.5), y: 12 * (0.5 - e.clientY / innerHeight) }
}
function up(e: PointerEvent) {
  fire = false
  if (e.pointerType !== 'mouse') pointer = undefined
}
function key(e: KeyboardEvent) {
  if (e.repeat) return
  if (e.code === 'F3') {
    e.preventDefault()
    toggle()
    return
  }
  if (e.code === 'Escape') {
    if (status.value === 'flying') pause('paused')
    else if (status.value === 'paused') fly()
    else if (status.value === 'ready') emit('exit')
    return
  }
  if (status.value !== 'flying') {
    if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) fly()
    return
  }
  if (e.code === 'Space') e.preventDefault()
  if (e.code.startsWith('Shift')) roll = true
  else if (!['Space', 'KeyF'].includes(e.code)) pointer = undefined
  keys.add(e.code)
}
function release(e: KeyboardEvent) {
  keys.delete(e.code)
}
function blur() {
  if (status.value === 'flying') pause('paused')
}
function draw(now: number) {
  if (!view) return
  const playing = status.value === 'flying'
  if (playing || !markers.value) {
    if (playing) {
      const was = flight.sector
      const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      const input = {
        x: axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
        y: axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown'),
        fire: fire || keys.has('Space') || keys.has('KeyF') || touch,
        ...(pointer && { target: pointer }),
        roll,
      }
      let dt = Math.min(0.1, (now - last) / 1000)
      while (dt > 0) {
        flight.step(input, Math.min(dt, 1 / 60))
        dt -= 1 / 60
      }
      roll = false
      if (was !== flight.sector) {
        emit('checkpoint', flight.sector, flight.rings, flight.kills)
        tone(410, 0.67, 1290, 0.084)
      }
      engine?.drive(true, flight.speed * 0.4, !!flight.boost)
      music?.mix(4, true, false)
      if (!flight.shield) pause('down')
      else if (flight.cleared >= 1.55) {
        pause('home')
        emit('complete')
        tone(360, 1.3, 1240, 0.1)
      }
    }
    const f = flight
    markers.value = view.draw(f, playing ? (now - last) / 1000 : 0)
    if (playing) record(now)
    hud.value = {
      stage: f.sector,
      shield: f.shield,
      kills: f.kills,
      rings: f.rings,
      roll: f.cooldownRoll,
      boost: f.boost > 0,
      flash: f.flash,
      lock: !!f.lock,
      drones: f.drones,
      boss: f.sector === 2 ? f.targets[0].hp : 0,
      progress:
        (f.sector === 2 ? 2 + 1 - f.targets[0].hp / carrierHP : f.distance / sectorLength) / 3,
    }
  }
  last = now
  id = requestAnimationFrame(draw)
}
function resize() {
  markers.value = undefined
}
onMounted(() => {
  try {
    view = escapeView(canvas.value!, resize)
  } catch (error) {
    console.error(error)
    emit('exit', 'Could not start the shuttle. Check that WebGL 2 is enabled.')
    return
  }
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', release)
  window.addEventListener('blur', blur)
  window.addEventListener('resize', resize)
  draw(performance.now())
})
onUnmounted(() => {
  cancelAnimationFrame(id)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', release)
  window.removeEventListener('blur', blur)
  window.removeEventListener('resize', resize)
  engine?.stop()
  music?.stop()
  view?.destroy()
})
</script>
<template>
  <main class="flight">
    <canvas
      ref="canvas"
      aria-label="Shuttle flight"
      @pointerdown="target"
      @pointermove="target"
      @lostpointercapture="up"
      @contextmenu.prevent
    ></canvas>
    <div v-if="showFps && status === 'flying'" class="frame-meter">{{ reading }}</div>
    <div class="edges" :class="{ boost: hud.boost }"></div>
    <div v-if="hud.flash" class="impact" :style="{ opacity: hud.flash }"></div>
    <template v-if="status === 'flying'">
      <button class="pause-flight" aria-label="Pause" @click="pause('paused')">
        <Pause fill="currentColor" />
      </button>
      <div class="sector">
        <small>Escape · 0{{ hud.stage + 1 }} / 03</small><strong>{{ sectors[hud.stage] }}</strong>
        <span>{{
          [
            'Fly through the gates',
            'Line up and fire',
            hud.drones ? 'Destroy shield drones' : 'Break the carrier core',
          ][hud.stage]
        }}</span>
      </div>
      <div class="progress"><i :style="{ width: 100 * hud.progress + '%' }"></i></div>
      <div class="rings"><Orbit /> {{ hud.rings }} / 16</div>
      <template v-if="markers">
        <div
          v-for="t in markers.targets"
          :key="t.slot"
          class="target"
          :class="{ aim: t.aim }"
          :style="t.position"
        >
          <b :style="{ width: (100 * t.hp) / (t.slot ? 4 : carrierHP) + '%' }"></b>
        </div>
        <div
          v-if="markers.targets.length"
          class="cross"
          :class="{ locked: hud.lock }"
          :style="markers.cross"
        >
          +
        </div>
      </template>
      <div v-if="hud.boss" class="boss">
        {{
          hud.drones
            ? 'Shield drones · ' + hud.drones + ' / 2'
            : 'Carrier core · ' + Math.ceil((100 * hud.boss) / carrierHP) + '%'
        }}
      </div>
      <div class="shield" :class="{ low: hud.shield < 50 }">
        <small
          >{{ hud.boost ? 'Boost' : 'Shuttle shield' }} ·
          {{ Math.ceil((100 * hud.shield) / hull) }}%</small
        >
        <div><i :style="{ width: (100 * hud.shield) / hull + '%' }"></i></div>
      </div>
      <div class="dodge" v-if="hud.stage">
        {{ touch ? 'Double tap' : 'Shift' }} · {{ hud.roll ? hud.roll.toFixed(1) + 's' : 'Roll' }}
      </div>
      <div class="help">
        {{ touch ? 'Drag to fly · Auto fire' : 'WASD or mouse · Hold Space or click to fire' }}
      </div>
    </template>
    <section v-else>
      <small
        >Starfall Rescue &nbsp; / &nbsp;
        {{ status === 'home' ? 'Mission complete' : 'Orbital escape' }}</small
      >
      <h1>
        {{
          status === 'home'
            ? 'Home free'
            : status === 'paused'
              ? 'Flight paused'
              : status === 'down'
                ? 'Shuttle lost'
                : sectors[hud.stage]
        }}
      </h1>
      <p v-if="status === 'home'">
        Nova is safe. You collected {{ hud.rings }} rings and destroyed {{ hud.kills }} ships.
      </p>
      <template v-else>
        <p>
          {{
            status === 'down'
              ? 'Try again from ' + sectors[hud.stage] + '.'
              : hud.stage === 2
                ? hud.drones
                  ? 'Destroy both violet shield links, then break the carrier core.'
                  : 'Track the bright core. Dodge the pink volleys.'
                : 'Get Nova home. Blue rings boost your shields. Pass through the openings in the red fields.'
          }}
        </p>
        <p>
          {{
            touch
              ? 'Drag to steer and double tap to roll through plasma. Auto fire is on.'
              : 'Steer with WASD or the mouse. Hold Space or click to fire. Press Shift to roll through plasma.'
          }}
        </p>
      </template>
      <button class="launch" @click="fly">
        <RotateCcw v-if="status === 'down'" /><Play v-else fill="currentColor" />{{
          status === 'home'
            ? 'Back to lobby'
            : status === 'down'
              ? 'Retry sector'
              : status === 'paused'
                ? 'Resume'
                : 'Launch shuttle'
        }}
      </button>
      <button v-if="status !== 'home'" class="leave" @click="emit('exit')">
        {{ props.campaign ? 'Save and leave' : 'Back to lobby' }}
      </button>
      <button v-if="props.campaign && status === 'paused'" class="leave" @click="emit('restart')">
        Restart campaign
      </button>
    </section>
  </main>
</template>
<style scoped>
.flight {
  position: fixed;
  inset: 0;
  isolation: isolate;
  background: #060b21;
  display: flex;
  align-items: center;
  color: #fff;
  text-shadow: 0 2px 6px #030510;
  user-select: none;
  font: 700 clamp(14px, 1.45vw, 22px)/1.12 var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.065em;
}
canvas,
.edges,
.impact {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  z-index: -1;
}
.edges,
.impact,
.flight > div {
  pointer-events: none;
}
.edges {
  background: radial-gradient(ellipse at center, transparent 55%, #040c26ad);
}
.boost {
  box-shadow: inset 0 0 8vw #59ffff83;
}
.impact {
  box-shadow: inset 0 0 10vw 5vw #ff331b;
}
section {
  padding: 9vh 6vw;
  width: 100%;
  max-height: 100%;
  overflow: auto;
}
section::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #020b20ed, #030b1cb8 31%, transparent 74%);
  z-index: -1;
}
small,
.rings {
  color: #90faff;
  letter-spacing: 0.14em;
}
h1,
.sector strong {
  font: italic 900 clamp(43px, 6.1vw, 104px)/0.98 var(--bold);
  letter-spacing: -0.02em;
  margin: 0.1em 0 0.24em;
}
p {
  font: 700 clamp(16px, 1.55vw, 24px)/1.32 var(--bold);
  letter-spacing: 0.015em;
  text-transform: none;
  color: #deecff;
  max-width: 22em;
  margin: 0.45em 0;
}
.launch,
.leave {
  padding: 0.75em 1.3em;
  margin: 1.15em 0.9em 0 0;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.launch {
  background: #80faff;
  color: #03152d;
  clip-path: polygon(0 0, 100% 0, 100% 78%, 94% 100%, 0 100%);
}
.leave,
.pause-flight {
  background: #0b1c39b0;
  border: 1px solid #91e8ff80;
}
.flight > div,
.pause-flight {
  position: absolute;
}
.pause-flight {
  top: 4%;
  left: 2%;
  padding: 0.45em;
}
.sector {
  left: calc(3% + 45px);
  top: 4%;
}
.sector strong {
  display: block;
  font-size: 1.85em;
}
.sector span,
.boss {
  color: #ffcb78;
  font-size: 0.86em;
}
.dodge {
  right: 4%;
  bottom: 9%;
  font-size: 0.8em;
  color: #9cfbff;
}
.progress,
.shield,
.boss,
.help {
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
}
.progress {
  top: 5%;
  width: 30%;
  height: 5px;
}
.progress,
.shield div,
.target b {
  background: #112747;
}
i,
b {
  display: block;
  height: 100%;
  background: #82ffff;
  box-shadow: 0 0 9px #31e3ff;
}
.rings {
  top: 4%;
  right: 3%;
  display: flex;
  align-items: center;
  gap: 0.45em;
}
.shield {
  bottom: 8%;
  width: 24%;
  min-width: 175px;
}
.shield div {
  height: 8px;
  margin-top: 6px;
  transform: skewX(-25deg);
}
.low i,
.target b {
  background: #ff725a;
}
.help {
  bottom: 2.7%;
  font-size: 0.77em;
  color: #e3efff;
  width: 94%;
}
.boss {
  top: 8%;
  font-size: 1em;
}
.target,
.cross {
  transform: translate(-50%, -50%);
  width: 9vh;
  height: 9vh;
  border: 2px solid #ffbd80;
  border-radius: 20%;
  box-shadow: 0 0 6px #2816276b;
  display: grid;
  place-items: center;
}
.target.aim {
  border-color: #ff435d;
}
.target b {
  position: absolute;
  bottom: -9px;
  height: 4px;
  left: 0;
  box-shadow: none;
}
.cross {
  width: 3.5vh;
  height: 3.5vh;
  border-color: #fff;
  border-radius: 50%;
  font-size: 2.6vh;
}
.locked {
  color: #7bfff3;
  border-color: currentColor;
  box-shadow: 0 0 12px currentColor;
}
@media (max-width: 700px) {
  .progress {
    top: 1%;
    width: 76%;
  }
  .boss {
    top: 19%;
  }
  .sector strong {
    font-size: 1.36em;
  }
  .launch,
  .leave {
    padding: 0.75em;
  }
  .rings {
    font-size: 0.9em;
  }
  .dodge {
    bottom: 15%;
  }
  .flight section {
    background: #03102b9c;
  }
}
</style>
