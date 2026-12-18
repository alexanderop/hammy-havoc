<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { ArrowUpRight, Check, Copy, Gamepad2, PawPrint, Play, RotateCcw, Share2 } from '@lucide/vue'

const player = ref<HTMLVideoElement>()
const phase = ref<'poster' | 'playing' | 'finished'>('poster')
const failed = ref(false)
const canShare = typeof navigator.share === 'function'
const url = new URL('./', document.baseURI).href
const movie = new URL('reveal.mp4?v=3', url).href
const poster = new URL('cover.jpg', url).href
const copied = ref(false)
const manual = ref(false)
const link = ref<HTMLInputElement>()

function reset() {
  phase.value = 'finished'
  player.value?.load()
}

async function play() {
  const video = player.value
  if (!video) return
  phase.value = 'playing'
  await nextTick()
  video.focus()
  try {
    await video.play()
  } catch {
    // Native controls stay available if playback requires another gesture.
    failed.value = !!video.error
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    manual.value = false
  } catch {
    manual.value = true
    await nextTick()
    link.value?.select()
  }
}

async function share() {
  try {
    await navigator.share({ title: document.title, url })
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
  }
}
</script>

<template>
  <main>
    <header>
      <a class="wordmark" href="../" aria-label="Hammy Havoc home">
        <PawPrint fill="currentColor" />Hammy<span>Havoc</span>
      </a>
      <a class="game" href="../"><Gamepad2 />Play free<ArrowUpRight /></a>
    </header>
    <div class="screen">
      <video
        ref="player"
        aria-label="Hammy Havoc multiplayer trailer"
        :src="movie"
        :poster="poster"
        playsinline
        preload="none"
        :controls="phase === 'playing'"
        @error="failed = true"
        @ended="reset"
      >
        <track kind="captions" src="./en.vtt?v=3" srclang="en" label="English" />
      </video>
      <a v-if="failed" class="fallback" :href="movie">Open trailer directly</a>
      <button v-else-if="phase === 'poster'" class="watch" @click="play">
        <span><Play fill="currentColor" />Watch trailer</span>
      </button>
      <div v-else-if="phase === 'finished'" class="watch">
        <a href="../"
          ><span><Gamepad2 />Play now</span></a
        >
        <button class="replay" @click="play"><RotateCcw />Replay</button>
      </div>
    </div>
    <section>
      <div>
        <div class="eyebrow">Official trailer <span>01:42</span></div>
        <h1>Multiplayer Reveal</h1>
      </div>
      <div class="actions">
        <button v-if="canShare" @click="share"><Share2 /> Share</button>
        <button aria-live="polite" @click="copy">
          <Check v-if="copied" /><Copy v-else />{{ copied ? 'Link copied' : 'Copy link' }}
        </button>
      </div>
    </section>
    <input
      v-if="manual"
      ref="link"
      aria-label="Trailer link"
      readonly
      :value="url"
      @focus="link?.select()"
    />
  </main>
</template>

