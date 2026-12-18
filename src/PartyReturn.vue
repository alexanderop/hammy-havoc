<script setup lang="ts">
import { onUnmounted, ref } from 'vue'

const emit = defineEmits<{ back: [] }>()
defineProps<{ race?: boolean }>()
const seconds = ref(15)
const timer = window.setInterval(() => {
  if (--seconds.value === 0) emit('back')
}, 1000)
function stay() {
  clearInterval(timer)
  seconds.value = 0
}
onUnmounted(stay)
</script>
<template>
  <button :class="race ? 'race-primary' : 'cta'" aria-label="Back to party" @click="emit('back')">
    Back to party {{ seconds ? '· ' + seconds + 's' : '' }}
  </button>
  <button v-if="seconds" :class="race ? 'secondary' : 'join'" @click="stay">Keep results</button>
</template>
