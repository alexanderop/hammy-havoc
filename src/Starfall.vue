<script setup lang="ts">
import { computed, defineAsyncComponent, ref, onUnmounted } from 'vue'
import { ArrowLeft, Check, Mail, Play, Orbit } from '@lucide/vue'
import { postcards } from './marigold/mission'
import { acts, chapters, story } from './voyage/chapters'
import { logbook, total, trimColors } from './voyage/save'
import { saved } from './savedSettings'
import { unlockAudio } from './audio'
const PortMarigold = defineAsyncComponent(() => import('./PortMarigold.vue'))
const Voyage = defineAsyncComponent(() => import('./Voyage.vue'))
const props = defineProps<{ start: number; sensitivity: number; music: boolean }>()
const emit = defineEmits<{ exit: [] }>()
const book = logbook()
const id = ref(props.start)
const key = ref(0)
const selected = ref(props.start || book.next())
const chapter = computed(() => story[selected.value - 1])
const paint = ref(book.paint())
const notes = computed(() => {
  const entry = chapter.value
  const cards = chapters[entry.id - 2]?.cards ?? postcards.map((p) => p.story)
  return cards.filter((_, i) => (progress.value[selected.value - 1].cards & (1 << i)) !== 0)
})
function entries() {
  return story.map((c) => ({
    ...book.entry(c.id),
    place: c.place,
    id: c.id,
    stage: c.id === 1 ? saved('marigoldStage') : book.entry(c.id).stage,
  }))
}
const progress = ref(entries())
const collected = computed(() => progress.value.reduce((sum, e) => sum + total(e.cards), 0))
const won = computed(() => progress.value.filter((e) => e.complete).length)
function select(index: number) {
  if (index) {
    unlockAudio()
  } else {
    progress.value = entries()
    selected.value = book.next()
  }
  id.value = index
}
function restart() {
  book.save(id.value, 0, 0, 0)
  key.value++
}
function tint(i: number) {
  paint.value = i
  book.choose(i)
}
function escape(e: KeyboardEvent) {
  if (e.code === 'Escape' && !id.value) emit('exit')
}
window.addEventListener('keydown', escape)
onUnmounted(() => window.removeEventListener('keydown', escape))
</script>
<template>
  <PortMarigold
    v-if="id === 1"
    :sensitivity="sensitivity"
    :music="music"
    @exit="emit('exit')"
    @select="select"
  />
  <Voyage
    v-else-if="id"
    :id="id"
    :key="id + '-' + key"
    :sensitivity="sensitivity"
    @exit="emit('exit')"
    @select="select"
    @restart="restart"
  />
  <main v-else class="atlas" :style="{ '--tint': trimColors[paint] }">
    <div class="wrap">
      <div class="top">
        <button @click="emit('exit')"><ArrowLeft /> Lobby</button>
        <span><Check /> {{ won }} / 12 &nbsp; <Mail /> {{ collected }} / 36</span>
      </div>
      <div class="spread">
        <section class="lead">
          <small><Orbit /> HAMMY HAVOC &nbsp; / &nbsp; STORY</small>
          <h1>STARFALL</h1>
          <p class="tag">Every world deserves a way home.</p>
          <div class="preview">
            <small
              >MISSION {{ String(selected).padStart(2, '0') }} &nbsp; / &nbsp;
              {{ chapter.place }}</small
            >
            <h2>{{ chapter.title }}</h2>
            <p>{{ chapter.intro }}</p>
            <button class="go" @click="select(selected)">
              <Play fill="currentColor" />{{
                progress[selected - 1].stage
                  ? 'Continue'
                  : progress[selected - 1].complete
                    ? 'Replay mission'
                    : 'Start mission'
              }}
            </button>
          </div>
          <details v-if="notes.length" :key="selected">
            <summary>Read postcards · {{ notes.length }} / 3</summary>
            <p v-for="note in notes" :key="note">{{ note }}</p>
          </details>
          <div class="paint">
            <button
              v-for="(color, i) in trimColors"
              :key="color"
              :style="{ background: color }"
              :disabled="collected < i * 6"
              :aria-pressed="i === paint"
              :aria-label="['Sunrise', 'Lagoon', 'Nebula', 'Coral'][i] + ' trim'"
              @click="tint(i)"
            >
              {{ collected < i * 6 ? i * 6 : '' }}
            </button>
            <span>Shuttle &amp; HUD colors<br />Collect postcards to unlock</span>
          </div>
        </section>
        <div class="list">
          <section v-for="(act, i) in acts" :key="act">
            <small>ACT {{ ['I', 'II', 'III', 'IV'][i] }} &nbsp;·&nbsp; {{ act }}</small>
            <button
              v-for="e in progress.slice(i * 3, i * 3 + 3)"
              :key="e.id"
              :aria-pressed="selected === e.id"
              @click="selected = e.id"
            >
              <b>{{ String(e.id).padStart(2, '0') }}</b><strong>{{ e.place }}</strong>
              <span v-if="e.cards"><Mail /> {{ total(e.cards) }}</span
              ><Check v-if="e.complete" /><Play v-else-if="e.stage" />
            </button>
          </section>
        </div>
      </div>
    </div>
  </main>
