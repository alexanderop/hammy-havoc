<script setup lang="ts">
import { ref } from 'vue'
import { MapPin, RotateCcw } from '@lucide/vue'
import type { Campaign, Station } from './mission'

// The orders object is shared with the running simulation, so a change here
// takes effect on the next tick after resuming.
const props = defineProps<{ campaign: Campaign; stations: readonly Station[] }>()
const emit = defineEmits<{ travel: [index: number] }>()
const { orders } = props.campaign
const safe = ref(orders.safe)
const freeze = ref(orders.freeze)
const thoughts = ref(orders.thoughts)
const reset = ref(false)
function apply() {
  orders.safe = safe.value
  orders.freeze = freeze.value
  orders.thoughts = thoughts.value
}
function resetAll() {
  orders.revive.push(...props.stations.map((station) => station.squad))
  reset.value = true
}
</script>
<template>
  <div class="proving">
    <fieldset>
      <legend>Go to</legend>
      <button
        v-for="(station, index) in stations"
        :key="station.title"
        :class="{ here: campaign.station === index }"
        @click="emit('travel', index)"
      >
        <MapPin />{{ station.title }}
      </button>
    </fieldset>
    <fieldset @change="apply">
      <legend>Test tools</legend>
      <label><input v-model="safe" type="checkbox" />I can’t be hurt</label>
      <label><input v-model="freeze" type="checkbox" />Freeze aliens</label>
      <label><input v-model="thoughts" type="checkbox" />Show what aliens are thinking</label>
      <button :disabled="reset" @click="resetAll">
        <RotateCcw />{{ reset ? 'All bays reset' : 'Reset every bay' }}
      </button>
    </fieldset>
  </div>
</template>
<style scoped>
.proving {
  display: grid;
  gap: 0.8em;
  margin-bottom: 1em;
  text-align: left;
}
fieldset {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  border: 1px solid #6fb8d966;
  border-radius: 8px;
  padding: 0.6em;
}
legend {
  padding: 0 0.4em;
  color: var(--ice);
}
fieldset + fieldset {
  grid-template-columns: 1fr;
}
button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  min-height: 44px;
  border-radius: 6px;
  background: #1c3f63;
}
button.here {
  outline: 2px solid #ffc92e;
}
label {
  display: flex;
  align-items: center;
  gap: 0.6em;
  min-height: 34px;
}
input {
  width: 1.2em;
  height: 1.2em;
}
svg {
  width: 1.1em;
  height: 1.1em;
}
</style>
