<script setup lang="ts">
import { characterNames, type Character } from './characters'
defineProps<{ character: Character }>()
</script>
<template>
  <svg
    class="driver-badge"
    :class="character"
    viewBox="0 0 80 70"
    role="img"
    :aria-label="characterNames[character]"
    stroke="#211635"
    stroke-width="3"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <g v-if="character === 'ranger'">
      <path d="M12 32V21L24 10H54L67 21V49L51 62H29L13 49Z" fill="#72934a" />
      <path d="M13 25L26 14H52L62 23H32L26 27Z" fill="#a5ce64" stroke="none" />
      <path d="M8 32L40 25L72 32V46L58 53H22L8 46Z" fill="#263346" />
      <path d="M16 33Q40 26 64 33V43L49 50H31L16 43Z" fill="#ff951d" />
      <path d="M20 35L40 32L57 34L29 37L24 41Z" stroke="none" fill="#fffab4" />
      <path d="M26 60L32 46H48L54 60L47 65H33Z" fill="#506235" />
      <path d="M36 58H44" stroke="#90fbff" />
    </g>
    <g v-else-if="character === 'crab'">
      <path d="M21 34L18 17M59 34L62 17" stroke-width="9" />
      <path d="M21 34L18 17M59 34L62 17" stroke="#ff5432" stroke-width="5" />
      <path
        d="M16 51C3 52 1 32 6 26L11 35L17 28L22 44M64 51C77 52 79 32 74 26L69 35L63 28L58 44"
        fill="#ff8723"
      />
      <ellipse cx="40" cy="45" rx="26" ry="19" fill="#ff4c1d" />
      <ellipse cx="40" cy="50" rx="19" ry="11" fill="#ffb952" stroke="none" />
      <path d="M33 46Q40 54 47 46" fill="none" />
      <g v-for="x in [18, 62]" :key="x">
        <circle :cx="x" cy="18" r="11" fill="#fffde7" />
        <circle :cx="x" cy="19" r="6" fill="#211635" stroke="none" />
        <circle :cx="x + 2" cy="16" r="2" fill="white" stroke="none" />
      </g>
    </g>
    <g v-else>
      <path d="M29 22L20 9M51 22L60 9" />
      <g v-for="x in [20, 60]" :key="x">
        <circle :cx="x" cy="9" r="4.5" fill="var(--shell)" />
        <circle :cx="x === 20 ? 13 : 67" cy="29" r="11" fill="var(--fur)" />
        <circle :cx="x === 20 ? 13 : 67" cy="29" r="6" fill="#ff9a81" stroke="none" />
      </g>
      <path d="M8 43C8 3 72 3 72 43C72 73 8 73 8 43Z" fill="var(--shell)" />
      <path d="M14 47C14 20 66 20 66 47C66 70 14 70 14 47Z" fill="var(--fur)" stroke-width="1.8" />
      <path
        d="M16 49Q17 42 28 49Q40 44 52 49Q63 42 64 49C63 67 17 67 16 49"
        stroke="none"
        fill="#fff4dd"
      />
      <g v-for="x in [29, 51]" :key="x">
        <circle :cx="x" cy="23" r="3" fill="#32162a" stroke="none" />
        <ellipse :cx="x" cy="43" rx="4" ry="5.4" fill="#30192a" stroke="none" />
        <circle
          :cx="x + 1"
          cy="41"
          r="1.5"
          :fill="character === 'zombie' ? '#faff42' : 'white'"
          stroke="none"
        />
        <ellipse :cx="x === 29 ? 21 : 59" cy="49" rx="4" ry="2.3" fill="#ff8573" stroke="none" />
      </g>
      <path d="M35 53Q40 60 45 53M38 49H42" fill="none" stroke-width="2.8" />
      <g v-if="character === 'princess'">
        <path d="M30 17L26 5L35 9L40 2L45 9L54 5L50 17Z" fill="#ffd52b" stroke-width="2" />
        <circle cx="40" cy="12" r="3" fill="#19eaff" stroke-width="1" />
        <path d="M26 41L22 38M54 41L58 38" />
      </g>
      <g v-if="character === 'zombie'">
        <path d="M6 38V49M74 38V49" stroke="#b6cbcc" stroke-width="6" />
        <path d="M30 16Q27 8 36 9Q41 3 45 9Q54 9 50 16Z" fill="#ff85ab" stroke-width="2" />
        <path d="M25 39L33 47M33 39L25 47" stroke="#412147" stroke-width="3.6" />
        <path d="M15 31L23 22M16 25L22 30" stroke-width="2.3" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.driver-badge {
  --shell: #ff3427;
  --fur: #ffb84e;
  vertical-align: middle;
  width: 1.65em;
  height: 1.5em;
}
.princess {
  --shell: #ff5ca7;
  --fur: #ffc474;
}
.zombie {
  --shell: #21b792;
  --fur: #a0e978;
}
</style>
