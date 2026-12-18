<script setup lang="ts">
import { computed } from 'vue'
import { Check } from '@lucide/vue'
import RangerBadge from './RangerBadge.vue'
import { dress, outfit } from './wardrobe'
import { paints, helmets, paintIndex, isTracker, rangerLook, trackerLook } from './catalog'
const props = defineProps<{ skin: number; design: number }>()
const emit = defineEmits<{ equip: [skin: number] }>()
const color = computed(() => paintIndex(props.skin))
const tracker = computed(() => isTracker(props.skin))
function chooseRanger(helmet: number) {
  emit('equip', dress(rangerLook(color.value, helmet), outfit(props.skin)))
}
function chooseColor(i: number) {
  emit(
    'equip',
    dress(tracker.value ? trackerLook(i) : rangerLook(i, props.design), outfit(props.skin)),
  )
}
</script>
<template>
  <div class="switch pilots" role="group" aria-label="Pilot">
    <button :class="{ selected: !tracker }" :aria-pressed="!tracker" @click="chooseRanger(design)">
      <RangerBadge :skin="rangerLook(color, design)" /> Reef Ranger
    </button>
    <button
      :class="{ selected: tracker }"
      :aria-pressed="tracker"
      @click="emit('equip', dress(trackerLook(color), outfit(skin)))"
    >
      <RangerBadge :skin="trackerLook(color)" /> Dusk Tracker
    </button>
  </div>
  <h3>
    Armor color <span class="look-label">{{ paints[color].name }}</span>
  </h3>
  <div class="paints" role="group" aria-label="Armor color">
    <button
      v-for="(paint, i) in paints"
      :key="paint.name"
      :title="paint.name"
      :aria-label="paint.name"
      :style="{ '--paint': paint.hex }"
      :aria-pressed="color === i"
      @click="chooseColor(i)"
    >
      <Check v-if="color === i" />
    </button>
  </div>
  <div v-if="tracker" class="tracker-kit">
    <RangerBadge :skin="skin" />
    <div><strong>Bounty hunter</strong><span>Brushed steel helm · Split cape</span></div>
  </div>
  <template v-else>
    <h3>
      Helmet <span class="look-label">{{ helmets[design] }}</span>
    </h3>
    <div class="helmets" role="group" aria-label="Helmet">
      <button
        v-for="(helmet, i) in helmets"
        :key="helmet"
        :aria-pressed="design === i"
        :class="{ selected: design === i }"
        @click="chooseRanger(i)"
      >
        <RangerBadge :skin="rangerLook(color, i)" />{{ helmet }}
        <b v-if="design === i"><Check /></b>
      </button>
    </div>
  </template>
</template>
