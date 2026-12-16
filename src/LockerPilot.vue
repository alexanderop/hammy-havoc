<script setup lang="ts">
import { outfit } from './wardrobe'
import * as T from 'three'
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import {
  Trophy,
  Sun,
  RefreshCw,
  Rotate3d,
  PersonStanding,
  Footprints,
  Rocket,
  Box,
  ChevronLeft,
  ChevronRight,
} from '@lucide/vue'
import { pilot, aim, add, pt } from './arena'
import RangerBadge from './RangerBadge.vue'
import { hamster } from './hamster'
import { Motion, animate } from './motion'
import { prepareRanger } from './rangerAssets'
import { roomLight } from './lighting'
import { dispose } from './sculpt'
import { fluxPreview, ventLift } from './fluxPistol'
import { pipMotion, pipPreview } from './gearMotion'
import { fireflyMotion, fireflyPreview } from './fireflyMotion'
import { equipmentModel } from './arsenal'
import { prismPreview, ventPose } from './prism'
import { gear, heatsUp, weapons } from './equipment'
const props = defineProps<{ skin: number; name: string; pilotName?: string; idle?: boolean }>()
const canvas = ref<HTMLCanvasElement>()
const failed = ref(false)
const poses = [
  { label: 'Idle', icon: PersonStanding },
  { label: 'Run', icon: Footprints },
  { label: 'Fly', icon: Rocket },
  { label: 'Gear', icon: Box },
  { label: 'Victory', icon: Trophy },
]
const pose = ref(0)
const rotating = ref(false)
const light = ref(0)
const lights = ['Studio', 'Dusk', 'Neon']
const key = new T.DirectionalLight(0xffefce, 2.1)
const sky = new T.HemisphereLight(0xfffcf4, 0xb7d8ff, 1.33)
function lighting() {
  const i = (light.value = (light.value + 1) % 3)
  key.color.set([0xffefce, 0xff8840, 0x55eaff][i])
  sky.color.set([0xfffcf4, 0x888bd0, 0xff60ce][i])
  sky.groundColor.set([0xb7d8ff, 0x371438, 0x2834ff][i])
  key.position.set([-4, 5, 3][i], i ? 2 : 6, 3)
}
watch(pose, () => {
  elapsed = 0
})
const inspecting = computed(() => pose.value === 3)
const selection = ref(0)
const current = computed(() => weapons[selection.value])
const preview = new T.Group()
let equipment: ReturnType<typeof equipmentModel> | undefined
function cycle(delta: number) {
  selection.value = (selection.value + delta + weapons.length) % weapons.length
}
function refreshPreview() {
  if (equipment) {
    dispose(equipment.model)
    preview.remove(equipment.model)
    equipment = undefined
  }
  if (!inspecting.value) return
  const kind = current.value
  elapsed = 0
  equipment = equipmentModel(kind, true)
  const { model: object } = equipment
  const bounds = new T.Box3().setFromObject(object)
  const size = bounds.getSize(new T.Vector3())
  object.position.copy(bounds.getCenter(new T.Vector3())).negate()
  preview.add(object)
  const extent = kind === 'sword' ? 1.93 : kind === 'pistol' || kind === 'flux' ? 2.21 : 2.68
  preview.scale.setScalar(extent / Math.max(size.z, size.y))
}
watch([current, inspecting], refreshPreview)
watch(inspecting, () => {
  yaw = target = startAngle
})
const scene = new T.Scene(),
  lens = new T.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 0.01, 20)
