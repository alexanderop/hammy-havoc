<script setup lang="ts">
import { Trophy } from '@lucide/vue'
import { tracks } from './tracks/registry'
import { goldenPaw } from './grandPrix'
defineProps<{ selection: string }>()
defineEmits<{ select: [id: string] }>()
const routes = tracks.map((t) => ({
  ...t,
  line: Array.from({ length: 160 }, (_, i) => {
    const p = t.pose((i * t.length) / 160).position
    return p.x + ',' + p.z
  }).join(' '),
}))
</script>
<template>
  <div role="group" aria-label="Race event" class="track-picker">
    <button
      class="prix"
      :aria-pressed="selection === goldenPaw.id"
      @click="$emit('select', goldenPaw.id)"
    >
      <Trophy /> Grand Prix <span>{{ goldenPaw.name }} · 4 races</span>
    </button>
    <button
      v-for="t in routes"
      :key="t.id"
      :class="t.theme"
      :aria-pressed="selection === t.id"
      @click="$emit('select', t.id)"
    >
      <svg :viewBox="t.bounds" aria-hidden="true">
        <polygon
          :points="t.line"
          stroke="currentColor"
          stroke-width="40"
          fill="none"
          stroke-linejoin="round"
        />
      </svg>
      <span>{{ t.name }}</span>
    </button>
  </div>
</template>
<style scoped>
.track-picker {
  position: absolute;
  left: 5%;
  bottom: 11%;
  width: min(52vw, 755rem);
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10rem;
}
.track-picker button {
  --accent: #bc95ff;
  flex-direction: row;
  position: relative;
  overflow: hidden;
  padding: 9rem 8rem;
  border: 2rem solid #ffffff47;
  border-radius: 14rem;
  background: linear-gradient(130deg, color-mix(in srgb, var(--accent) 26%, #101128), #0b0d27 85%);
  font: italic 800 21rem/1.1 var(--bold);
  text-transform: uppercase;
  box-shadow: 0 6rem 18rem #080c235e;
}
.track-picker button[aria-pressed='true'] {
  border-color: var(--gold);
  background: linear-gradient(130deg, #fff181, #ffbf1d);
  color: #171531;
}
button svg {
  width: 48rem;
  height: 47rem;
  color: var(--accent);
  filter: drop-shadow(0 3rem #14132688);
}
button[aria-pressed='true'] svg {
  color: #181536;
  filter: none;
}
button.meadow {
  --accent: #c8f666;
}
button.lake {
  --accent: #59f5ff;
}
button.forge {
  --accent: #ff8c56;
}
.track-picker .prix {
  grid-column: span 4;
  flex-direction: row;
  justify-content: start;
  padding: 12rem 22rem;
  font-size: 30rem;
  --accent: var(--gold);
}
.prix span {
  margin-left: auto;
  font: 800 18rem 'Nunito Sans';
  text-transform: none;
}
.prix svg {
  width: 30rem;
  height: 30rem;
}
@media (max-aspect-ratio: 7/6) {
  .track-picker {
    bottom: 51%;
    top: auto;
    width: 90vw;
    left: 5%;
    gap: 6rem;
  }
  .track-picker button {
    font-size: 20rem;
    padding: 8rem 2rem;
  }
  .track-picker button:not(.prix) svg {
    display: none;
  }
  .track-picker .prix {
    font-size: 24rem;
    padding: 8rem 15rem;
  }
}
</style>
