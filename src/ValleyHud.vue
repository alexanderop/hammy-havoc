<script setup lang="ts">
import { computed, watch } from 'vue'
import { inSand } from './valley'
import { announce, tone } from './audio'
import { ArrowUp } from '@lucide/vue'
import type { State, Pilot, Point } from './arena'
const props = defineProps<{
  state: State
  me: Pilot
  busy: boolean
  waypoint: { name: string; p: Point } | undefined
}>()
const bearing = computed(() => {
  if (!props.waypoint) return undefined
  const { name, p } = props.waypoint,
    { p: here, yaw } = props.me
  const x = p.x - here.x,
    z = p.z - here.z
  return {
    name,
    angle: Math.atan2(x, -z) - yaw,
    distance: Math.round(Math.hypot(x, p.y - here.y, z)),
  }
})
const valley = computed(() => props.state.valley!)
const card = computed(() => valley.value.passports[props.me.id])
const caption = computed(() => {
  const v = valley.value
  return card.value.until > v.clock ? card.value.toast : v.until > v.clock ? v.message : ''
})
const count = computed(() => [1, 2, 4].filter((flag) => card.value.found & flag).length)
watch(
  () => card.value.log,
  (log) => {
    if (log >= 0 && !props.busy) void announce('hatchery', undefined, true)
  },
)
watch(
  () => valley.value.serial,
  () => {
    if (!props.busy && caption.value && localStorage.getItem('announcer') !== 'off')
      tone(520, 0.27, 970, 0.052, 'triangle')
  },
)
</script>
<template>
  <div v-if="inSand(state, me.p)" class="sand-screen"></div>
  <div class="exploration" v-if="count || bearing">
    <span v-if="bearing">
      <ArrowUp
        v-if="bearing.distance > 3"
        :style="{ transform: 'rotate(' + bearing.angle + 'rad)' }"
      />
      {{ bearing.name }} · {{ bearing.distance }} m
    </span>
    <span v-if="count" class="crab-counter">Golden crabs · {{ count }} / 3</span>
  </div>
  <div v-if="caption && !busy" role="status" class="valley-news">
    <strong>Basin radio</strong> {{ caption }}
  </div>
</template>
<style scoped>
.exploration {
  position: absolute;
  left: 2%;
  top: max(98px, calc(13% + 3em));
  display: grid;
  justify-items: start;
  gap: 3px;
  font-size: clamp(12px, 1.15vw, 18px);
}
.exploration span {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #8efbff;
  background: #101630e8;
  padding: 3px 8px;
  font: 700 clamp(12px, 1.3vw, 19px) var(--bold);
  text-transform: uppercase;
}
.exploration .crab-counter {
  color: #ffdc6b;
}
.exploration svg {
  width: 1em;
  height: 1em;
}
@media (max-width: 560px) {
  .exploration {
    top: 146px;
  }
}
.sand-screen {
  position: absolute;
  inset: 0;
  background: radial-gradient(transparent 8%, #df873f99 92%);
}
.valley-news {
  position: absolute;
  bottom: 19%;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: 70%;
  text-align: center;
  background: linear-gradient(110deg, #06162cf2, #0e283fdf);
  color: #fff;
  padding: 7px 14px;
  border-left: 3px solid #ffc657;
  font: 700 clamp(14px, 1.22vw, 21px) var(--bold);
  letter-spacing: 0.025em;
  box-shadow: 0 2px 6px #05152a44;
}
.valley-news strong {
  color: #ffd965;
  text-transform: uppercase;
  margin-right: 8px;
  font-size: 0.88em;
}
@media (pointer: coarse) {
  .valley-news {
    top: 26%;
    bottom: auto;
    max-width: 62%;
    font-size: 13px;
  }
}
</style>
