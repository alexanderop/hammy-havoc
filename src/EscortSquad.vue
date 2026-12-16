<script setup lang="ts">
import { computed } from 'vue'
import { Shield, Crosshair, Music, Sun, HeartPulse, ChevronsRight } from '@lucide/vue'
import { maxHealth, shieldLimit } from './vitals'
import type { Pilot } from './arena'
import { onPayload, type Escort } from './escort'
import { cartSignal } from './escortDisplay'
import { rail } from './maps/bloomworks/definition'
import RangerBadge from './RangerBadge.vue'

const props = defineProps<{ players: Pilot[]; me: Pilot; e: Escort }>()
const icons = { Tank: Shield, Damage: Crosshair, Support: Music }
const allies = computed(() => {
  const center = rail(props.e.distance)
  return props.players
    .filter((p) => p.id !== props.me.id && p.team === props.me.team)
    .map((p) => ({
      p,
      role: p.kit!.role,
      on: onPayload(p, center),
      vitality: p.dead ? 0 : (p.life + p.shield) / (maxHealth + shieldLimit(p)),
    }))
})
</script>
<template>
  <ul class="crew" aria-label="Squad status" :style="{ '--signal': cartSignal(e) }">
    <li
      v-for="{ p, role, on, vitality } in allies"
      :key="p.id"
      :class="{ out: p.dead, critical: vitality < 0.32 && !p.dead }"
    >
      <div class="portrait">
        <RangerBadge :skin="p.skin" />
        <component :is="icons[role]" :aria-label="role" class="role" />
      </div>
      <div class="readout">
        <div class="name">
          <b>{{ p.name }}</b>
          <strong v-if="p.dead">{{ Math.ceil(p.dead) }}s</strong>
          <strong v-else-if="p.kit?.ultimate" aria-label="Ultimate active">ULT</strong>
          <strong v-else-if="p.kit?.charge === 100" aria-label="Ultimate ready">100%</strong>
          <Sun v-else-if="on" aria-label="On cart" class="on-cart" />
          <HeartPulse v-else-if="p.kit?.healing" aria-label="Healing" />
          <ChevronsRight v-else-if="p.kit?.boost" aria-label="Speed boost" />
        </div>
        <div
          class="bar"
          role="meter"
          :aria-label="p.name + ' health and shield'"
          :aria-valuenow="Math.ceil(vitality * 100)"
        >
          <div :style="{ transform: 'scaleX(' + vitality + ')' }"></div>
        </div>
      </div>
    </li>
  </ul>
</template>
<style scoped>
.crew {
  position: absolute;
  bottom: calc(5% + var(--radar-size) + 2.3dvh);
  left: 3.4%;
  display: grid;
  gap: 0.32em;
  padding: 0;
  margin: 0;
  list-style: none;
  font: 700 clamp(13px, 1.2vw, 18px)/1 var(--bold);
  width: clamp(135px, 12.4vw, 210px);
}
li {
  display: flex;
  align-items: center;
  gap: 0.66em;
  padding: 0.24em 0.85em 0.26em 0.4em;
  border-left: 3px solid var(--tone);
  --tone: #6ff7ea;
  background: linear-gradient(102deg, #06162ff5, #081e37bb 80%, transparent);
  color: white;
}
.critical {
  --tone: #ff806d;
}
.out {
  --tone: #bcc8d7;
}
.out .portrait {
  filter: grayscale(1);
  opacity: 0.65;
}
.portrait {
  position: relative;
  display: grid;
  place-items: center;
}
.portrait :deep(.ranger-badge) {
  width: 2.24em;
  height: 2em;
}
.role {
  position: absolute;
  bottom: -0.1em;
  right: -0.4em;
  padding: 0.15em;
  background: #07172c;
  border-radius: 50%;
  color: var(--tone);
  width: 1.13em;
  height: 1.13em;
}
.readout {
  flex: 1;
  min-width: 0;
}
.name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.2em;
  height: 1.2em;
}
.name svg,
.name strong {
  color: var(--tone);
  width: 1.1em;
  height: 1.1em;
}
.name .on-cart {
  color: var(--signal);
}
.name b {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: 0.03em;
}
.bar {
  margin-top: 0.22em;
  background: #92adc05c;
  height: 0.34em;
  transform: skewX(-18deg);
  mask: repeating-linear-gradient(90deg, black 0 calc(20% - 1px), transparent calc(20% - 1px) 20%);
}
.bar div {
  transform-origin: left;
  background: var(--tone);
  height: 100%;
}
@media (pointer: coarse), (max-width: 740px) {
  .crew {
    top: max(13%, 44px);
    bottom: auto;
    left: 2%;
    font-size: 11px;
    width: clamp(78px, 17vw, 128px);
  }
  .portrait :deep(.ranger-badge) {
    display: none;
  }
  .role {
    position: static;
    background: none;
    padding: 0;
  }
  li {
    gap: 0.36em;
  }
}
@media (pointer: coarse) and (max-height: 490px) and (orientation: landscape),
  (max-width: 740px) and (orientation: landscape) {
  .crew {
    top: 44px;
    width: 10em;
    gap: 0.22em;
  }
  li {
    padding: 0.1em 0.3em;
  }
  .name {
    height: 1em;
  }
  .bar {
    height: 2px;
    margin-top: 0.12em;
  }
}
@media (max-width: 740px) and (orientation: landscape) {
  .crew {
    width: 8em;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  .crew {
    top: max(22%, 160px);
    width: 26vw;
  }
}
</style>
