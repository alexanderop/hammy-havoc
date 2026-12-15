<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ enabled: boolean; previewing: boolean }>()
const track = ref<HTMLAudioElement>()
const source = new URL('score/bring-them-home.mp3', document.baseURI).href

function syncPlayback() {
  const audio = track.value
  if (!audio) return
  audio.volume = props.previewing ? 0.06 : 0.2
  if (!props.enabled || document.hidden) {
    audio.pause()
  } else if (audio.paused && !audio.error) {
    // Browsers can block autoplay until the first click, tap or key press.
    void audio.play().catch(() => {})
  }
}

watch(() => [props.enabled, props.previewing], syncPlayback)
onMounted(() => {
  syncPlayback()
  window.addEventListener('click', syncPlayback)
  window.addEventListener('keydown', syncPlayback)
  document.addEventListener('visibilitychange', syncPlayback)
})
onBeforeUnmount(() => {
  track.value?.pause()
  window.removeEventListener('click', syncPlayback)
  window.removeEventListener('keydown', syncPlayback)
  document.removeEventListener('visibilitychange', syncPlayback)
})
</script>

<template>
  <audio ref="track" :src="source" aria-label="Bring Them Home" preload="none" loop />
</template>
