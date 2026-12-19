<script setup lang="ts">
import type { Medal } from './report'
defineProps<{ medal: Medal }>()
const shapes: Record<Medal, string> = {
  first: 'M18 10L24 6V33M16 33H32',
  double: 'M13 13L23 24L13 35M24 13L34 24L24 35',
  triple: 'M10 15L17 24L10 33M19 15L26 24L19 33M28 15L35 24L28 33',
  spree: 'M25 8L14 26H23L21 40L35 20H25Z',
  revenge: 'M20 12L12 21L20 29M13 21H29Q40 21 32 34H22',
  shutdown: 'M24 9V23M15 15A13 13 0 1 0 33 15',
  airborne: 'M9 16L24 23L39 16M12 24L24 30L36 24M24 23V38',
  clutch: 'M9 23H17L21 14L26 34L31 23H39',
  grave: 'M16 34V19A8 8 0 1 1 32 19V34ZM21 22H27M24 18V28',
  driver: 'M12 24A12 12 0 1 0 36 24A12 12 0 1 0 12 24M12 22H36M24 22V36',
  assist: 'M18 11H30V18H37V30H30V37H18V30H11V18H18Z',
  capture: 'M15 36V11L34 16L15 23',
  critical: 'M14 24A10 10 0 1 1 34 24A10 10 0 1 1 14 24M24 9V17M9 24H17M24 31V39M31 24H39',
  noscope: 'M16 29A10 10 0 0 1 29 16M32 19A10 10 0 0 1 19 32M12 36L36 12',
  long: 'M10 34L33 13M21 13H34V26M10 24L15 19M21 36L26 31',
  stick: 'M15 28A9 9 0 1 0 33 28A9 9 0 1 0 15 28M24 19V12M15 16L12 12M33 16L36 12',
  sky: 'M10 28L24 12L38 28L24 22ZM18 31L24 36L30 31',
  quick: 'M9 18H33L37 22L33 26H21L17 34H12L15 26M9 22H18',
  reversal: 'M11 19H35L28 12M37 29H13L20 36',
}
</script>
<template>
  <svg class="badge" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 1L44 11V33L24 47L4 33V11Z" fill="#152538" stroke="#fff1ba" stroke-width="1.7" />
    <path d="M5 11L24 3L43 11L38 15L24 8L10 15ZM5 32L24 42L43 32L24 46Z" fill="currentColor" />
    <path
      :d="shapes[medal]"
      stroke="#fff3b1"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
      fill="none"
    />
  </svg>
</template>
<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .badge {
    animation: stamp 0.46s cubic-bezier(0.21, 0.89, 0.26, 1.25);
  }
  @keyframes stamp {
    from {
      transform: translateX(-22px) scale(1.7) rotate(-36deg);
      opacity: 0;
    }
    55% {
      transform: scale(0.88) rotate(6deg);
      filter: brightness(1.9);
    }
  }
}
</style>
