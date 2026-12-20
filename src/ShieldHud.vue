<script setup lang="ts">
import { computed } from 'vue'
import { Shield, ShieldAlert, HeartPulse } from '@lucide/vue'
import { arcDuration, type DamageView } from './damageView'
import type { Pilot } from './arena'
import { critical } from './shieldFeedback'
import { shieldVeil } from './shieldVeil'
import {
  flashDuration,
  charging,
  healing,
  shieldLimit,
  maxHealth,
  shieldPercent,
  healthPercent,
} from './vitals'

const props = defineProps<{
  pilot: Pilot
  impact: number
  incoming: DamageView['incoming']
  yaw: number
}>()
const p = computed(() => props.pilot)
const charge = computed(() => charging(p.value))
const heal = computed(() => healing(p.value))
const empty = computed(() => p.value.shield === 0)
const danger = computed(() => critical(p.value))
const veil = computed(() => shieldVeil(props.impact, charge.value, shieldPercent(p.value)))
const wait = computed(() => Math.max(0, p.value.recoverAfter - p.value.sinceHit))
// Limit the bright lattice to the struck sectors. Reuse the reticle bearings
// so turning the camera moves both indicators together, including crossfire.
const sectors = computed(() => {
  if (!props.impact || charge.value || empty.value) return undefined
  const cones = []
  for (const { bearing, remaining } of props.incoming.values()) {
    if (remaining < arcDuration - flashDuration) continue
    const angle = bearing - props.yaw
    cones.push(
      `conic-gradient(from ${angle}rad, var(--shine), transparent 49deg 311deg, var(--shine))`,
    )
  }
  return cones.join(',') || undefined
})
const status = computed(() => {
  if (p.value.dead) return ''
  if (p.value.shield > shieldLimit(p.value))
    return 'Overshield +' + Math.ceil(p.value.shield - shieldLimit(p.value))
  if (charge.value) return 'Recharging'
  if (danger.value) return 'Health critical'
  if (p.value.broken) return 'Shield broken'
  if (empty.value) return 'Shield down'
  if (p.value.shield <= shieldLimit(p.value) * 0.3) return 'Shield low'
  return heal.value ? 'Healing' : ''
})
</script>

<template>
  <div
    class="suit"
    :class="{
      escort: !!pilot.kit,
      empty,
      charge,
      heal,
      danger,
      low: pilot.shield <= shieldLimit(pilot) * 0.3,
      wounded: pilot.life < maxHealth,
    }"
  >
    <template v-if="!pilot.dead">
      <div v-if="empty && !charge" class="exposure" aria-hidden="true"></div>
      <div
        v-if="impact || charge"
        class="field"
        aria-hidden="true"
        :style="{
          opacity: veil.opacity,
          '--front': veil.front === undefined ? undefined : veil.front + '%',
          '--clear': veil.clear * 100 + '%',
        }"
      >
        <div class="cells" :style="{ backgroundImage: sectors }"></div>
      </div>
    </template>
    <div class="vitals">
      <svg class="bezel" viewBox="0 0 500 36" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M25 2 Q250 23 475 2 L462 23 Q250 44 38 23Z"
          fill="#041424"
          fill-opacity=".85"
          stroke="currentColor"
        />
        <path
          d="M2 5 19 6 30 23 20 22Z M498 5 481 6 470 23 480 22Z"
          fill="currentColor"
          opacity=".8"
        />
        <path d="M65 28 Q125 34 202 35 M298 35 Q375 34 435 28" stroke="currentColor" fill="none" />
        <path d="M240 33 250 36 260 33Z" fill="currentColor" />
      </svg>
      <div
        class="armor"
        role="meter"
        aria-label="Shield"
        :aria-valuemax="Math.max(shieldLimit(pilot), Math.ceil(pilot.shield))"
        :aria-valuenow="Math.ceil(pilot.shield)"
      >
        <span class="reserve" :style="{ width: shieldPercent(pilot) + '%' }"></span>
        <span class="energy" :style="{ width: shieldPercent(pilot) + '%' }"></span>
        <span
          v-if="wait"
          class="delay"
          :style="{ transform: 'scaleX(' + (1 - wait / pilot.recoverAfter) + ')' }"
        ></span>
      </div>
      <div
        class="health"
        role="meter"
        aria-label="Health"
        :aria-valuemax="maxHealth"
        :aria-valuenow="Math.ceil(pilot.life)"
      >
        <span :style="{ width: healthPercent(pilot) + '%' }"></span>
      </div>
      <div v-if="status" class="condition">
        <HeartPulse v-if="danger || heal" /><Shield v-else-if="charge" /><ShieldAlert v-else />
        <span role="status">{{ status }}</span>
        <Shield v-if="danger && wait" aria-label="Shield recharge in" />
        <b v-if="wait">{{ (Math.ceil(wait * 10) / 10).toFixed(1) }}s</b>
        <b v-else-if="charge">{{ Math.floor(shieldPercent(pilot)) }}%</b>
      </div>
    </div>
  </div>
