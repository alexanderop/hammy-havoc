<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { tracks, course, knownTrack } from './tracks/registry'
import { createView } from './view'
import { race, step, tick } from './simulation'

const params = new URLSearchParams(location.search)
const initial = params.get('track') ?? ''
const id = ref(knownTrack(initial) ? initial : tracks[0].id)
const track = computed(() => course(id.value))
const canvas = ref<HTMLCanvasElement>()
const d = ref(0),
  running = ref(false),
  free = ref(false),
  debug = ref(false)
const light = ref(2.15),
  azimuth = ref(-1),
  fog = ref(780)
const stats = ref(''),
  hidden = ref(false)
let view: ReturnType<typeof createView> | undefined
let controls: OrbitControls | undefined
let markers: T.Group | undefined
let state = race(1, 0, track.value)
let frame = 0,
  last = 0,
  acc = 0,
  frames = 0,
  measured = 0
let focus = -1
// A separate camera preserves the free orbit while the ordinary chase camera updates.
const camera = new T.PerspectiveCamera(54, 1, 0.15, 3700)
function load() {
  if (!canvas.value) return
  const renderer = view?.renderer
  view?.destroy(true)
  view = createView(canvas.value, track.value, renderer)
  controls?.dispose()
  controls = new OrbitControls(camera, canvas.value)
  controls.enabled = free.value
  markers = new T.Group()
  view.scene.add(markers)
  const dot = new T.SphereGeometry(0.55, 5, 4)
  for (const x of [-1, 0, 1]) {
    const mat = new T.MeshBasicMaterial({ color: x ? '#ff3862' : '#80ff46', depthTest: false })
    const mesh = new T.InstancedMesh(dot, mat, Math.ceil(track.value.length / 5))
    for (let i = 0; i < mesh.count; i++) {
      const distance = i * 5
      const gap = track.value.dividerAt(distance)
      const lateral = x
        ? x * track.value.widthAt(distance)
        : gap
          ? -gap - 5.8
          : Math.tanh(track.value.bendAt(distance + 15) * 65) * 5
      mesh.setMatrixAt(
        i,
        new T.Matrix4().setPosition(track.value.pose(distance, lateral, 0.45).position),
      )
    }
    mesh.renderOrder = 10
    markers.add(mesh)
  }
  seek(0)
}
function seek(distance: number) {
  running.value = false
  focus = -1
  state = race(1, 0, track.value)
  state.time = 2
  d.value = distance
  state.drivers[0].d = distance
  const gap = track.value.dividerAt(distance)
  state.drivers[0].x = gap ? -gap - 5.8 : 0
  for (const p of state.drivers.slice(1)) p.finish = { by: 'bot', time: 1 }
}
function drive() {
  if (!running.value && state.drivers[1].finish) {
    state = race(1, 0, track.value)
    if (d.value > 0) {
      state.time = 1
      for (const p of state.drivers) p.d += d.value
    }
  }
  running.value = !running.value
}
function inspect() {
  if (!view || !controls || !markers) return
  const t = track.value
  view.key.intensity = light.value
  view.key.position.set(6 * Math.sin(azimuth.value), 9, 6 * Math.cos(azimuth.value))
  if (view.scene.fog instanceof T.Fog) view.scene.fog.far = fog.value
  controls.enabled = free.value
  markers.visible = debug.value
  if (!free.value) {
    focus = -1
    return
  }
  if (focus < 0 || (!running.value && focus !== d.value)) {
    focus = d.value
    const target = t.pose(d.value).position
    controls.target.copy(target)
    camera.position.copy(t.pose(d.value, 36, 32).position)
  }
  camera.aspect = view.camera.aspect
  controls.update()
  view.camera.position.copy(camera.position)
  view.camera.quaternion.copy(camera.quaternion)
  view.camera.fov = camera.fov
}
function draw(now: number) {
  if (!view) return
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (running.value) {
    acc += dt
    while (acc >= tick) {
      step(state, [])
      acc -= tick
    }
    if (state.drivers[0].finish) state = race(1, 0, track.value)
    d.value = track.value.wrap(state.drivers[0].d)
  }
  view.draw(state, 0, dt, false, false, 0, 0, inspect)
  frames++
  if (now - measured >= 500) {
    const info = view.renderer.info.render
    stats.value =
      Math.round((frames * 1000) / (now - measured)) +
      ' fps · ' +
      info.calls +
      ' draws · ' +
      info.triangles.toLocaleString() +
      ' triangles'
    frames = 0
    measured = now
  }
  frame = requestAnimationFrame(draw)
}
function capture() {
  if (!view) return
  view.renderer.render(view.scene, view.camera)
  const link = document.createElement('a')
  link.href = view.renderer.domElement.toDataURL()
  link.download = id.value + '-' + Math.round(d.value) + '.png'
  link.click()
}
function key(event: KeyboardEvent) {
  if (event.code === 'KeyH') hidden.value = !hidden.value
  if (event.key === 'Escape') hidden.value = false
}
onMounted(() => {
  load()
  window.addEventListener('keydown', key)
  frame = requestAnimationFrame(draw)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  controls?.dispose()
  view?.destroy()
})
</script>
<template>
  <main class="studio">
    <canvas ref="canvas" aria-label="Circuit preview"></canvas>
    <aside v-show="!hidden">
      <h1>Track Studio</h1>
      <select v-model="id" aria-label="Circuit" @change="load">
        <option v-for="t in tracks" :key="t.id" :value="t.id">{{ t.name }}</option>
      </select>
      <p>{{ Math.round(d) }} m / {{ Math.round(track.length) }} m</p>
      <input
        v-model.number="d"
        aria-label="Distance"
        type="range"
        min="0"
        :max="track.length"
        @input="seek(d)"
      />
      <div>
        <button v-for="s in track.sections" :key="s.name" @click="seek(s.d)">{{ s.name }}</button>
      </div>
      <div>
        <button @click="drive">{{ running ? 'Pause bots' : 'Drive with bots' }}</button>
        <button @click="free = !free">{{ free ? 'Driver camera' : 'Free camera' }}</button>
      </div>
      <label><input v-model="debug" type="checkbox" /> Road limits and apex guide</label>
      <p>
        Width {{ (track.widthAt(d) * 2).toFixed(1) }} m · Bank
        {{ ((track.bankAt(d) * 180) / Math.PI).toFixed(1) }}° · Bend
        {{ track.bendAt(d).toFixed(4) }} / m
      </p>
      <label
        >Sun angle<input v-model.number="azimuth" type="range" min="-3.14" max="3.14" step=".01"
      /></label>
      <label
        >Intensity<input v-model.number="light" type="range" min="0" max="6" step=".05"
      /></label>
      <label v-if="track.theme !== 'orbit'"
        >Fog range<input v-model.number="fog" type="range" min="120" max="1400"
      /></label>
      <p>{{ stats }}</p>
      <div>
        <button @click="capture">Save PNG</button><button @click="hidden = true">Hide · H</button
        ><a :href="'?mode=race&track=' + id">Race</a>
      </div>
    </aside>
  </main>
</template>
<style scoped>
.studio canvas {
  width: 100vw;
  height: 100dvh;
  display: block;
}
aside {
  position: absolute;
  inset: 14px auto auto 14px;
  padding: 18px;
  border-radius: 16px;
  background: #090e27ed;
  width: min(326px, 95vw);
  max-height: 92dvh;
  overflow: auto;
  font: 700 14px 'Nunito Sans';
}
h1 {
  font: italic 900 29px var(--bold);
  text-transform: uppercase;
  margin: 0 0 12px;
  color: #ffe261;
}
div,
label {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 11px 0;
}
input[type='range'] {
  accent-color: #5ceae6;
  flex: 1;
  width: 100%;
}
button,
select,
a {
  font: inherit;
  padding: 7px;
  background: #253258;
  color: #b1fffe;
  border-radius: 6px;
  border: none;
}
select {
  width: 100%;
}
</style>
