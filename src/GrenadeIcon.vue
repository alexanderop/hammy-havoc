<script setup lang="ts">
import type { Bomb } from './equipment'
defineProps<{ kind: Bomb }>()
</script>

<template>
  <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
    <g v-if="kind === 'pop'" transform="rotate(18 16 16)" stroke-linejoin="round">
      <circle cx="7" cy="8" r="4" fill="none" stroke="#fff4d8" stroke-width="2.3" />
      <path d="M12 9V3h9l5 4 3 11" fill="none" stroke="#fff4d8" stroke-width="3" />
      <circle cx="15" cy="18.5" r="10.6" fill="#492c3c" stroke="#ffaf56" stroke-width="2.2" />
      <path d="M5 18a10 10 0 0 1 20 0Z" fill="#ff782b" />
      <path d="M4 19h22m-15-5 4-2 4 2" fill="none" stroke="#fff4cc" stroke-width="2.2" />
      <path d="M10 22l1 4m4-4v5m5-5-1 4" stroke="#ffba72" stroke-width="2" />
    </g>
    <g v-else>
      <circle cx="16" cy="16" r="13.4" fill="#5b339c" stroke="#e8cdff" stroke-width="1.8" />
      <path
        d="M16 3 22 9 19 14 29 12 26 21 20 20 24 27 16 29 12 23 8 26 3 17 10 14 6 8Z"
        fill="#ad79ff"
      />
      <path d="M16 6 19 13 27 16 19 19 16 26 13 19 5 16 13 13Z" fill="#feeaff" />
      <circle cx="16" cy="16" r="3.5" fill="#75faff" />
    </g>
  </svg>
</template>