let probe: ReturnType<typeof roomLight>
let renderer: T.WebGLRenderer | undefined, model: ReturnType<typeof hamster> | undefined
const sample = pilot(0, 0, '', false)
sample.immune = 0
sample.pitch = 0
let motion = new Motion()
const startAngle = Math.PI - 0.52
let yaw = startAngle,
  target = yaw,
  dragX: number | undefined,
  travel = 0,
  frame = 0,
  last = 0,
  elapsed = 0,
  hop = 0
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
function resize() {
  if (!canvas.value || !renderer) return
  const { clientWidth: w, clientHeight: h } = canvas.value
  const half = Math.max(1.58, (1.24 * h) / w)
  lens.top = half
  lens.bottom = -half
  lens.left = (-half * w) / h
  lens.right = (half * w) / h
  lens.updateProjectionMatrix()
  renderer.setSize(w, h, false)
}
function change() {
  if (!renderer) return
  if (model) {
    dispose(model.group)
    scene.remove(model.group)
  }
  model = hamster(props.skin)
  scene.add(model.group)
  motion = new Motion()
  elapsed = 0
  hop = 0
}
function draw(now: number) {
  if (!model || !renderer) return
  if (props.idle && now - last < 32) {
    frame = requestAnimationFrame(draw)
    return
  }
  const dt = Math.max(0, Math.min(0.066, (now - last) / 1000))
  last = now
  elapsed += dt
  const moving = !still || pose.value !== 0
  const t = moving && !(inspecting.value && still) ? elapsed : 0
  if (rotating.value && dragX === undefined) target += dt * 0.78
  yaw += (target - yaw) * (1 - Math.exp(-dt * 16))
  const angle = yaw + 0.09 * Math.sin(t * 1.41)
  model.group.visible = !inspecting.value
  preview.visible = inspecting.value
  if (equipment) {
    preview.position.set(0, 1.65 + 0.025 * Math.sin(t * 2), 0)
    const sword = current.value === 'sword'
    preview.rotation.set(
      sword ? 0.13 : 0.24,
      yaw - startAngle + (sword ? 0.12 : 1.04) + 0.082 * Math.sin(t),
      sword ? -0.61 : -0.11,
      'ZXY',
    )
    if (sword) {
      const cycle = t % 4.6
      const draw = still ? 0 : Math.max(0, 0.23 - cycle * 0.52)
      const glint = Math.max(0, 1 - Math.abs(cycle - 0.57) * 4)
      preview.rotation.y += 0.67 * Math.sin(t * 1.72)
      preview.rotation.z += 0.14 * Math.sin(t * 2.15)
      equipment.update(gear.sword.size, t, glint, 0, Infinity, draw)
    } else if (heatsUp(current.value)) {
      const kind = current.value
      const { ammo, age, cell, reload } = prismPreview(kind, t)
      const vent = ventPose(kind, cell.vent)
      const kick = Math.max(0, 1 - age / (kind === 'meteor' ? 0.28 : 0.09)) ** 2
      preview.position.x += (kind === 'meteor' ? 0.14 : 0.036) * kick
      preview.rotation.z += 0.08 * kick + 0.18 * vent
      preview.rotation.x -= 0.41 * vent + 0.32 * Math.sin(reload * Math.PI)
      equipment.update(ammo, t, 0, reload, age, 0, cell)
    } else if (current.value === 'flux') {
      const { ammo, age, cell } = fluxPreview(t)
      preview.rotation.z += 0.18 * Math.max(0, 1 - age / 0.18)
      preview.rotation.x -= 0.48 * ventLift(cell.vent)
      equipment.update(ammo, t, 0, 0, age, 0, cell)
    } else if (current.value === 'bloom') {
      const cycle = still ? 0 : t % 5.3
      const { size, delay, reload } = gear.bloom
      const firing = Math.max(0, cycle - 1)
      const shots = Math.min(size, Math.floor(firing / delay))
      const refill = (firing - size * delay - 0.18) / reload
      const age = shots ? firing - shots * delay : Infinity
      preview.rotation.x += Math.sin(Math.PI * Math.max(0, Math.min(1, refill))) * 0.35
      preview.position.x += 0.065 * Math.max(0, 1 - age / delay)
      equipment.update(
        refill >= 1 ? size : size - shots,
        t,
        0,
        Math.max(0, Math.min(1, refill)),
        age,
      )
    } else if (current.value === 'rocket') {
      const { ammo, age, reload } = fireflyPreview(t)
      const { recoil, lift, snap } = fireflyMotion(reload, age)
      preview.rotation.x -= 0.28 * lift
      preview.rotation.z += 0.12 * recoil + 0.067 * snap
      preview.position.x += 0.119 * recoil
      preview.position.y += 0.18 * lift
      equipment.update(ammo, t, 0, reload, age)
    } else if (current.value === 'pistol') {
      const { ammo, age, reload } = pipPreview(t)
      const { kick, turn, flip, pull } = pipMotion(reload, age, ammo === 0)
      preview.rotation.z += 0.19 * kick + 0.25 * turn
      preview.rotation.x -= 0.46 * turn + 0.18 * flip
      preview.position.x += 0.12 * kick
      preview.position.y += 0.26 * pull
      equipment.update(ammo, t, 0, reload, age)
    } else equipment.update(gear[current.value].size, still ? 0 : t, 0, 0)
    renderer.render(scene, lens)
    frame = requestAnimationFrame(draw)
    return
  }
  sample.name = props.pilotName ?? props.name
  motion.victory = pose.value === 4 ? outfit(props.skin).pose : -1
  const flying = pose.value === 2
  const land = motion.ignition
  sample.v = pose.value === 1 ? add(pt(), aim(angle, 0), 6.2) : pt()
  sample.jet = flying
  hop = Math.max(0, hop - dt * 1.64)
  const jump = 4 * hop * (1 - hop)
  sample.v.y = hop > 0 ? (hop - 0.5) * 8 : flying ? 1 : land > 0.28 ? -6 : 0
  const air = land * (0.5 + 0.054 * Math.sin(t * 4.25))
  model.group.position.set(0, 0.288 + jump * 0.246 + air, 0)
  animate(model, motion, sample, dt, t, angle, true)
  const scale =
    (motion.victory === 1 || motion.victory === 2 ? 0.71 : 0.865) - land * 0.176 - jump * 0.066
  model.group.position.multiplyScalar(scale)
  model.group.scale.setScalar(scale)
  renderer.render(scene, lens)
  frame = requestAnimationFrame(draw)
}
function down(e: PointerEvent) {
  canvas.value?.setPointerCapture(e.pointerId)
  rotating.value = false
  dragX = e.clientX
  travel = 0
}
function move(e: PointerEvent) {
  if (dragX === undefined) return
  travel += Math.abs(e.clientX - dragX)
  target += (e.clientX - dragX) * 0.013
  dragX = e.clientX
}
function reset() {
  target = startAngle
  rotating.value = false
}
function up() {
  if (dragX !== undefined && travel < 4) {
    if (inspecting.value) target += Math.PI / 2
    else hop = 1
  }
  dragX = undefined
}
onMounted(() => {
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas.value!, alpha: true, antialias: true })
  } catch {
    failed.value = true
    return
  }
  prepareRanger(() => {
    if (renderer && inspecting.value && current.value === 'pulse') refreshPreview()
  })
  renderer.toneMapping = T.NeutralToneMapping
  probe = roomLight(renderer, scene, 0.54)
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  key.position.set(-4, 6, 3)
  scene.add(preview, key, sky)
  lens.position.set(0, 1.89, 9)
  lens.lookAt(0, 1.58, 0)
  resize()
  change()
  window.addEventListener('resize', resize)
  frame = requestAnimationFrame(draw)
})
watch(
  () => props.skin,
  () => {
    if (inspecting.value) pose.value = 0
    change()
  },
)
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', resize)
  probe?.dispose()
  dispose(scene)
  renderer?.dispose()
  renderer = undefined
})
</script>
<template>
  <RangerBadge v-if="failed" :skin="skin" labeled />
  <template v-else>
    <canvas
      ref="canvas"
      class="turntable"
      :aria-label="
        idle
          ? name
          : (inspecting ? gear[current].name : name) + ' • Drag or use arrow keys to rotate'
      "
      :role="idle ? 'img' : undefined"
      :class="{ idle }"
      :tabindex="idle ? -1 : 0"
      @pointerdown="down"
      @pointermove="move"
      @lostpointercapture="up"
      @keydown.left.prevent="target -= 0.3"
      @keydown.right.prevent="target += 0.3"
      @keydown.space.prevent="inspecting ? cycle(1) : (hop = 1)"
    ></canvas>
    <div class="equipment-picker" v-if="inspecting">
      <button aria-label="Previous gear" @click="cycle(-1)"><ChevronLeft /></button>
      <span aria-live="polite">{{ gear[current].name }}</span>
      <button aria-label="Next gear" @click="cycle(1)"><ChevronRight /></button>
    </div>
    <div v-if="!idle" class="poses lighting">
      <button aria-label="Auto rotate" :aria-pressed="rotating" @click="rotating = !rotating">
        <RefreshCw />
      </button>
      <button aria-label="Change lighting" @click="lighting"><Sun />{{ lights[light] }}</button>
    </div>
    <div v-if="!idle" class="poses">
      <button title="Reset rotation" aria-label="Reset rotation" @click="reset">
        <Rotate3d />
      </button>
      <button v-for="(p, i) in poses" :key="p.label" :aria-pressed="pose === i" @click="pose = i">
        <component :is="p.icon" />{{ p.label }}
      </button>
    </div>
  </template>