<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  color: #fff;
  background: #060c21;
  font:
    800 16px 'Nunito Sans',
    sans-serif;
}
#app {
  min-height: 100svh;
  display: grid;
  place-items: center;
  background:
    linear-gradient(135deg, #050c23aa, #080c26b0 60%, #050820ef),
    url('/trailer/stars.webp') center / cover;
}
main {
  width: min(92%, 1120px, max(660px, calc((100svh - 214px) * 16 / 9)));
  padding: 24px 0 32px;
}
header,
section,
.actions,
a,
button,
.watch span,
.eyebrow {
  display: flex;
  align-items: center;
}
header,
section {
  justify-content: space-between;
  gap: 18px;
}
header {
  margin-bottom: 22px;
}
a,
button {
  text-decoration: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 0;
  border: 0;
  gap: 10px;
  background: none;
}
a:focus-visible,
button:focus-visible,
video:focus-visible {
  outline: 3px solid #6ef5ff;
  outline-offset: 4px;
}
svg {
  width: 1.26em;
  height: 1.26em;
  stroke-width: 2.55;
}
.wordmark,
h1,
.watch,
.game {
  font:
    italic 900 29px/1 'Barlow Condensed',
    sans-serif;
  text-transform: uppercase;
}
.wordmark {
  gap: 0;
  letter-spacing: -0.03em;
  text-shadow: 0 3px #142b5f;
}
.wordmark span {
  margin-left: 0.15em;
  color: #ffdf36;
}
.wordmark svg {
  transform: rotate(-15deg);
  margin-right: 10px;
  font-size: 0.88em;
  color: #ffdf36;
}
.game,
.watch span {
  padding: 0 20px;
  min-height: 44px;
  border-radius: 9px;
  color: #0e193a;
  font-size: 20px;
  letter-spacing: 0.03em;
  background: linear-gradient(#ffeb68, #ffcd1b);
  box-shadow:
    inset 0 2px #fff5a8,
    0 4px #d77909,
    0 6px 12px #08061f70;
}
.game svg:last-child {
  width: 0.9em;
}
.screen {
  position: relative;
  border-radius: 19px;
  box-shadow:
    0 0 0 1px #b4e1ff52,
    0 24px 64px #010519aa,
    0 0 95px #395ce633;
  background: black;
}
video,
.watch {
  width: 100%;
  aspect-ratio: 16/9;
  border-radius: inherit;
  display: block;
}
.watch {
  position: absolute;
  inset: 0;
  container-type: inline-size;
}
.watch span {
  position: absolute;
  top: 74%;
  left: 27%;
  transform: translate(-50%, -50%);
  font-size: clamp(15px, 2.4cqw, 29px);
  padding: 0 1.05em;
  min-height: 2.46em;
  gap: 0.52em;
  white-space: nowrap;
}
.watch svg {
  width: 0.88em;
}
.watch a {
  position: absolute;
  inset: 0;
  border-radius: inherit;
}
.replay {
  position: absolute;
  bottom: 5%;
  right: 3%;
  background: #070e24e6;
  border: 1px solid #ffffff73;
  border-radius: 9px;
  padding: 0.6em 0.9em;
  font:
    800 clamp(14px, 1.8cqw, 20px) 'Nunito Sans',
    sans-serif;
}
button.watch:hover span,
.watch a:hover span,
.replay:hover,
.game:hover {
  filter: brightness(1.13);
}
.fallback {
  position: absolute;
  inset: 0;
  justify-content: center;
  background: #060c21cc;
  text-decoration: underline;
  border-radius: inherit;
}
section {
  margin-top: 26px;
  position: relative;
}
.eyebrow {
  color: #72edff;
  text-transform: uppercase;
  font-size: 12px;
  letter-spacing: 0.15em;
  gap: 12px;
}
.eyebrow span {
  color: #b3c5e1;
  display: flex;
  gap: 12px;
  align-items: center;
  letter-spacing: 0.08em;
}
.eyebrow span:before {
  content: '';
  height: 4px;
  width: 4px;
  border-radius: 50%;
  background: #8093bb;
}
h1 {
  margin: 6px 0 0;
  font-size: clamp(36px, 4vw, 54px);
}
.actions {
  gap: 10px;
}
.actions button,
input {
  background: #142442;
  color: #f1f8ff;
  box-shadow: inset 0 0 0 1px #91b9f465;
  padding: 0 18px;
  height: 46px;
  border-radius: 10px;
  font-size: 15px;
  justify-content: center;
}
.actions button:hover {
  background: #21406c;
}
.actions svg {
  color: #7df2ff;
}
input {
  font: inherit;
  border: 0;
  margin-top: 1rem;
  width: 100%;
}
@media (max-width: 680px) {
  section {
    align-items: stretch;
    flex-direction: column;
    gap: 24px;
  }
  .actions button {
    flex: 1;
  }
  .wordmark {
    font-size: 23px;
  }
  .wordmark svg {
    margin-right: 6px;
  }
  .game {
    font-size: 17px;
    padding: 0 13px;
    gap: 6px;
    min-height: 38px;
  }
  .game svg:last-child {
    display: none;
  }
  .screen {
    border-radius: 12px;
  }
  .watch span {
    padding: 0 0.73em;
  }
  main {
    width: 92%;
  }
}
@media (orientation: landscape) and (min-width: 580px) and (max-height: 580px) {
  main {
    width: min(94%, calc((100svh - 32px) * 16 / 9 + 215px));
    padding: 16px 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 195px;
    gap: 20px;
    align-items: center;
  }
  .screen {
    grid-area: 1 / 1 / 3;
  }
  header,
  section {
    margin: 0;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }
  header {
    align-self: end;
  }
  section {
    align-self: start;
  }
  .wordmark {
    font-size: 24px;
  }
  .game {
    justify-content: center;
    min-height: 38px;
  }
  .eyebrow {
    font-size: 10px;
  }
  h1 {
    font-size: 26px;
  }
  .actions button {
    padding: 0 8px;
    flex: 1;
    font-size: 13px;
    gap: 5px;
    height: 40px;
  }
  input {
    grid-column: 1/-1;
  }
}
</style>
