<script setup lang="ts">
import { roomLight } from './lighting'
import { dressClass } from './maps/bloomworks/fields'
import { ref, onMounted, onUnmounted } from 'vue'
import * as T from 'three'
import { pilot, type Pilot } from './arena'
import { hamster } from './hamster'
import { animate, Motion } from './motion'
import { outfit } from './wardrobe'
import { dispose } from './sculpt'
import RangerBadge from './RangerBadge.vue'

const props = defineProps<{ winners: Pilot[]; selection?: boolean }>()
const canvas = ref<HTMLCanvasElement>()
const fallback = ref(false)
const scene = new T.Scene()
let probe: ReturnType<typeof roomLight>
let renderer: T.WebGLRenderer | undefined,
  frame = 0
onMounted(() => {
  const el = canvas.value!
  try {
    renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
  } catch {
    fallback.value = true
    return
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
  renderer.toneMapping = T.NeutralToneMapping
  const main = new T.DirectionalLight(0xffeed9, 2.4)
  main.position.set(-4, 6, 3)
  scene.add(main, new T.HemisphereLight(0xe4faff, 0x8999dd, 1.68))
  if (props.selection) {
    const rim = new T.DirectionalLight(0xbde9ff, 3.3)
    rim.position.set(1, 3, -4)
    scene.add(rim)
    probe = roomLight(renderer, scene, 0.6)
  }
  const camera = new T.OrthographicCamera(-4, 4, 4, 0, 0.01, 20)
  camera.position.z = 8
  const cast = props.winners.map(({ skin, name, team, kit }) => {
    const sample = pilot(0, skin, name, false)
    sample.pitch = sample.immune = 0
    const model = hamster(skin, 0.39, team)
    dressClass(model, kit?.role)
    const motion = new Motion()
    motion.victory = props.selection
      ? kit?.role === 'Tank'
        ? 0
        : kit?.role === 'Support'
          ? 3
          : -1
      : outfit(skin).pose
    scene.add(model.group)
    return { sample, model, motion, kit }
  })
  let before = 0,
    time = 0,
    w = 0,
    h = 0
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  function draw(now: number) {
    if (!renderer) return
    frame = requestAnimationFrame(draw)
    if (now - before < 33) return
    const dt = Math.min(0.06, (now - before) / 1000)
    before = now
    time += dt
    if (w !== el.clientWidth || h !== el.clientHeight) {
      w = el.clientWidth
      h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.top = Math.max(4.05, (cast.length * 1.95 * h) / w)
      if (props.selection) {
        // Keep all three portraits aligned with the equal-width class buttons.
        camera.top = 3.06
        camera.bottom = camera.top - Math.max(1.52, (cast.length * 2.24 * h) / w)
      }
      camera.right = ((camera.top - camera.bottom) * w) / (2 * h)
      camera.left = -camera.right
      camera.updateProjectionMatrix()
    }
    cast.forEach(({ sample, model, motion, kit }, i) => {
      model.group.position.set(
        (i - (cast.length - 1) / 2) *
          Math.min(props.selection ? Infinity : 3, (2 * camera.right) / cast.length),
        0.07,
        0,
      )
      const yaw = props.selection ? [-0.55, -0.15, 0.81][i] : -0.24
      if (props.selection && kit?.role === 'Support') model.group.position.x += 0.1
      animate(model, motion, sample, dt, still ? 2 : time + i * 0.16, Math.PI + yaw, true)
      if (kit?.role === 'Tank') model.group.scale.x *= 1.23
    })
    renderer.render(scene, camera)
    if (still && time > 1) cancelAnimationFrame(frame)
  }
  frame = requestAnimationFrame(draw)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  probe?.dispose()
  dispose(scene)
  renderer?.dispose()
})
</script>
<template>
  <div
    class="podium"
    role="img"
    :aria-label="
      (selection ? 'Choose class · ' : 'Victory celebration · ') +
      winners.map((p) => p.name).join(', ')
    "
  >
    <template v-if="fallback"
      ><RangerBadge v-for="p in winners" :key="p.id" :skin="p.skin"
    /></template>
    <canvas v-else ref="canvas"></canvas>
  </div>
</template>
<style scoped>
.podium {
  height: clamp(74px, 18dvh, 165px);
  display: flex;
  justify-content: center;
  background: radial-gradient(ellipse at bottom, #3572ae99, transparent 70%);
  border-bottom: 1px solid #6bd8ff55;
}
canvas {
  width: 100%;
  height: 100%;
}
@media (max-height: 500px) {
  .podium {
    height: 14dvh;
  }
}
</style>
