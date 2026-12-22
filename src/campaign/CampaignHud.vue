<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, Crosshair, RotateCcw, Trophy } from '@lucide/vue'
import type { State } from '../arena'
import type { academyMarker } from '../academyMarker'
import RangerBadge from '../RangerBadge.vue'
import { character } from './cast'
import { currentObjective } from './mission'
import ProvingPanel from './ProvingPanel.vue'

const props = defineProps<{
  state: State
  mark: ReturnType<ReturnType<typeof academyMarker>>
  paused: boolean
  done: boolean
  next?: string | undefined
}>()
const emit = defineEmits<{ resume: []; retry: []; exit: []; next: []; travel: [index: number] }>()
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
// Add &test to the address to jump through a mission from its pause menu.
const testing = new URLSearchParams(location.search).has('test')
function skip() {
  campaign.value.orders.skip = true
  emit('resume')
}
const speaker = computed(() => {
  const speech = campaign.value.speech
  return speech && { ...character(speech.line.who), text: speech.line.text }
})
const foe = computed(() => {
  if (currentObjective(campaign.value)?.kind !== 'boss') return undefined
  const p = props.state.players.find(({ alien, dead }) => alien?.boss && !alien.waiting && !dead)
  if (!p?.alien) return undefined
  const { life, shield } = p.alien
  return { name: p.name, life: (100 * p.life) / life, shield: (100 * p.shield) / shield }
})
/** Seconds left to hold out. */
const clock = computed(() => {
  const goal = currentObjective(campaign.value)
  return goal?.kind === 'hold' ? Math.ceil(Math.max(0, goal.seconds - campaign.value.age)) : 0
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
      <button v-if="testing && !done && !campaign.mission.stations" class="join" @click="skip">
        Skip objective
      </button>
      <button v-if="!done" class="cta" @click="$emit('resume')">Resume</button>
      <button v-else-if="next" class="cta" @click="$emit('next')">Next: {{ next }}</button>
      <button v-else class="cta" @click="$emit('retry')"><RotateCcw />Play again</button>
      <div class="links">
        <button v-if="!done || next" @click="$emit('retry')">
          <RotateCcw />{{ done ? 'Play again' : 'Restart mission' }}
        </button>
        <button @click="$emit('exit')">All missions</button>
      </div>
    </section>
  </div>
  <template v-else-if="objective">
    <div v-if="speaker" :key="speaker.text" class="speech" :style="{ '--voice': speaker.color }">
      <RangerBadge v-if="speaker.skin !== undefined" :skin="speaker.skin" />
      <i v-else aria-hidden="true">{{ speaker.name[0] }}</i>
      <p aria-live="polite">
        <b>{{ speaker.name }}</b>{{ speaker.text }}
      </p>
    </div>
    <div v-if="mark" class="beacon" :style="{ left: mark.x + '%', top: mark.y + '%' }">
      <ChevronLeft v-if="mark.edge < 0" />{{ mark.label }} · {{ mark.distance }} m<ChevronRight
        v-if="mark.edge > 0"
      />
    </div>
    <div v-if="campaign.mission.place && campaign.elapsed < 5" class="opening">
      <b>{{ campaign.mission.title }}</b>{{ campaign.mission.place }}
    </div>
    <div
      v-if="foe"
      class="foe"
      role="meter"
      :aria-label="foe.name"
      :aria-valuenow="Math.round(foe.life)"
    >
      <b>{{ foe.name }}</b>
      <i class="guard" :style="{ width: foe.shield + '%' }"></i>
      <span><i :style="{ width: foe.life + '%' }"></i></span>
    </div>
    <aside class="orders" aria-label="Objective" role="status">
      <span class="kicker"><Crosshair />{{ campaign.mission.title }}</span>
      <b :key="objective.title">{{ objective.title }}</b>
      {{ objective.hint }}
      <output v-if="clock" aria-label="Seconds left">{{ clock }}</output>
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
.orders output {
  display: block;
  margin-top: 0.15em;
  color: #fff;
  font: normal 2.2em/1 var(--round);
  font-variant-numeric: tabular-nums;
}
.opening {
  position: absolute;
  z-index: 3;
  inset: 30% 0 auto;
  color: #dff6ff;
  text-align: center;
  font: 700 clamp(15px, 1.6vw, 25px) var(--bold);
  letter-spacing: 0.16em;
  text-shadow: 0 2px 12px #000c;
  text-transform: uppercase;
  pointer-events: none;
  animation: title-card 5s both;
}
.opening b {
  display: block;
  color: #ffdc54;
  font: normal clamp(44px, 7vw, 112px) / 1 var(--round);
  letter-spacing: 0.01em;
}
@keyframes title-card {
  0%,
  100% {
    opacity: 0;
  }
  14%,
  78% {
    opacity: 1;
  }
}
.foe {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 13%;
  width: min(460px, 44vw);
  translate: -50%;
  pointer-events: none;
}
.foe b {
  display: block;
  margin-bottom: 4px;
  color: #ff9bd0;
  font: normal clamp(18px, 1.9vw, 30px) / 1 var(--round);
  text-align: center;
  text-shadow: 0 2px 8px #000b;
}
.foe i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(#ff8a5c, #e0342f);
}
.foe .guard {
  height: 5px;
  margin: 0 auto 3px;
  border-radius: 4px;
  background: #63e4ff;
}
.foe span {
  display: block;
  height: 13px;
  border: 2px solid #1a0b22;
  border-radius: 7px;
  background: #1a0b22cc;
}
.speech {
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 22%;
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: max-content;
  max-width: min(560px, 62vw);
  translate: -50%;
  padding: 0.6em 1.1em 0.65em 0.7em;
  border: 1px solid color-mix(in srgb, var(--voice) 70%, transparent);
  border-radius: 14px;
  background: linear-gradient(112deg, #052438ee, #04162de6);
  font:
    700 clamp(14px, 1.2vw, 19px)/1.3 'Nunito Sans',
    sans-serif;
  pointer-events: none;
  animation: tune-in 0.2s ease-out;
}
.speech p {
  margin: 0;
  color: #f1fbff;
}
.speech b {
  display: block;
  color: var(--voice);
  font: normal 1.05em var(--round);
}
.speech svg {
  flex: none;
  width: 3.2em;
}
.speech i {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.4em;
  height: 2.4em;
  border-radius: 50%;
  background: var(--voice);
  color: #0a1c2c;
  font: normal 1.2em var(--round);
}
@keyframes tune-in {
  from {
    opacity: 0;
    translate: -50% 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .speech {
    animation: none;
  }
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
