<script setup lang="ts">
import { useArenaControls } from './useArenaControls'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  PawPrint,
  RotateCcw,
  Trophy,
} from '@lucide/vue'
import type { academyMarker } from './academyMarker'
import { earnedKey, missions, type Course, type Mission } from './academy'
import { rangerLook } from './catalog'
import RangerBadge from './RangerBadge.vue'

const { hint } = useArenaControls()
const props = defineProps<{
  course: Course
  index: number
  task: Course['current']
  mark: ReturnType<ReturnType<typeof academyMarker>>
  touch: boolean
  paused: boolean
  score: number
}>()
defineEmits<{ resume: []; train: [mission: Mission]; exit: [] }>()
const mission = props.course.mission
const number = missions.indexOf(mission) + 1
const order = [...missions.slice(number), ...missions.slice(0, number - 1)]
const next = order.find((m) => localStorage.getItem(earnedKey(m)) !== 'yes')
</script>
<template>
  <div v-if="paused" class="veil">
    <section
      class="panel modal result"
      role="dialog"
      aria-modal="true"
      :aria-label="course.complete ? 'Mission complete' : 'Mission paused'"
    >
      <template v-if="course.complete">
        <div class="prize"><Award v-if="next" /><Trophy v-else /></div>
        <span>{{ next ? 'Patch earned' : 'All patches earned' }}</span>
        <h2>{{ next ? mission.title : 'Ranger graduate!' }}</h2>
      </template>
      <template v-else>
        <span>Training paused · {{ number }} / {{ missions.length }}</span>
        <h2>{{ mission.title }}</h2>
        <div
          v-for="(step, i) in course.tasks"
          :key="step.title"
          class="step"
          :class="{ active: i === index }"
        >
          <Check v-if="i < index" /><ArrowRight v-else-if="i === index" /><span v-else>{{
            i + 1
          }}</span
          >{{ step.title }}
        </div>
      </template>
      <slot />
      <p>{{ mission.tip }}</p>
      <button v-if="!course.complete" class="cta" @click="$emit('resume')">Resume</button>
      <button v-else-if="next" class="cta" @click="$emit('train', next)">
        Next · {{ next.title }} <ArrowRight />
      </button>
      <button v-else class="cta" @click="$emit('exit')">View all patches</button>
      <div class="links">
        <button v-if="!course.complete || next" @click="$emit('exit')">
          <ArrowLeft />Missions
        </button>
        <button @click="$emit('train', mission)"><RotateCcw />Retry</button>
        <button v-if="!course.complete && next" @click="$emit('train', next)">
          Skip <ArrowRight />
        </button>
      </div>
    </section>
  </div>
  <template v-else-if="task">
    <div v-if="mark" class="beacon" :style="{ left: mark.x + '%', top: mark.y + '%' }">
      <ChevronLeft v-if="mark.edge < 0" /><PawPrint fill="currentColor" />{{ mark.label }} ·
      {{ mark.distance }} m<ChevronRight v-if="mark.edge > 0" />
    </div>
    <aside class="coach" aria-label="Tutorial" role="status">
      <div class="chapter">
        <RangerBadge :skin="rangerLook(4, 5)" />{{ mission.title }}
        <span>{{ index + 1 }} / {{ course.tasks.length }}</span>
      </div>
      <div :key="task.title" class="instruction">
        <b
          >{{ task.title }}
          <template v-if="mission.id === 'zone' && index"
            >· {{ Math.floor(score) }} / 3</template
          ></b
        >
        {{ touch ? task.touch : hint(task.desktop) }}
      </div>
      <small :key="index" class="help">{{
        touch ? 'Tap pause for tips or a retry.' : 'Press Esc for tips or a retry.'
      }}</small>
      <div class="progress">
        <i
          v-for="n in course.tasks.length"
          :key="n"
          :class="{ past: n <= index, current: n === index + 1 }"
        />
      </div>
    </aside>
  </template>