</template>
<style scoped>
.turntable {
  position: absolute;
  height: 79%;
  width: 100%;
  left: 0;
  bottom: 9.6%;
  z-index: 2;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  filter: drop-shadow(0 6rem 5rem #31143022);
}
.turntable.idle {
  pointer-events: none;
  filter: drop-shadow(0 10rem 10rem #00132477);
}
.turntable:active {
  cursor: grabbing;
}
.equipment-picker {
  position: absolute;
  bottom: 15%;
  left: 50%;
  translate: -50%;
  z-index: 3;
  display: flex;
  align-items: center;
  text-align: center;
  font: 700 max(14px, 22rem) var(--bold);
  color: #d5fbff;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  background: #061927ee;
  border: 1px solid #6addff8a;
  border-radius: 6px;
  pointer-events: auto;
}
.equipment-picker span {
  white-space: nowrap;
  min-width: 9em;
}
.equipment-picker button {
  height: max(36px, 47rem);
  width: max(36px, 47rem);
}
.poses {
  position: absolute;
  z-index: 3;
  top: 7.8%;
  left: 50%;
  translate: -50%;
  display: flex;
  gap: 4rem;
  padding: 5rem;
  background: #0a1a42de;
  box-shadow: 0 3rem 0 #07183388;
  border: 2rem solid #a9deff94;
  border-radius: 16rem;
  pointer-events: auto;
}
.poses.lighting {
  top: 26%;
  left: 3%;
  translate: 0;
  flex-direction: column;
}
.poses.lighting button {
  display: flex;
  flex-direction: column;
  min-height: 30px;
  min-width: 38px;
  justify-content: center;
  gap: 4px;
  font-size: max(11px, 17rem);
}
.poses button {
  white-space: nowrap;
  border-radius: 11rem;
  padding: 7rem 12rem;
  font: 19rem var(--round);
}
.poses button[aria-pressed='true'] {
  background: #1b85fc;
  box-shadow: inset 0 2rem #a1eaff;
}
@media (max-aspect-ratio: 9/10) {
  .poses {
    top: 2%;
  }
  .turntable {
    bottom: 9%;
  }
  .poses button {
    padding: 7rem 12rem;
  }
}
</style>
