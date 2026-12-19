<script setup lang="ts">
import { computed } from 'vue'
import { detectionRange, pt, type Pilot, type State } from './arena'
import { gear } from './equipment'
import { rides } from './vehicles'
import { contact, trackerProjection } from './tracker'
import { leg, rail } from './maps/bloomworks/definition'
import { cartSignal } from './escortDisplay'
import { radius } from './escort'

const props = defineProps<{
  state: State
  me: Pilot
  yaw: number
  zone: boolean
  location?: string
}>()
const project = computed(() => trackerProjection(props.me.p, props.yaw))
// Clip the path to the dial. Clamping the individual turns would distort the route.
const turns = [rail(0)]
for (let i = 0; i < 3; i++) for (const d of [4, 24, 44, leg]) turns.push(rail(i * leg + d))
const route = computed(() => {
  const e = props.state.escort
  if (!e) return undefined
  const stages = props.state.rules?.target ?? 3
  const cart = rail(e.distance)
  const { x, z } = props.me.p
  const scale = 45 / detectionRange
  return {
    path: turns
      .slice(0, 1 + stages * 4)
      .map((p) => [50 + (p.x - x) * scale, 50 + (p.z - z) * scale].join(','))
      .join(' '),
    color: cartSignal(e),
    cart: project.value(cart, true),
    zone: project.value(cart),
  }
})
const contacts = computed(() =>
  props.state.players.flatMap((pilot) => {
    const kind = contact(props.me, pilot)
    if (!kind) return []
    const height = pilot.p.y - props.me.p.y
    return [{ id: pilot.id, kind, height, position: project.value(pilot.p, true) }]
  }),
)
const pins = computed(() => {
  const { state, me } = props
  const pins = []
  for (const [index, pad] of state.pads.entries()) {
    if (pad.wait) continue
    const position = project.value(pad.p)
    if (position)
      pins.push({
        key: 'pad' + index,
        kind: 'pickup-pin',
        position,
        color: pad.kind === 'refill' ? '#65ffbe' : gear[pad.kind].color,
      })
  }
  for (const [index, v] of state.vehicles.entries()) {
    if (v.wait || index === me.ride) continue
    const position = project.value(v.p)
    if (position)
      pins.push({ key: 'ride' + index, kind: 'vehicle', position, color: rides[v.kind].color })
  }
  if (state.chomp && !state.chomp.wait) {
    const position = project.value(state.chomp.p)
    if (position) pins.push({ key: 'chomp', kind: 'chomp-pin', position, color: '#adff48' })
  }
  if (state.ball) {
    const position = project.value(state.ball.p, true)
    if (position) pins.push({ key: 'ball', kind: 'tram', position, color: '#ffdb65' })
  }
  return pins
})
</script>
<template>
  <div
    class="radar"
    role="img"
    aria-label="Radar"
    :title="'Forward is up. Range ' + detectionRange + ' meters.'"
  >
    <div class="dial">
      <div v-if="route" class="route" :style="{ color: route.color }">
        <svg
          viewBox="0 0 100 100"
          :style="{ transform: 'rotate(' + -yaw + 'rad)' }"
          aria-hidden="true"
        >
          <polyline :points="route.path" fill="none" stroke="#ffe39aa8" stroke-dasharray="3 2" />
        </svg>
        <i
          v-if="route.zone"
          class="range"
          :style="{ ...route.zone, width: (90 * radius) / detectionRange + '%' }"
        ></i>
      </div>
      <i class="north" :style="{ transform: 'rotate(' + -yaw + 'rad)' }"></i>
      <i
        v-for="pin in pins"
        :key="pin.key"
        :class="pin.kind"
        :style="{ ...pin.position, color: pin.color }"
      ></i>
      <i v-if="zone" class="zone" :style="project(pt(), true)"></i>
      <i
        v-for="dot in contacts"
        :key="dot.id"
        :class="[dot.kind, { above: dot.height > 3, below: dot.height < -3 }]"
        :style="dot.position"
      ></i>
      <i v-if="route" class="tram" :style="{ ...route.cart, color: route.color }"></i>
      <i class="you"></i>
    </div>
    <span>{{ detectionRange }} m</span>
    <strong class="callout">{{ location }}</strong>
  </div>