</template>
<style scoped>
.coach,
.beacon {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  font:
    800 clamp(13px, 1vw, 17px)/1.3 'Nunito Sans',
    sans-serif;
  background: linear-gradient(112deg, #052438f7, #04162dee);
  border: 1px solid #a6efff77;
  border-radius: 10px;
  box-shadow: 0 4px 12px #02142340;
}
.coach {
  left: 2%;
  top: 3%;
  width: clamp(245px, 28vw, 390px);
  padding: 0.7em 1em 0.9em;
}
.chapter,
.beacon,
.step,
.links {
  display: flex;
  align-items: center;
  gap: 0.45em;
}
.chapter {
  font: 700 1.06em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ice);
}
.chapter span {
  margin-left: auto;
  color: white;
}
.chapter svg {
  width: 2.55em;
  height: 2.2em;
  transform: rotate(-9deg);
}
.instruction b {
  display: block;
  font: normal 1.5em/1.05 var(--round);
  color: #ffdc54;
  margin: 0.25em 0;
}
.help {
  display: block;
  color: #bcdfea;
  font-size: 0.94em;
  animation: reveal 0.15s 14s backwards;
}
@keyframes reveal {
  from {
    opacity: 0;
    max-height: 0;
    overflow: hidden;
  }
}
.progress {
  display: flex;
  gap: 4px;
  margin-top: 0.7em;
}
.progress i {
  height: 4px;
  background: #385471;
  flex: 1;
  border-radius: 4px;
}
.progress .current {
  background: var(--yellow);
}
.progress .past {
  background: #55f9bb;
}
.beacon {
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
.result {
  text-align: center;
  width: min(440px, 93vw);
  padding: clamp(18px, 3vw, 32px);
  font:
    800 clamp(14px, 1.05vw, 17px)/1.4 'Nunito Sans',
    sans-serif;
}
.result > span {
  color: var(--ice);
  font: 700 1.15em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.13em;
}
.result h2 {
  margin: 0.2em 0 0.45em;
  font-size: 2.5em;
}
.prize {
  margin: auto auto 0.6em;
  width: 5.5em;
  height: 5.5em;
  display: grid;
  place-items: center;
  background: linear-gradient(#fffaa0, #ffad23);
  color: #492e08;
  border: 4px solid #fff3a6;
  box-shadow:
    0 4px #ce6908,
    0 0 42px #ffc83266;
  border-radius: 50%;
}
.prize svg {
  width: 58%;
  height: 58%;
}
.result p {
  margin: 1em 0;
  color: #d4e5f7;
}
.step {
  padding: 0.25em 0.6em;
  text-align: left;
  color: #c0d8ef;
}
.step svg,
.step span {
  width: 1.2em;
  text-align: center;
}
.step svg {
  color: #58ffca;
}
.step.active {
  color: var(--yellow);
  background: #103850;
  border-radius: 6px;
}
.result .cta {
  font-size: 1.65em;
  min-height: 2.2em;
  height: auto;
  padding: 0.45em;
}
.links {
  margin-top: 1.2em;
  justify-content: space-evenly;
}
.links button {
  min-height: 38px;
  gap: 0.3em;
}
.links svg {
  width: 1em;
  color: var(--ice);
}
@media (max-width: 820px) {
  .coach {
    font-size: 12px;
    width: 232px;
    padding: 0.55em 0.75em;
    top: 10%;
  }
  .instruction b {
    font-size: 1.35em;
  }
  .chapter svg {
    display: none;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  .coach {
    left: 5%;
    top: max(66px, 10%);
    width: 90%;
    font-size: 14px;
  }
  .chapter svg {
    display: block;
  }
}
@media (max-height: 480px) and (orientation: landscape) {
  .coach {
    top: 2%;
    font-size: 12px;
    max-width: 31vw;
  }
  .chapter svg,
  .progress {
    display: none;
  }
  .chapter {
    font-size: 1em;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .instruction,
  .prize {
    animation: pop-in 0.26s ease-out;
  }
  @keyframes pop-in {
    from {
      opacity: 0;
      transform: translateY(4px) scale(0.96);
    }
  }
}
</style>
