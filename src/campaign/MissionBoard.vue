<script setup lang="ts">
import { ArrowLeft, Check, FlaskConical, PencilRuler, Play, Ruler, Target } from '@lucide/vue'
import type { Mission } from './mission'

defineProps<{ missions: readonly Mission[]; finished: readonly string[] }>()
defineEmits<{ play: [id: string]; exit: [] }>()
const art = (mission: Mission) =>
  'url(' + new URL('art/' + mission.arena.preview, document.baseURI).href + ')'
</script>
<template>
  <main class="board">
    <div class="top">
      <button aria-label="Back to lobby" @click="$emit('exit')"><ArrowLeft /></button>
      <h1>Campaign</h1>
      <span>Early preview · {{ finished.length }} finished</span>
    </div>
    <ol>
      <li v-for="mission in missions" :key="mission.id">
        <button class="card" @click="$emit('play', mission.id)">
          <span class="art" :style="{ backgroundImage: art(mission) }">
            <b>{{ mission.chapter ?? '–' }}</b>
            <em v-if="finished.includes(mission.id)"><Check />Done</em>
          </span>
          <strong>{{ mission.title }}</strong>
          <span class="brief">{{ mission.brief }}</span>
          <span class="go"><Play fill="currentColor" />Play</span>
        </button>
      </li>
    </ol>
    <section aria-label="Workbench">
      <h2>Workbench</h2>
      <button @click="$emit('play', 'workshop')">
        <PencilRuler /><b>Mission Workshop</b>Draw a map and play it
      </button>
      <button @click="$emit('play', 'proving-grounds')">
        <Target /><b>Proving Grounds</b>Fight one kind of alien at a time
      </button>
      <button @click="$emit('play', 'movement-zoo')">
        <Ruler /><b>Movement Zoo</b>Every jump, gap and cover size
      </button>
      <button @click="$emit('play', 'lab')">
        <FlaskConical /><b>Alien Lab</b>Watch every move up close
      </button>
    </section>
  </main>
</template>
<style scoped>
.board {
  position: fixed;
  inset: 0;
  overflow: auto;
  padding: clamp(16px, 3vw, 44px);
  background: radial-gradient(circle at 70% 0, #1b4a6b, #06182b 62%);
  color: #dff5ff;
  font:
    700 15px/1.4 'Nunito Sans',
    sans-serif;
}
.top {
  display: flex;
  align-items: center;
  gap: 14px;
}
.top button {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border: 1px solid #a6efff44;
  border-radius: 10px;
  background: #123a54;
}
.top span {
  margin-left: auto;
  opacity: 0.75;
}
h1 {
  margin: 0;
  color: #ffdc54;
  font: normal clamp(28px, 4vw, 46px) var(--round);
}
h2 {
  width: 100%;
  margin: 0;
  color: var(--ice);
  font: 700 17px var(--bold);
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
ol {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 18px;
  margin: 24px 0 34px;
  padding: 0;
  list-style: none;
}
button {
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  width: 100%;
  height: 100%;
  padding: 0 0 16px;
  overflow: hidden;
  border: 1px solid #a6efff44;
  border-radius: 16px;
  background: #0b2a40;
  text-align: left;
}
.card:hover,
.card:focus-visible {
  border-color: #ffdc54;
}
.card > :not(.art) {
  margin: 0 16px;
}
.art {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 128px;
  padding: 8px 14px;
  background-position: center;
  background-size: cover;
}
.art b {
  font: normal 46px/1 var(--round);
  text-shadow: 0 2px 8px #001a;
}
.art em {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 99px;
  background: #62ffbd;
  color: #06281d;
  font-style: normal;
}
.art svg,
.go svg {
  width: 16px;
}
.card strong {
  color: #ffdc54;
  font: normal 24px var(--round);
}
.brief {
  flex: 1;
}
.go {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #7fe9ff;
}
section {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
section button {
  display: grid;
  flex: 1 1 220px;
  grid-template-columns: auto 1fr;
  gap: 0 12px;
  align-items: center;
  padding: 14px 16px;
  border: 1px solid #a6efff33;
  border-radius: 12px;
  background: #0c2438;
  text-align: left;
}
section button:hover {
  background: #15405c;
}
section b {
  color: #fff;
}
section svg {
  grid-row: span 2;
}
</style>
