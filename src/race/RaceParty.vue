<script setup lang="ts">
import { computed } from 'vue'
import { Trophy } from '@lucide/vue'
import { difficulty } from '../catalog'
import PartyRoom from '../PartyRoom.vue'
import DriverBadge from './DriverBadge.vue'
import { goldenPaw, raceEvents } from './grandPrix'
import { gridSize, specs } from './simulation'
import { routes } from './trackOutlines'
import type { RaceLobby, parseAction } from './protocol'

const props = defineProps<{
  party: RaceLobby
  offline: boolean
  leader: (typeof raceEvents)[number]
}>()
defineEmits<{
  action: [action: ReturnType<typeof parseAction>]
  exit: []
  rename: [name: string]
}>()
const route = computed(() => routes.find((t) => t.id === props.leader.id))
const subtitle = computed(() =>
  route.value
    ? '3 laps · ' + (route.value.length / 1000).toFixed(2) + ' km'
    : 'Grand Prix · ' + goldenPaw.tracks.length + ' races',
)
</script>
<template>
  <PartyRoom
    race
    :room="party.room"
    :id="party.id"
    :party="{ ...party, players: gridSize }"
    :rematch="party.rematch"
    :offline="offline"
    :choices="raceEvents"
    :leader="leader.name"
    :subtitle="subtitle"
    :description="'Slipstream · ' + difficulty[party.level] + ' rivals'"
    @action="$emit('action', $event)"
    @exit="$emit('exit')"
    @rename="$emit('rename', $event)"
  >
    <template #art>
      <svg v-if="route" class="route" :viewBox="route.bounds" aria-hidden="true">
        <polygon
          :points="route.line"
          fill="none"
          stroke="currentColor"
          stroke-width="40"
          stroke-linejoin="round"
        />
      </svg>
      <Trophy v-else class="route trophy" aria-hidden="true" />
    </template>
    <template #badge="{ position }">
      <DriverBadge :character="party.members[position].character" />
    </template>
    <template #identity="{ member, position }">
      <span
        >{{ specs[party.members[position].car].name }} · {{ raceEvents[member.vote].name }}</span
      >
    </template>
  </PartyRoom>
</template>
<style scoped>
.route {
  position: absolute;
  right: 4%;
  top: 5%;
  height: 73%;
  width: 46%;
  rotate: -12deg;
  color: #65f9ff;
  filter: drop-shadow(0 4px 8px #61e6ff55);
  z-index: -2;
}
.trophy {
  color: #ffdd5b;
  stroke-width: 1.75;
}
</style>
