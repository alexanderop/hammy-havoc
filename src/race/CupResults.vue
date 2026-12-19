<script setup lang="ts">
import { computed } from 'vue'
import { Trophy, Flag } from '@lucide/vue'
import PartyReturn from '../PartyReturn.vue'
import DriverBadge from './DriverBadge.vue'
import { goldenPaw, cupOrder } from './grandPrix'
import { course } from './tracks/registry'
import { clock, standings, type Race } from './simulation'
const props = defineProps<{
  state: Race
  id: number
  host: boolean
  rematch: boolean
  replay: boolean
  newBest: boolean
}>()
defineEmits<{ replay: []; next: []; exit: []; restart: [] }>()
const order = computed(() => standings(props.state))
const board = computed(() => cupOrder(props.state))
const finish = computed(() => props.state.drivers[props.id].finish)
const cup = computed(() => props.state.cup)
const next = computed(() => goldenPaw.tracks[(cup.value?.round ?? 0) + 1])
</script>
<template>
  <div v-if="cup" class="race-cover results cup-results">
    <div class="finish-flag" aria-hidden="true">{{ next ? 'Finish!' : 'Finale!' }}</div>
    <section class="race-panel">
      <small>{{ goldenPaw.name }} · {{ cup.round + 1 }} / {{ goldenPaw.tracks.length }}</small>
      <h2>{{ cup.awarded && !next ? 'Cup podium' : course(state.track).name }}</h2>
      <div v-if="cup.awarded && !next" class="podium">
        <div v-for="rank in [1, 0, 2]" :key="rank" :class="'rank-' + rank">
          <Trophy v-if="rank === 0" /><span>{{ board[rank].name }}</span
          ><b>{{ rank + 1 }}</b>
        </div>
      </div>
      <p v-if="!cup.awarded">Waiting for the other drivers…</p>
      <p v-else>
        {{ finish?.by === 'bot' ? 'Bot finish' : newBest ? 'Personal best' : 'Your race' }}
        · {{ finish ? clock(finish.time) : 'Time limit' }} · +{{
          goldenPaw.points[order.findIndex((p) => p.id === id)]
        }}
        {{ order.at(-1)?.id === id ? 'pt' : 'pts' }}
      </p>
      <div
        v-for="(q, index) in cup.awarded ? board : order"
        :key="q.id"
        class="grid-row"
        :class="{ you: q.id === id }"
      >
        <span>{{ index + 1 }} <DriverBadge :character="q.character" /> {{ q.name }}</span>
        <span>{{
          cup.awarded
            ? '+' + goldenPaw.points[order.indexOf(q)]
            : q.finish
              ? clock(q.finish.time)
              : 'Racing'
        }}</span>
        <b>{{ cup.points[q.id] }} pts</b>
      </div>
      <button v-if="replay" class="secondary" @click="$emit('replay')">Watch finish</button>
      <template v-if="cup.awarded && next">
        <button v-if="host" class="race-primary" @click="$emit('next')">
          <Flag />Next · {{ course(next).name }}
        </button>
        <p v-else>Waiting for the host · {{ course(next).name }}</p>
      </template>
      <PartyReturn v-if="rematch" race @back="$emit('restart')" />
      <button
        v-else-if="host && cup.awarded && !next"
        class="race-primary"
        @click="$emit('restart')"
      >
        Race cup again
      </button>
      <button v-if="!rematch" class="secondary" @click="$emit('exit')">Return to garage</button>
    </section>
  </div>
</template>
<style scoped>
.podium {
  display: flex;
  align-items: end;
  justify-content: center;
  gap: 6rem;
  margin-top: 8rem;
}
.podium div {
  color: #c6d9fc;
  display: grid;
  justify-items: center;
  width: 31%;
  font: 800 23rem var(--bold);
  animation: rise 0.6s 1.3s both;
}
.podium .rank-0 {
  color: var(--gold);
}
.podium .rank-2 {
  color: #ffa36f;
}
.podium b {
  display: block;
  width: 100%;
  margin-top: 5rem;
  background: currentColor;
  border-radius: 8rem 8rem 0 0;
  text-shadow: 0 0 #161537;
  font: italic 900 39rem var(--bold);
  -webkit-text-fill-color: #141036;
}
.rank-0 b {
  height: 79rem;
}
.rank-1 b {
  height: 63rem;
}
.podium span {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@keyframes rise {
  from {
    transform: translateY(25rem);
    opacity: 0;
  }
}
</style>
