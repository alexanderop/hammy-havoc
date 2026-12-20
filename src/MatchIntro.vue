<script setup lang="ts">
import { introLength } from './cinematic'

// A title card for the first seconds of play. It sits above the crosshair band,
// ignores pointers and carries no information about other pilots.
defineProps<{ map: string; mode: string; detail: string }>()
</script>
<template>
  <div class="intro" role="status" :style="{ '--length': introLength + 's' }">
    <small>{{ mode }}</small>
    <strong>{{ map }}</strong>
    <span>{{ detail }}</span>
  </div>
</template>
<style scoped>
.intro {
  position: absolute;
  left: 50%;
  top: 17%;
  translate: -50% 0;
  display: grid;
  justify-items: center;
  gap: 2rem;
  pointer-events: none;
  white-space: nowrap;
  text-shadow: 0 3rem 14rem #061332cc;
  animation: card var(--length) linear both;
}
small {
  font: 600 max(11px, 17rem) var(--bold);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: var(--ice);
}
strong {
  font: max(26px, 58rem) var(--round);
  line-height: 1;
  color: white;
}
span {
  font-size: max(12px, 18rem);
  color: var(--yellow);
}
strong::after {
  content: '';
  display: block;
  height: 3rem;
  margin: 8rem auto 0;
  width: 100%;
  background: linear-gradient(90deg, transparent, var(--yellow), transparent);
}
@keyframes card {
  0% {
    opacity: 0;
  }
  9%,
  84% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: no-preference) {
  strong {
    animation: rise 0.6s cubic-bezier(0.2, 0.9, 0.25, 1.05) both;
  }
  strong::after {
    animation: sweep 0.9s 0.15s cubic-bezier(0.3, 0.8, 0.3, 1) both;
  }
  small,
  span {
    animation: rise 0.5s 0.12s ease-out both;
  }
  @keyframes rise {
    from {
      transform: translateY(14rem);
      letter-spacing: 0.06em;
      opacity: 0;
    }
  }
  @keyframes sweep {
    from {
      transform: scaleX(0);
    }
  }
}
/* Touch layouts keep their action row near the top edge. */
@media (pointer: coarse), (max-height: 500px) {
  .intro {
    top: 25%;
  }
  span {
    display: none;
  }
}
</style>