</template>
<style scoped>
details {
  margin-top: 1.6em;
  max-width: 28em;
}
summary {
  cursor: pointer;
  color: var(--tint);
}
.atlas {
  position: fixed;
  inset: 0;
  overflow: auto;
  background:
    linear-gradient(90deg, #051228de, #0b183fcf 43%, #060f27f5 75%),
    url('/art/veil.webp') center/cover,
    #08172c;
  font-size: clamp(14px, min(1.42vw, 2.1vh), 22px);
  color: #eaf8ff;
}
.wrap {
  width: min(90%, 80em);
  margin: auto;
  padding: 2.1em 0;
}
.top,
.top span,
.paint,
small,
.list button span {
  display: flex;
  align-items: center;
  gap: 0.55em;
}
.top {
  justify-content: space-between;
  margin-bottom: 1.55em;
}
.top button {
  background: #ffffff18;
  padding: 0.62em 1em;
  border-radius: 4em;
}
.top span {
  color: #d7f0ff;
}
.spread {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  align-items: center;
  gap: 7%;
}
small {
  font: 800 0.9em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.18em;
  color: var(--tint);
}
h1 {
  font: italic 900 clamp(4em, 8vw, 7.2em)/0.96 var(--bold);
  margin: 0.12em 0 0.04em -0.025em;
  letter-spacing: -0.03em;
  color: #fff;
  text-shadow: 0 0.04em #408fa4;
}
p {
  font-weight: 600;
  line-height: 1.5;
  color: #d4dfef;
}
.tag {
  font-style: italic;
  margin: 0 0 2.5em;
}
.preview {
  border-left: 3px solid var(--tint);
  padding-left: 1.3em;
}
h2 {
  font: 800 2.4em/1.05 var(--bold);
  margin: 0.28em 0;
}
.preview p {
  max-width: 28em;
  min-height: 4.5em;
  margin: 0.75em 0 1.3em;
}
.go {
  color: #08172c;
  background: var(--tint);
  padding: 0.8em 1.6em;
  border-radius: 0.5em;
  box-shadow: 0 0.32em #03081354;
}
.paint {
  margin-top: 2.3em;
}
.paint button {
  height: 2em;
  width: 2em;
  border-radius: 50%;
  font-size: 0.87em;
  color: #06122b;
}
.paint button[aria-pressed='true'] {
  outline: 2px solid white;
  outline-offset: 3px;
}
.paint button:disabled {
  opacity: 0.55;
  cursor: default;
}
.paint span {
  font-size: 0.75em;
  color: #bed8e5;
  margin-left: 0.5em;
}
.list {
  display: grid;
  gap: 1em;
}
.list small {
  margin-bottom: 0.28em;
  color: #7aebef;
}
.list button {
  width: 100%;
  border-bottom: 1px solid #c5eeff2a;
  border-left: 3px solid transparent;
  justify-content: start;
  padding: 0.42em 0.86em;
  text-align: left;
  background: #acd8ff09;
  transition: background 0.18s;
}
.list button:hover {
  background: #76cff023;
}
.list button[aria-pressed='true'] {
  background: linear-gradient(90deg, #ffffff26, #ffffff0a);
  border-left-color: var(--tint);
  color: var(--tint);
}
.list b {
  font: 700 0.88em var(--bold);
  opacity: 0.69;
  width: 2em;
}
.list strong {
  font: 700 1.22em var(--bold);
  flex: 1;
}
.list button span,
.list button svg {
  font-size: 0.81em;
  color: #a6e9ff;
}
@media (max-width: 720px) {
  .spread {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2em;
  }
  .tag {
    margin-bottom: 1.3em;
  }
  .preview p {
    min-height: 0;
  }
  .wrap {
    padding-top: 1em;
  }
  .paint {
    margin-top: 1.4em;
  }
  .list button {
    min-height: 3em;
  }
  .list {
    padding-bottom: 5em;
  }
  .preview .go {
    position: fixed;
    bottom: 1.2em;
    left: 5%;
    width: 90%;
    z-index: 3;
  }
}
</style>
