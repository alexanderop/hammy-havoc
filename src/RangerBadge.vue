<script setup lang="ts">
import { outfit, lenses } from './wardrobe'
import { computed } from 'vue'
import { armorColor, helmets, helmetIndex, isTracker, lookName } from './catalog'
const props = defineProps<{ skin: number; labeled?: boolean }>()
const paint = computed(() => armorColor(props.skin))
const kit = computed(() => outfit(props.skin))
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
    <g v-if="isTracker(skin)">
      <path d="M17 51 9 10 35 25H61L87 10 79 51Z" fill="#8095ad" />
      <path d="M17 34 15 21 32 34H64L81 21 79 34Z" :fill="paint" />
      <path d="M14 56 48 62 82 56 75 73 44 82 19 74Z" fill="#db592b" />
      <path d="M10 41 22 21 39 13H57L74 21 86 41 76 61 48 74 20 61Z" fill="#a2b7c8" />
      <path d="M23 27 37 19H59L73 27 48 34Z" :fill="paint" />
      <path d="M14 32 48 40 82 32 75 52 48 59 21 52Z" fill="#0b1628" />
      <path
        d="M23 41 40 47M73 41 56 47"
        fill="none"
        :stroke="kit.visor ? lenses[kit.visor] : '#55f7fa'"
        stroke-width="5"
      />
      <path d="M30 56 48 51 66 56 48 70Z" fill="#495968" />
      <path d="M42 59H54" stroke="#effaff" />
    </g>
    <g v-else-if="helmet === 'Classic'">
      <path :fill="paint" d="M12 38 21 22 36 15H60L75 22 84 38V61L67 72 56 79H40L29 72 12 61Z" />
      <path d="M23 39 34 19H62L73 39 48 34Z" fill="#192d36" opacity=".55" />
      <path :fill="paint" d="M32 30 39 14H57L64 30 48 27Z" />
      <path fill="#10202b" d="M14 37 48 28 82 37 75 58 48 70 21 58Z" />
      <path :fill="lenses[kit.visor]" d="M18 40 48 34 78 40 72 53 56 60H40L24 53Z" />
      <path
        :fill="kit.visor ? '#12213666' : '#df651d'"
        stroke="none"
        d="M23 48 48 45 73 48 70 52 56 58H40L26 52Z"
      />
      <path d="M29 42 39 40M44 39h2" stroke="#fff9cd" />
      <path :fill="paint" d="M17 50 36 60 41 74 25 69ZM79 50 60 60 55 74 71 69Z" />
      <path d="M35 65 41 56H55L61 65 55 76H41Z" fill="#31404b" />
      <path d="M43 63H53M44 69H52" />
      <path d="M12 42V49M84 42V49" stroke="#76ffff" />
    </g>
    <template v-else>
      <g v-for="x in [18, 78]" :key="x">
        <circle :cx="x" cy="37" r="13" :fill="paint" />
        <circle :cx="x" cy="37" r="8" fill="#f79c7c" />
      </g>
      <path :fill="paint" d="M12 47 24 30 39 25H57L72 30 84 47V65L68 78H28L12 65Z" />
      <path
        d="M16 56 34 71H62L80 56V64L67 76H29L16 64Z"
        fill="#061529"
        opacity=".36"
        stroke="none"
      />
      <path :fill="lenses[kit.visor]" d="M17 45Q48 35 79 45L75 59 59 65H37L21 59Z" />
      <path
        :fill="kit.visor ? '#12213666' : '#ec5a1d'"
        stroke="none"
        d="M21 53Q48 49 75 53L73 58 59 63H37L23 58Z"
      />
      <path d="M26 48 36 46M41 45h2" stroke="#fff9cd" />
      <path d="M33 69 40 62H56L63 69 57 77H39Z" fill="#ffdfaa" />
      <path d="M45 67H51L48 70Z" fill="#883d39" />
      <path d="M14 59V52M82 59V52" stroke="#6bffff" />
      <path
        v-if="helmet === 'Mohawk'"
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
    </template>
    <path
      v-if="kit.suit === 1"
      d="M7 16 48 34 89 16 77 36 56 41 48 57 40 41 18 36Z"
      fill="#acc6d8"
    />
    <g v-else-if="kit.suit === 2" fill="#ffc739">
      <path d="M48 1 54 13 68 10 60 23 69 34 48 29 27 34 36 23 28 10 42 13Z" />
      <circle cx="48" cy="21" r="6" fill="white" />
    </g>
    <path
      v-else-if="kit.suit === 3"
      d="M4 13 32 34 20 34 28 56 4 33 14 33ZM92 13 64 34 76 34 68 56 92 33 82 33Z"
      fill="#ffcf31"
    />
    <path v-else-if="kit.suit === 4" d="M23 32 17 7 37 21 48 1 59 21 79 7 73 32Z" fill="#8efaff" />
    <path
      v-else-if="kit.suit === 5"
      d="M5 74 9 23 48 2 87 23 91 74 72 56 74 37 48 27 22 37 24 56Z"
      fill="#3c2569"
    />
    <path v-else-if="kit.suit === 6" d="M9 3Q48 45 87 3Q77 39 48 39Q19 39 9 3Z" fill="#ffb93d" />
    <path
      v-else-if="kit.suit === 8 || kit.helm === 7"
      d="M18 7 38 19 48 2 58 19 78 7 70 33H26Z"
      fill="#ffcb32"
    />
    <circle v-if="kit.helm === 5" cx="48" cy="43" r="39" stroke="#dcfdff" fill="#69e8ff40" />
    <ellipse v-if="kit.fun === 6" cx="48" cy="10" rx="31" ry="7" stroke="#ffdf4a" fill="none" />
  </svg>
</template>
