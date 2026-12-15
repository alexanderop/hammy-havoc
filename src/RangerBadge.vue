<script setup lang="ts">
import { computed } from 'vue'
import { armorColor, helmets, helmetIndex, lookName } from './catalog'
const props = defineProps<{ skin: number; labeled?: boolean }>()
const paint = computed(() => armorColor(props.skin))
const helmet = computed(() => helmets[helmetIndex(props.skin)])
</script>

<template>
  <svg
    class="ranger-badge"
    viewBox="0 0 96 84"
    :aria-hidden="!labeled"
    :role="labeled ? 'img' : undefined"
    :aria-label="labeled ? lookName(skin) : undefined"
    stroke="#08182a"
    stroke-width="3"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <g v-for="x in [18, 78]" :key="x">
      <circle :cx="x" cy="37" r="13" :fill="paint" />
      <circle :cx="x" cy="37" r="8" fill="#f79c7c" />
    </g>
    <path :fill="paint" d="M12 47 24 30 39 25H57L72 30 84 47V65L68 78H28L12 65Z" />
    <path d="M16 56 34 71H62L80 56V64L67 76H29L16 64Z" fill="#061529" opacity=".36" stroke="none" />
    <path fill="#ffb02e" d="M17 45Q48 35 79 45L75 59 59 65H37L21 59Z" />
    <path fill="#ec5a1d" stroke="none" d="M21 53Q48 49 75 53L73 58 59 63H37L23 58Z" />
    <path d="M26 48 36 46M41 45h2" stroke="#fff9cd" />
    <path d="M33 69 40 62H56L63 69 57 77H39Z" fill="#ffdfaa" />
    <path d="M45 67H51L48 70Z" fill="#883d39" />
    <path d="M14 59V52M82 59V52" stroke="#6bffff" />
    <g v-if="helmet === 'Classic'" fill="#ff563e">
      <path d="M37 28 26 15M59 28 70 15" />
      <circle cx="26" cy="15" r="4" />
      <circle cx="70" cy="15" r="4" />
    </g>
    <path
      v-else-if="helmet === 'Mohawk'"
      d="M40 31 35 17 42 21 41 6 50 16 56 5 56 20 63 15 56 31Z"
      fill="#ff3860"
    />
    <g v-else-if="helmet === 'Crown'">
      <path fill="#ffc632" d="M29 11 41 18 48 5 55 18 67 11 62 31H34Z" />
      <path d="M48 20 51 24 48 28 45 24Z" fill="#d23a54" stroke="none" />
    </g>
    <g v-else-if="helmet === 'Sprout'" fill="#9dec42">
      <path d="M48 29V20Q29 23 27 7Q43 4 48 20Q53 3 71 7Q68 23 48 20" />
    </g>
    <g v-else-if="helmet === 'Propeller'">
      <path d="M48 27V14" />
      <ellipse cx="34" cy="15" rx="15" ry="5" fill="#35deff" />
      <ellipse cx="62" cy="15" rx="15" ry="5" fill="#ff4768" />
      <circle cx="48" cy="15" r="6" fill="#ffce40" />
    </g>
    <g v-else-if="helmet === 'Lucky Duck'" fill="#ffdf27">
      <path d="M34 22Q29 8 42 5Q55 3 55 18L67 15Q67 32 52 32H41Q29 32 34 22Z" />
      <path d="M37 15H27L35 21 41 19Z" fill="#ff8739" stroke-width="2" />
      <circle cx="41" cy="12" r="1" />
    </g>
  </svg>
</template>