</template>

<style scoped>
.suit {
  --signal: #77dcff;
  --shine: #ddffff;
  --rim: #288fb8;
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: var(--signal);
}
.low:not(.charge) {
  --signal: #ffc362;
  --rim: #d16d20;
}
.empty:not(.charge) {
  --signal: #ff765c;
  --shine: #ffc3a5;
  --rim: #fb3830;
}
.charge,
.heal {
  --signal: #72ffdb;
  --rim: #18bbae;
}
.vitals {
  --height: clamp(23px, 3.35vh, 37px);
  position: absolute;
  z-index: 1;
  width: clamp(280px, 31vw, 520px);
  top: max(4%, env(safe-area-inset-top));
  left: 50%;
  translate: -50% 0;
  filter: drop-shadow(0 1px 2px #001c37bb) drop-shadow(0 0 5px #4fc4ff40);
}
.bezel {
  position: absolute;
  inset: 0;
  width: 100%;
  height: var(--height);
}
.armor {
  height: var(--height);
  width: 88%;
  margin: auto;
  position: relative;
  clip-path: polygon(
    0 14%,
    12.5% 20%,
    25% 25%,
    37.5% 28%,
    50% 29%,
    62.5% 28%,
    75% 25%,
    87.5% 20%,
    100% 14%,
    97.6% 57%,
    87.5% 63%,
    75% 68%,
    62.5% 71%,
    50% 72%,
    37.5% 71%,
    25% 68%,
    12.5% 63%,
    2.4% 57%
  );
  background: #10273a;
}
.armor span {
  position: absolute;
  inset: 0 auto 0 0;
}
.energy {
  background:
    linear-gradient(90deg, transparent 10%, #ffffff73 50%, transparent 90%),
    linear-gradient(
      var(--rim) 10%,
      var(--signal) 35%,
      var(--shine) 47%,
      var(--signal) 54%,
      var(--rim) 78%
    );
  box-shadow: inset -3px 0 3px var(--shine);
  overflow: hidden;
}
.armor:after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(90deg, transparent 0 calc(25% - 1px), #10355299 calc(25% - 1px) 25%),
    repeating-linear-gradient(
      90deg,
      transparent 0 calc(2.5% - 1px),
      #12405d42 calc(2.5% - 1px) 2.5%
    );
  mask: linear-gradient(#0005 30%, #0001 44%, black 70%);
}
.reserve {
  transition: width 0.38s ease-out 0.09s;
  background: linear-gradient(90deg, #ff7445, #ffe994);
}
.armor .delay {
  width: 100%;
  height: 2px;
  transform-origin: left;
  top: 54%;
  background: var(--shine);
  box-shadow: 0 -1px 5px var(--signal);
}
.health {
  opacity: 0;
  transition: opacity 0.2s;
  margin: 1px auto 0;
  width: 48%;
  height: clamp(5px, 0.72vh, 9px);
  background: #081927ed;
  transform: skewX(-18deg);
  mask: repeating-linear-gradient(
    90deg,
    black 0 calc(16.6667% - 2px),
    transparent calc(16.6667% - 2px) 16.6667%
  );
}
.health span {
  display: block;
  height: 100%;
  background: #c9f8ff;
}
.wounded .health,
.low .health,
.charge .health {
  opacity: 1;
}
.wounded .health span {
  background: #ffc670;
}
.danger .health span {
  background: #ff6554;
}
.heal .health span {
  background: var(--signal);
}
.condition {
  display: flex;
  align-items: center;
  gap: 7px;
  position: absolute;
  top: calc(100% + 5px);
  left: 50%;
  translate: -50% 0;
  white-space: nowrap;
  background: linear-gradient(90deg, transparent, #051420d9 16% 84%, transparent);
  padding: 4px 28px;
  font: 700 clamp(13px, 1.05vw, 17px) var(--bold);
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 3px #010811;
  text-transform: uppercase;
  letter-spacing: 0.075em;
}
.condition svg {
  width: 16px;
  height: 16px;
}
.condition b {
  color: white;
  min-width: 3ch;
}
.condition span + svg {
  width: 13px;
  margin-right: -5px;
  color: white;
}
.exposure,
.field,
.cells {
  position: absolute;
  inset: 0;
}
.exposure {
  background:
    radial-gradient(ellipse at 50% 0%, #ff341e61, transparent 39%),
    radial-gradient(ellipse closest-side, transparent 86%, #ff401418 126%, #ff412634 150%);
  animation: pulse 0.94s ease-in-out infinite alternate;
}
.danger .exposure {
  animation-duration: 0.63s;
  box-shadow: inset 0 0 9vmin #ff221863;
}
.empty:not(.charge) .armor {
  background: repeating-linear-gradient(-55deg, #45171de6 0 6px, #74282ce6 6px 9px);
  animation: warning 0.65s ease-in-out infinite alternate;
}
.empty:not(.charge) .vitals {
  filter: drop-shadow(0 0 6px var(--rim));
}
.field {
  will-change: opacity;
  color: var(--rim);
  transition: color 0.16s ease;
  background: radial-gradient(ellipse closest-side, transparent 81%, currentColor 151%);
  mask: radial-gradient(
    ellipse closest-side,
    transparent var(--clear, 62%),
    #0004 calc(var(--clear, 62%) + 24%),
    black calc(var(--clear, 62%) + 58%)
  );
}
.cells {
  background-color: #b7eeff24;
  opacity: 0.89;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='21'%3E%3Cpath d='M0 10.5h6L12 0h12l6 10.5h6M6 10.5L12 21h12l6-10.5' stroke='white' stroke-width='1.2' fill='none'/%3E%3C/svg%3E");
  mask-size: 24px 14px;
}
.empty .cells {
  background: radial-gradient(ellipse closest-side, transparent 65%, #ffb872 121%, #ff543f 146%);
  mask-size: 42px 24.5px;
}
.charge .field,
.charge .cells {
  background: none;
  overflow: hidden;
}
.charge .field:before,
.charge .cells:before {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateY(var(--front));
  background: linear-gradient(transparent 25%, #50ffeda8 50%, transparent 82%);
}
.charge .cells:before {
  background: linear-gradient(transparent 38%, #e8fffdc0 50%, #81fff549 72%);
}
.charge .energy {
  box-shadow:
    inset -4px 0 2px white,
    inset -19px 0 13px #ddfffaaf,
    0 0 16px white;
}
@keyframes warning {
  to {
    box-shadow: inset 0 0 14px #ff4338;
    border-color: #ffb598;
  }
}
@keyframes pulse {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}
@media (pointer: coarse), (max-width: 740px) {
  .vitals {
    --height: 20px;
    width: 49%;
    top: 2.6%;
  }
  .condition {
    top: calc(100% + 52px);
    font-size: 12px;
  }
}
.escort .vitals {
  top: auto;
  bottom: 3.2%;
  width: clamp(280px, 30vw, 430px);
}
.escort .condition {
  top: auto;
  bottom: calc(100% + 66px);
}
@media (pointer: coarse), (max-width: 740px) {
  .escort .vitals {
    width: min(340px, 51vw);
    bottom: auto;
    top: calc(2% + 64px);
  }
  .escort .condition {
    top: calc(100% + 2px);
    bottom: auto;
  }
}
@media (max-width: 600px) {
  .escort .vitals {
    top: 112px;
    width: 66vw;
  }
}
@media (prefers-reduced-motion: reduce) {
  .suit *,
  .suit *:after {
    animation: none !important;
    transition: none !important;
  }
  .charge .field:before,
  .charge .cells:before {
    content: none;
  }
  .charge .cells {
    background: #81fff549;
  }
  .charge .field {
    background: #50ffed33;
  }
  .field {
    opacity: 0.2 !important;
  }
}
</style>
