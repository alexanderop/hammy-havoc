<script setup lang="ts">
import { computed, ref } from 'vue'
import { characters, characterNames } from './characters'
import { Trophy, Shirt } from '@lucide/vue'
import { difficulty } from '../catalog'
import PartyRoom from '../PartyRoom.vue'
import DriverBadge from './DriverBadge.vue'
import { goldenPaw, raceEvents } from './grandPrix'
import { chassis, gridSize, specs } from './simulation'
import { routes } from './trackOutlines'
import type { RaceLobby, parseAction } from './protocol'

const props = defineProps<{
  party: RaceLobby
  offline: boolean
  leader: (typeof raceEvents)[number]
}>()
const emit = defineEmits<{
  action: [action: ReturnType<typeof parseAction>]
  exit: []
  rename: [name: string]
}>()
const editor = ref<HTMLDialogElement>()
const mine = computed(() => props.party.members.find((m) => m.id === props.party.id)!)
const car = ref(mine.value.car)
const character = ref(mine.value.character)
function change() {
  car.value = mine.value.car
  character.value = mine.value.character
  editor.value?.showModal()
}
function apply() {
  emit('action', { car: car.value, character: character.value })
  editor.value?.close()
}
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
    @mode="$event !== 'race' && emit('action', { mode: $event })"
    @exit="$emit('exit')"
    @rename="$emit('rename', $event)"
  >
    <template #look>
      <button class="change-look" :disabled="offline" @click="change">
        <Shirt />Driver &amp; car
      </button>
      <dialog ref="editor" aria-label="Driver and car" @keydown.stop>
        <h3>Choose your driver</h3>
        <div class="choices">
          <button
            v-for="c in characters"
            :key="c"
            :aria-pressed="character === c"
            :aria-label="characterNames[c]"
            @click="character = c"
          >
            <DriverBadge :character="c" />{{ characterNames[c] }}
          </button>
        </div>
        <h3>Choose your ride</h3>
        <div class="choices">
          <button v-for="c in chassis" :key="c" :aria-pressed="car === c" @click="car = c">
            {{ specs[c].name }}
          </button>
        </div>
        <p>{{ specs[car].description }}</p>
        <div class="choices">
          <button @click="editor?.close()">Cancel</button>
          <button class="apply" :disabled="offline" @click="apply">Apply changes</button>
        </div>
      </dialog>
    </template>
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
.change-look {
  color: var(--ice);
}
dialog {
  margin: auto;
  width: min(490px, 96vw);
  max-width: 96vw;
  padding: 18px;
  border-radius: 14px;
  border: 1px solid #6ab3dc;
  background: #0b243e;
  color: white;
  font-size: 15px;
}
dialog::backdrop {
  background: #001125bf;
  backdrop-filter: blur(5px);
}
h3 {
  font: italic 900 24px var(--bold);
  margin: 8px 0;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.choices button {
  border: 1px solid #5084a9;
  border-radius: 6px;
  flex: 1;
  min-width: 78px;
  min-height: 44px;
  padding: 6px;
  background: #10395b;
  flex-direction: column;
  font-size: 14px;
}
.choices button[aria-pressed='true'] {
  border-color: var(--ice);
  background: #146385;
}
.choices button.apply {
  background: var(--yellow);
  color: var(--ink);
}
.choices :deep(.driver-badge) {
  width: 52px;
  height: 52px;
}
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
