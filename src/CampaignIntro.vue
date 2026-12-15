<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { Pause, Play, SkipForward } from '@lucide/vue'

defineProps<{ muted: boolean; music: boolean }>()
const emit = defineEmits<{ finish: [] }>()
const filmRoot = new URL('film/', document.baseURI).href
const movie = ref<HTMLVideoElement>()
const voices = ref<HTMLAudioElement>()
const paused = ref(false)
const loading = ref(true)
const time = ref(0)
let finished = false
let timeout: number | undefined

const captions = [
  [0.85, 3.75, 'Captain', 'At dawn, the royal convoy went silent.'],
  [4.6, 6.67, 'Captain', 'An alien fleet broke through.'],
  [6.67, 8.92, 'Captain', 'They kidnapped Princess Nova.'],
  [9.25, 11.6, 'Nova', 'Ranger! I stole their access codes.'],
  [11.6, 14.15, 'Nova', 'I’m opening the airlock. Hurry!'],
  [14.86, 17.31, 'Captain', 'That’s our way in. Get aboard that carrier.'],
  [17.31, 18.94, 'Captain', 'Bring her home.'],
] as const
const line = computed(() => captions.find(([from, to]) => time.value >= from && time.value < to))

function finish() {
  if (finished) return
  finished = true
  emit('finish')
}
function waitForVideo() {
  if (paused.value) return
  loading.value = true
  voices.value?.pause()
  // Keep the mission playable even when a connection hangs without a media error.
  window.clearTimeout(timeout)
  timeout = window.setTimeout(finish, 12_000)
}
function update() {
  const video = movie.value
  if (!video) return
  time.value = video.currentTime
  // Only the music-off setting needs the separate dialogue and effects mix.
  const audio = voices.value
  if (audio && Math.abs(audio.currentTime - time.value) > 0.12) audio.currentTime = time.value
}
function playing() {
  window.clearTimeout(timeout)
  loading.value = false
  update()
  const audio = voices.value
  if (audio)
    void audio.play().catch((error) => {
      if (error.name === 'NotAllowedError') pause()
    })
}
function pause() {
  window.clearTimeout(timeout)
  paused.value = true
  movie.value?.pause()
  voices.value?.pause()
}
async function play() {
  paused.value = false
  waitForVideo()
  try {
    await movie.value?.play()
  } catch (error) {
    if (finished || paused.value) return
    // A direct campaign link may need a gesture before sound can start.
    if (error instanceof DOMException && error.name === 'NotAllowedError') pause()
    else finish()
  }
}
function keys(event: KeyboardEvent) {
  if (event.repeat) return
  if (event.key === 'Escape') {
    event.preventDefault()
    finish()
  } else if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    if (paused.value) void play()
    else pause()
  }
}
function visibility() {
  if (document.hidden) pause()
}
onMounted(() => {
  window.addEventListener('keydown', keys)
  document.addEventListener('visibilitychange', visibility)
  void play()
})
onBeforeUnmount(() => {
  finished = true
  pause()
  window.removeEventListener('keydown', keys)
  document.removeEventListener('visibilitychange', visibility)
})
</script>
<template>
  <main class="cinema" aria-label="Starfall Rescue intro">
    <video
      ref="movie"
      :src="filmRoot + 'starfall.mp4'"
      :poster="filmRoot + 'convoy.jpg'"
      playsinline
      :muted="muted || !music"
      aria-label="The royal convoy is ambushed. The Ranger flies to rescue Princess Nova."
      @timeupdate="update"
      @playing="playing"
      @waiting="waitForVideo"
      @ended="finish"
      @error="finish"
    />
    <audio v-if="!music && !muted" ref="voices" preload="auto" :src="filmRoot + 'voices.mp3'" />
    <div v-if="paused" class="hold">
      <button class="continue" @click="play">
        <Play fill="currentColor" />{{ time ? 'Resume intro' : 'Play intro' }}
      </button>
    </div>
    <span v-else-if="loading" class="loading-film" role="status">Incoming transmission…</span>
    <p v-if="line" aria-live="polite">
      <strong :class="{ nova: line[2] === 'Nova' }">{{ line[2] }}</strong>{{ line[3] }}
    </p>
    <footer>
      <button v-if="!paused" aria-label="Pause intro" @click="pause">
        <Pause fill="currentColor" />
      </button>
      <button class="skip" aria-label="Skip intro" @click="finish">
        <kbd>Esc</kbd>Skip intro<SkipForward />
      </button>
    </footer>
  </main>
</template>
<style scoped>
.cinema,
.hold {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: #010309;
  color: #f5fbff;
}
video {
  width: 100%;
  height: 100dvh;
  object-fit: contain;
}
.hold {
  background: #01081888;
}
footer {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: center;
  padding: clamp(8px, 2.1vh, 28px) 2.4vw;
}
button,
.loading-film {
  font: 700 clamp(14px, 1.15vw, 22px) var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.11em;
}
button {
  background: #061224ab;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid #a6dcff42;
  border-radius: 5px;
}
button:hover,
.continue {
  color: #b4f7ff;
  background: #0b3149da;
  border-color: #70e1ff;
}
.continue {
  padding: 0 25px;
  min-height: 56px;
  font-size: clamp(18px, 1.4vw, 25px);
}
.skip {
  margin-left: auto;
}
kbd {
  min-width: 0;
  background: #051d36;
  font: inherit;
  font-size: 0.81em;
  border: 1px solid #ffffff7d;
  padding: 0.04em 0.42em;
  border-radius: 3px;
  color: #bcecff;
}
p {
  position: absolute;
  bottom: max(82px, calc((100dvh - 41.667vw) / 4));
  transform: translateY(50%);
  margin: 0;
  max-width: 90vw;
  text-align: center;
  font-size: clamp(15px, 1.42vw, 30px);
  line-height: 1.28;
  text-shadow: 0 2px 6px black;
  background: #010512c9;
  padding: 0.33em 0.72em;
  border-radius: 4px;
}
strong {
  font: 700 0.95em var(--bold);
  color: #92eaff;
  text-transform: uppercase;
  letter-spacing: 0.105em;
  margin-right: 0.65em;
}
.nova {
  color: #ffb1db;
}
.loading-film {
  position: absolute;
  color: #a6eaff;
}
@media (max-height: 550px), (max-width: 720px) {
  p {
    bottom: 62px;
    transform: none;
  }
  kbd {
    display: none;
  }
}
</style>
