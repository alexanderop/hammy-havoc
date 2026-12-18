<script setup lang="ts">
import { ref } from 'vue'
import { Map, Pin, X } from '@lucide/vue'
import { arenas } from './maps/registry'
import { modes } from './matchRules'
defineProps<{
  mode: number
  pinned: boolean
  leader: number
  offline: boolean
  choices: { name: string; index: number }[]
}>()
const emit = defineEmits<{ pin: [map: number | null] }>()
const gallery = ref<HTMLDialogElement>()
const art = new URL('art/', document.baseURI).href
function pick(map: number | null) {
  emit('pin', map)
  gallery.value?.close()
}
</script>
<template>
  <button class="browse" aria-haspopup="dialog" :disabled="offline" @click="gallery?.showModal()">
    <Map />Pick map
  </button>
  <Teleport to="body">
    <dialog ref="gallery" aria-labelledby="maps-title" @keydown.stop>
      <div class="heading">
        <h2 id="maps-title">Pick a map · {{ modes[mode] }}</h2>
        <button aria-label="Close map picker" @click="gallery?.close()"><X /></button>
      </div>
      <p>Pick a map for everyone and reset ready checks. Unpin it to reopen voting.</p>
      <div class="gallery">
        <button
          v-for="{ name, index } in choices"
          :key="index"
          :disabled="offline"
          :aria-pressed="pinned && index === leader"
          :style="{ backgroundImage: 'url(' + art + arenas[index].preview + ')' }"
          @click="pick(index)"
        >
          <span v-if="index === leader"><Pin />{{ pinned ? 'Pinned' : 'Leading vote' }}</span>
          <strong>{{ name }}</strong>
        </button>
      </div>
      <button v-if="pinned" class="unpin" :disabled="offline" @click="pick(null)">
        Unpin and reopen voting
      </button>
    </dialog>
  </Teleport>
</template>
<style scoped>
.browse,
.unpin {
  font-size: 13px;
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid #589abd;
  border-radius: 8px;
  background: #0b2949;
  color: var(--ice);
}
dialog {
  margin: auto;
  padding: 18px;
  color: white;
  width: min(820px, 96vw);
  max-width: 96vw;
  max-height: 94dvh;
  background: linear-gradient(145deg, #13395a, #07192f 70%);
  border: 1px solid #6ab3dc;
  border-radius: 16px;
  font:
    800 15px/1.3 'Nunito Sans',
    sans-serif;
}
dialog::backdrop {
  background: #001125bf;
  backdrop-filter: blur(5px);
}
.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.heading button {
  width: 38px;
  height: 38px;
}
h2 {
  margin: 0;
  font: italic 900 29px/1 var(--bold);
  text-transform: uppercase;
}
p {
  margin: 4px 0 16px;
  color: #c1deef;
}
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 45%), 1fr));
  gap: 10px;
}
.gallery button {
  position: relative;
  isolation: isolate;
  background-size: cover;
  background-position: center;
  border: 1px solid #6897ac;
  border-radius: 9px;
  height: clamp(90px, 16vh, 160px);
  text-align: left;
  justify-content: start;
  align-items: end;
  padding: 10px;
}
.gallery button::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(transparent 24%, #001328f5);
  z-index: -1;
}
.gallery strong {
  font: italic 900 clamp(19px, 3vw, 26px)/1 var(--bold);
  text-transform: uppercase;
}
.gallery span {
  position: absolute;
  top: 6px;
  left: 6px;
  display: flex;
  gap: 4px;
  background: #061d36ea;
  color: var(--ice);
  padding: 4px 7px;
  border-radius: 4px;
  font-size: 12px;
}
.gallery button[aria-pressed='true'] {
  outline: 2px solid var(--ice);
}
.unpin {
  margin-top: 16px;
}
@media (max-width: 599px), (max-height: 539px) {
  .browse {
    width: 100%;
    min-height: 30px;
    font-size: 12px;
    padding: 0 3px;
    margin-bottom: 4px;
  }
}
</style>