</template>
<style scoped>
.callout {
  position: absolute;
  bottom: 103%;
  left: 0;
  right: 0;
  text-align: center;
  white-space: nowrap;
  letter-spacing: 0.04em;
  text-shadow:
    0 1px 3px #000,
    0 0 5px #001326;
  text-transform: uppercase;
}
.radar {
  position: absolute;
  left: max(3.4%, env(safe-area-inset-left));
  bottom: max(5%, env(safe-area-inset-bottom));
  width: var(--radar-size);
  aspect-ratio: 1;
  color: #b9f4ff;
  font: 700 clamp(12px, 1vw, 17px) var(--bold);
  pointer-events: none;
}
.dial {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid #96e5ffbd;
  background:
    conic-gradient(from -35deg, #70ddff32 0 70deg, transparent 70deg),
    linear-gradient(90deg, transparent 49.5%, #86e5ff55 50%, transparent 50.5%),
    linear-gradient(transparent 49.5%, #86e5ff55 50%, transparent 50.5%),
    radial-gradient(
      circle closest-side,
      #123e5abf 0 49%,
      #7adaff99 50%,
      #062139c9 51% 88%,
      #61ceff85 89%,
      #081c32dc 90%
    );
  box-shadow:
    inset 0 0 15px #2684b677,
    0 2px 6px #00162b80;
}
.dial::before {
  content: '';
  position: absolute;
  inset: 2px;
  border-radius: inherit;
  background: repeating-conic-gradient(#9feaffbe 0 1.1deg, transparent 1.1deg 15deg);
  mask: radial-gradient(circle closest-side, transparent 93%, black 94%);
}
.radar span {
  position: absolute;
  bottom: -2%;
  right: 0;
  letter-spacing: 0.06em;
}
i {
  position: absolute;
  translate: -50% -50%;
  aspect-ratio: 1;
  width: 6.5%;
  background: currentColor;
  border-radius: 50%;
  box-shadow:
    0 0 0 1px #021826,
    0 0 5px currentColor;
}
.north {
  width: 100%;
  inset: 0;
  translate: none;
  background: none;
  box-shadow: none;
}
.north::after {
  content: '';
  position: absolute;
  left: 46%;
  top: -3%;
  width: 8%;
  height: 6%;
  background: #cffaff;
  clip-path: polygon(0 100%, 50% 0, 100% 100%);
}
.you {
  left: 50%;
  top: 50%;
  width: 10%;
  background: white;
  clip-path: polygon(50% 0, 100% 100%, 50% 76%, 0 100%);
}
.hostile,
.edge {
  color: #ff5958;
}
.edge {
  width: 5%;
  opacity: 0.85;
  box-shadow: 0 0 6px 2px #ff4338;
}
.friendly {
  color: #6bffdf;
  border-radius: 25%;
}
.above::after,
.below::after {
  content: '';
  position: absolute;
  width: 100%;
  height: 55%;
  top: -80%;
  left: 0;
  background: currentColor;
  clip-path: polygon(0 100%, 50% 0, 100% 100%);
}
.below::after {
  top: 125%;
  transform: rotate(180deg);
}
.vehicle,
.pickup-pin {
  width: 5.5%;
  border-radius: 1px;
  rotate: 45deg;
  box-shadow: 0 0 0 1px #021826;
}
.pickup-pin {
  width: 3%;
  opacity: 0.82;
}
.route,
.route svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  stroke-width: 1.6;
}
.range {
  background: color-mix(in srgb, currentColor 18%, transparent);
  box-shadow: inset 0 0 0 1px currentColor;
}
.tram {
  width: 9%;
  min-width: 7px;
  border-radius: 20%;
  transform: rotate(45deg);
  box-shadow:
    0 0 0 1px #041125,
    0 0 6px currentColor;
}
.zone {
  width: 14%;
  background: #ffd64b44;
  box-shadow: 0 0 0 2px #ffdc52;
}
@media (pointer: coarse), (max-width: 740px) {
  .radar {
    bottom: 2.5%;
    left: 3%;
    font-size: 10px;
  }
  .callout {
    bottom: 98%;
  }
  .pickup-pin {
    display: none;
  }
  .hostile,
  .friendly,
  .edge {
    min-width: 5px;
  }
}
</style>
