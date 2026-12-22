<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, Crosshair, RotateCcw, Trophy } from '@lucide/vue'
import type { State } from '../arena'
import type { academyMarker } from '../academyMarker'
import { currentObjective } from './mission'
import ProvingPanel from './ProvingPanel.vue'

const props = defineProps<{
  state: State
  mark: ReturnType<ReturnType<typeof academyMarker>>
  paused: boolean
  done: boolean
}>()
defineEmits<{ resume: []; retry: []; exit: []; travel: [index: number] }>()
const campaign = computed(() => props.state.campaign!)
const objective = computed(() => {
  const { mission, station } = campaign.value
  if (!mission.stations) return currentObjective(campaign.value)
  return (
    mission.stations[station] ?? {
      title: 'Pick a gate',
      hint: 'Every bay tests one kind of alien. Leave a bay and it resets. Pause for test tools.',
    }
  )
})
const time = computed(() => {
  const seconds = Math.floor(campaign.value.elapsed)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
})
</script>
<template>
  <div v-if="paused || done" class="veil">
    <section
      class="panel modal"
      role="dialog"
      aria-modal="true"
      :aria-label="done ? 'Mission complete' : 'Mission paused'"
    >
      <Trophy v-if="done" class="prize" />
      <span class="kicker">{{ campaign.mission.title }}</span>
      <h2>{{ done ? 'Mission complete' : 'Paused' }}</h2>
      <p v-if="done">
        {{ time }} · {{ state.players[0].kos }} aliens downed · {{ campaign.falls }}
        {{ campaign.falls === 1 ? 'retry' : 'retries' }}
      </p>
      <p v-else>{{ objective?.hint }}</p>
      <ProvingPanel
        v-if="campaign.mission.stations"
        :campaign="campaign"
        :stations="campaign.mission.stations"
        @travel="$emit('travel', $event)"
      />
      <slot v-if="!done" />
      <button v-if="!done" class="cta" @click="$emit('resume')">Resume</button>
      <button v-else class="cta" @click="$emit('retry')"><RotateCcw />Play again</button>
      <div class="links">
        <button v-if="!done" @click="$emit('retry')"><RotateCcw />Restart mission</button>
        <button @click="$emit('exit')">Back to lobby</button>
      </div>
    </section>
  </div>
  <template v-else-if="objective">
    <div v-if="mark" class="beacon" :style="{ left: mark.x + '%', top: mark.y + '%' }">
      <ChevronLeft v-if="mark.edge < 0" />{{ mark.label }} · {{ mark.distance }} m<ChevronRight
        v-if="mark.edge > 0"
      />
    </div>
    <aside class="orders" aria-label="Objective" role="status">
      <span class="kicker"><Crosshair />{{ campaign.mission.title }}</span>
      <b :key="objective.title">{{ objective.title }}</b>
      {{ objective.hint }}
    </aside>
  </template>
</template>
<style scoped>
.orders,
.beacon {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(112deg, #052438f7, #04162dee);
  border: 1px solid #a6efff77;
  border-radius: 10px;
  box-shadow: 0 4px 12px #02142340;
}
.orders {
  left: calc(2% + 58px);
  top: 3%;
  width: clamp(230px, 25vw, 350px);
  padding: 0.7em 1em 0.9em;
  font:
    800 clamp(13px, 1vw, 17px)/1.3 'Nunito Sans',
    sans-serif;
}
.orders b {
  display: block;
  font: normal 1.5em/1.05 var(--round);
  color: #ffdc54;
  margin: 0.25em 0;
}
.kicker {
  display: flex;
  align-items: center;
  gap: 0.4em;
  font: 700 1.06em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ice);
}
.kicker svg {
  width: 1.1em;
  height: 1.1em;
}
.beacon {
  display: flex;
  align-items: center;
  translate: -50% -100%;
  white-space: nowrap;
  padding: 0.32em 0.6em;
  border-color: #ffc92e;
  color: #ffe471;
  font: 700 clamp(13px, 1.15vw, 19px) var(--bold);
  text-transform: uppercase;
}
.beacon svg {
  width: 1em;
}
.modal {
  text-align: center;
  width: min(440px, 93vw);
  padding: clamp(18px, 3vw, 32px);
}
.modal .kicker {
  justify-content: center;
}
.modal h2 {
  margin: 0.2em 0 0.45em;
  font-size: 2.4em;
}
.prize {
  width: 3.4em;
  height: 3.4em;
  color: #ffc92e;
}
.links {
  display: flex;
  justify-content: center;
  gap: 1.2em;
  margin-top: 1em;
}
.links button {
  display: flex;
  align-items: center;
  gap: 0.35em;
  min-height: 44px;
}
.links svg {
  width: 1.1em;
}
</style>
