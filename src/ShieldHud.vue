<script setup lang="ts">
import { computed } from 'vue'
import { Shield, ShieldAlert, HeartPulse } from '@lucide/vue'
import type { Pilot } from './arena'
import { critical } from './shieldFeedback'
import { charging, healing, shieldLimit, maxHealth, shieldPercent, healthPercent } from './vitals'

const props = defineProps<{ pilot: Pilot; impact: number }>()
const p = computed(() => props.pilot)
const charge = computed(() => charging(p.value))
const heal = computed(() => healing(p.value))
const empty = computed(() => p.value.shield === 0)
const danger = computed(() => critical(p.value))
const wait = computed(() => Math.max(0, p.value.recoverAfter - p.value.sinceHit))
const status = computed(() => {
  if (p.value.dead) return ''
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
        :style="{ opacity: charge ? 0.48 : impact * 0.46 }"
      >
        <div class="cells"></div>
      </div>
    </template>
    <div class="vitals">
      <div
        class="armor"
        role="meter"
        aria-label="Shield"
        :aria-valuemax="shieldLimit(pilot)"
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
  position: absolute;
  z-index: 1;
  width: clamp(295px, 36vw, 540px);
  top: max(4%, env(safe-area-inset-top));
  left: 50%;
  translate: -50% 0;
  filter: drop-shadow(0 2px 2px #001c37aa);
}
.vitals:before,
.vitals:after {
  content: '';
  position: absolute;
  top: 1px;
  height: 8px;
  width: 11%;
  background: linear-gradient(90deg, transparent, var(--signal));
  clip-path: polygon(0 0, 85% 0, 100% 100%, 92% 100%, 80% 20%, 0 20%);
}
.vitals:after {
  right: 0;
  transform: scaleX(-1);
}
.armor {
  height: clamp(14px, 1.8vh, 21px);
  width: 79%;
  margin: auto;
  position: relative;
  background: linear-gradient(#081d30e6, #142734ba);
  clip-path: polygon(0 0, 100% 0, 97% 100%, 3% 100%);
  border-block: 1px solid var(--signal);
  box-shadow: inset 0 0 7px var(--rim);
}
.armor span {
  position: absolute;
  inset: 0 auto 0 0;
}
.energy {
  background: linear-gradient(var(--shine), var(--signal) 35%, var(--rim));
  box-shadow: inset 0 0 0 2px #092b4d80;
  overflow: hidden;
}
.armor:after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    90deg,
    transparent 0 calc(25% - 1px),
    #08263866 calc(25% - 1px) 25%
  );
}
.reserve {
  transition: width 0.38s ease-out 0.09s;
  background: #fff3bb;
}
.armor .delay {
  width: 100%;
  height: 2px;
  transform-origin: left;
  top: auto;
  background: var(--shine);
  box-shadow: 0 -1px 5px var(--signal);
}
.health {
  opacity: 0;
  transition: opacity 0.2s;
  margin: 3px auto 0;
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
.empty .armor {
  background: repeating-linear-gradient(-55deg, #45171de6 0 6px, #74282ce6 6px 9px);
  animation: warning 0.65s ease-in-out infinite alternate;
}
.empty .vitals {
  filter: drop-shadow(0 0 6px var(--rim));
}
.field {
  will-change: opacity;
  color: var(--rim);
  transition: color 0.16s ease;
  background: radial-gradient(ellipse closest-side, transparent 76%, currentColor 145%);
  mask: radial-gradient(ellipse closest-side, transparent 53%, black 112%);
}
.cells {
  background: var(--shine);
  transition: background-color 0.16s ease;
  opacity: 0.64;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='21'%3E%3Cpath d='M0 10.5h6L12 0h12l6 10.5h6M6 10.5L12 21h12l6-10.5' stroke='white' stroke-width='1.2' fill='none'/%3E%3C/svg%3E");
}
.charge .field {
  background: linear-gradient(transparent 27%, #52ffed99 50%, transparent 73%);
  background-size: 100% 200%;
  animation: sweep 1.2s ease-out infinite;
}
.charge .cells {
  mask-size: 24px 14px;
  opacity: 0.22;
}
.charge .energy:after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 30%, white 48%, transparent 62%);
  animation: scan 0.76s linear infinite;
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
@keyframes sweep {
  from {
    background-position: 0 160%;
  }
  to {
    background-position: 0 -60%;
  }
}
@keyframes scan {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(100%);
  }
}
@media (pointer: coarse), (max-width: 740px) {
  .vitals {
    width: 49%;
    top: 2.6%;
  }
  .armor {
    height: 12px;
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
  .field {
    opacity: 0.2 !important;
  }
}
</style>
