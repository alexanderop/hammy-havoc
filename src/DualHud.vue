<script setup lang="ts">
import { useArenaControls } from './useArenaControls'
import { handCell, type Pilot } from './arena'
import { gear, heatsUp } from './equipment'

const { key, keys } = useArenaControls()
function trigger(left: boolean) {
  return keys(left ? 'altFire' : 'fire')
    .replace('Right click', 'RMB')
    .replace('Left click', 'LMB')
}
const props = defineProps<{ pilot: Pilot; touch: boolean }>()

function readout(left: boolean) {
  const p = props.pilot
  const { kind, ammo, reserve } = p.slots[left ? 1 - p.slot : p.slot]
  const { name, color, size, reload } = gear[kind]
  const remaining = left ? p.offhand.reload : p.reload
  const cell = kind === 'flux' || heatsUp(kind) ? handCell(p, kind, left) : undefined
  let label = ''
  if (remaining) label = 'Reloading'
  else if (!ammo) label = 'Empty'
  else if (cell?.vent) label = 'Venting'
  else if (kind === 'flux' && cell?.charge === 1) label = 'Release'
  return {
    left,
    name,
    color,
    ammo,
    reserve,
    label,
    low: ammo <= size * 0.24 || !!cell?.vent,
    fill: remaining ? 1 - remaining / reload : ammo / size,
    heat: cell?.heat,
    charge: kind === 'flux' ? cell?.charge : 0,
  }
}
</script>

<template>
  <div class="paired" aria-label="Dual wield">
    <div
      v-for="hand in [readout(false), readout(true)]"
      :key="String(hand.left)"
      class="hand"
      :class="{ low: hand.low }"
      :aria-label="hand.left ? 'Offhand' : 'Main hand'"
      :style="{ '--tint': hand.color }"
    >
      <span class="trigger">{{ touch ? (hand.left ? 'L' : 'R') : trigger(hand.left) }}</span>
      <span class="title">{{ hand.label || hand.name }}</span>
      <strong>{{ hand.ammo }}</strong><span class="reserve">/ {{ hand.reserve }}</span>
      <div class="rail">
        <i :style="{ transform: 'scaleX(' + hand.fill + ')' }"></i>
        <i v-if="hand.heat" class="heat" :style="{ transform: 'scaleX(' + hand.heat + ')' }"></i>
        <i
          v-if="hand.charge"
          class="charging"
          :style="{ transform: 'scaleX(' + hand.charge + ')' }"
        ></i>
      </div>
    </div>
    <div v-if="!touch" class="backup">
      {{ key('reload') }} · Reload <span>{{ key('pair') }} · Stow</span>
    </div>
  </div>
</template>

<style scoped>
.paired {
  font: 700 clamp(14px, 1.15vw, 21px) var(--bold);
  color: #efffff;
  text-transform: uppercase;
  text-shadow: 0 1px 3px #001324;
  filter: drop-shadow(0 1px 4px #04182e);
}
.hand {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  column-gap: 0.35em;
  white-space: nowrap;
}
.trigger {
  padding: 0.12em 0.26em;
  color: #05192d;
  background: var(--tint);
  font-size: 0.85em;
  text-shadow: none;
  border-radius: 2px;
}
.title {
  text-align: left;
}
strong {
  font-size: 1.85em;
  line-height: 1.08;
}
.reserve {
  color: #d3faff;
  min-width: 1.65em;
}
.rail {
  grid-column: 1/-1;
  position: relative;
  height: 4px;
  background: #193644b3;
  margin-bottom: 0.28em;
}
.rail i {
  position: absolute;
  inset: 0;
  background: var(--tint);
  transform-origin: left;
}
.rail .heat {
  background: #ff803f;
  transform-origin: right;
}
.rail .charging {
  background: white;
  box-shadow: 0 0 6px var(--tint);
}
.backup {
  display: flex;
  justify-content: space-between;
}
@media (max-width: 740px), (pointer: coarse) {
  .paired {
    font-size: 11px;
  }
  .rail {
    height: 3px;
  }
}
</style>
