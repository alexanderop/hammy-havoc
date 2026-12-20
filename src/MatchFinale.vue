<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

// Letterboxed title over the in-world victory shot. Any key, click or tap
// opens the results at once, so the presentation never holds a player back.
defineProps<{ title: string; names: string; outcome: 'win' | 'loss' | 'draw' }>()
const emit = defineEmits<{ skip: [] }>()
// Ignore the trigger finger and held keys from the final exchange.
let opened = 0
const skip = (e?: Event) => {
  if (e instanceof KeyboardEvent && (e.repeat || e.metaKey || e.ctrlKey || e.altKey)) return
  if (e && performance.now() - opened < 400) return
  emit('skip')
}
onMounted(() => {
  opened = performance.now()
  window.addEventListener('keydown', skip)
  window.addEventListener('pointerdown', skip)
})
onUnmounted(() => {
  window.removeEventListener('keydown', skip)
  window.removeEventListener('pointerdown', skip)
})
</script>
<template>
  <section class="finale" :class="outcome" aria-label="Match result">
    <div class="bar top"></div>
    <div class="title" role="status">
      <strong>{{ title }}</strong>
      <span v-if="names">{{ names }}</span>
    </div>
    <div class="bar bottom">
      <button type="button" @click.stop="skip()">Results</button>
    </div>
  </section>
</template>
<style scoped>
.finale {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  --accent: var(--yellow);
}
.loss {
  --accent: #ff7d8c;
}
.draw {
  --accent: var(--ice);
}
.bar {
  position: absolute;
  left: 0;
  right: 0;
  height: 9%;
  background: #030a1c;
}
.top {
  top: 0;
}
.bottom {
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 3%;
}
button {
  pointer-events: auto;
  font: 600 max(12px, 18rem) var(--bold);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 8rem 18rem;
  border-radius: 15rem;
  background: #ffffff1a;
  cursor: pointer;
}
button:focus-visible {
  outline: 2px solid var(--accent);
}
.title {
  position: absolute;
  left: 6%;
  bottom: 14%;
  display: grid;
  justify-items: start;
  gap: 4rem;
  white-space: nowrap;
  text-shadow: 0 4rem 18rem #030a1ccc;
}
strong {
  font: max(34px, 86rem) var(--round);
  line-height: 1;
  color: var(--accent);
}
span {
  font: 600 max(13px, 22rem) var(--bold);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
@media (prefers-reduced-motion: no-preference) {
  .top {
    animation: close-top 0.55s cubic-bezier(0.3, 0.8, 0.3, 1) both;
  }
  .bottom {
    animation: close-bottom 0.55s cubic-bezier(0.3, 0.8, 0.3, 1) both;
  }
  strong {
    animation: land 0.7s 0.25s cubic-bezier(0.2, 0.9, 0.25, 1.15) both;
  }
  span {
    animation: land 0.6s 0.5s ease-out both;
  }
  @keyframes close-top {
    from {
      translate: 0 -100%;
    }
  }
  @keyframes close-bottom {
    from {
      translate: 0 100%;
    }
  }
  @keyframes land {
    from {
      opacity: 0;
      transform: scale(1.25);
      letter-spacing: 0.12em;
    }
  }
}
</style>
