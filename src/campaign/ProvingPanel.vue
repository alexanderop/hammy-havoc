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
const plans = ref(orders.plans)
const bones = ref(orders.bones)
const pace = ref(orders.pace)
const paces = [
  { pace: 0.1, label: '0.1×' },
  { pace: 0.25, label: '0.25×' },
  { pace: 0.5, label: '0.5×' },
  { pace: 1, label: '1×' },
]
const reset = ref(false)
const inhabited = props.stations.some(({ squad }) => squad !== undefined)
function apply() {
  orders.safe = safe.value
  orders.freeze = freeze.value
  orders.thoughts = thoughts.value
  orders.plans = plans.value
  orders.bones = bones.value
  orders.pace = pace.value
}
function resetAll() {
  orders.revive.push(...props.stations.flatMap(({ squad }) => squad ?? []))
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
      <template v-if="inhabited">
        <label><input v-model="safe" type="checkbox" />I can’t be hurt</label>
        <label><input v-model="freeze" type="checkbox" />Freeze aliens</label>
        <label><input v-model="thoughts" type="checkbox" />Show what aliens are thinking</label>
        <label><input v-model="plans" type="checkbox" />Show sight, targets and destinations</label>
        <label><input v-model="bones" type="checkbox" />Show skeletons and footprints</label>
      </template>
      <div class="speeds" role="radiogroup" aria-label="Game speed">
        Speed
        <label v-for="option in paces" :key="option.pace"
          ><input v-model="pace" type="radio" name="pace" :value="option.pace" />{{
            option.label
          }}</label
        >
      </div>
      <template v-if="inhabited">
        <a href="?campaign=lab">Open the Alien Lab</a>
        <button :disabled="reset" @click="resetAll">
          <RotateCcw />{{ reset ? 'All bays reset' : 'Reset every bay' }}
        </button>
      </template>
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
  margin: 0;
  padding: 0;
  width: auto;
}
a {
  display: grid;
  place-content: center;
  min-height: 44px;
  border-radius: 6px;
  background: #1c3f63;
  color: #ffdc54;
}
.speeds {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2em 1em;
}
input {
  margin: 0;
  width: 1.2em;
  height: 1.2em;
}
svg {
  width: 1.1em;
  height: 1.1em;
}
</style>
