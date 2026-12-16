<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy, Users, X } from '@lucide/vue'
import RangerBadge from './RangerBadge.vue'
import { arenas, maps } from './maps/registry'
import { modes } from './matchRules'
import type { Party, Seat, Ballot } from './party'

const props = defineProps<{ party: Party; seat: Seat; rematch: boolean }>()
const emit = defineEmits<{ vote: [ballot: Ballot]; exit: [] }>()
const me = computed(() => props.party.members.find((m) => m.id === props.seat.id))
const copied = ref(false)
const art = new URL('art/', document.baseURI).href
const available = computed(() =>
  arenas
    .map((arena, i) => ({ arena, i }))
    .filter(({ arena }) => arena.modes.includes(props.party.mode)),
)
async function invite() {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('room', props.seat.room)
  try {
    await navigator.clipboard.writeText(url.href)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    window.prompt('Invite link', url.href)
  }
}
function choose(event: Event) {
  if (event.target instanceof HTMLSelectElement)
    emit('vote', { vote: Number(event.target.value), ready: false })
}
</script>
<template>
  <div
    class="veil party-layer"
    v-if="me"
    :style="{ '--scene': 'url(' + art + arenas[me.vote].backdrop + ')' }"
  >
    <section class="panel modal party" aria-label="Party lobby">
      <button class="close" aria-label="Leave party" @click="emit('exit')"><X /></button>
      <h2>{{ rematch ? 'Play again' : 'Party lobby' }}</h2>
      <p>{{ modes[party.mode] }} · {{ party.members.length }} of {{ party.players }} players</p>
      <button v-if="!rematch" class="invite" @click="invite">
        <Users />Room {{ seat.room }}<span>{{ copied ? 'Link copied' : 'Copy invite link' }}</span>
        <Check v-if="copied" /><Copy v-else />
      </button>
      <div class="party-row" v-for="member in party.members" :key="member.id">
        <RangerBadge :skin="member.skin" />
        <strong>{{ member.name }}{{ member.id === seat.id ? ' (You)' : '' }}</strong>
        <span>{{ maps[member.vote] }}</span>
        <b :class="{ ready: member.ready }">{{ member.ready ? 'Ready' : 'Waiting' }}</b>
      </div>
      <label
        >Vote for an arena
        <select :value="me.vote" @change="choose">
          <option v-for="{ arena, i } in available" :key="i" :value="i">{{ arena.name }}</option>
        </select>
      </label>
      <p role="status">
        {{
          party.countdown
            ? 'Starting in ' + party.countdown + '…'
            : 'Everyone must be ready. Bots fill open slots.'
        }}
      </p>
      <button class="cta" @click="emit('vote', { ready: !me.ready, vote: me.vote })">
        {{ me.ready ? 'Cancel ready' : 'Ready up' }}
      </button>
    </section>
  </div>
</template>
<style scoped>
.party-layer {
  background:
    linear-gradient(160deg, #07233477, #02152ccc),
    var(--scene) center / cover,
    #051326;
  touch-action: pan-y;
}
.party {
  width: min(94vw, 480px);
  padding: clamp(16px, 4vw, 28px);
  font-size: 15px;
  touch-action: pan-y;
}
.party h2 {
  font: 36px var(--round);
  margin: 0;
  color: var(--yellow);
}
.party p {
  font-size: 14px;
  color: #c1deea;
  margin: 8px 0 16px;
}
.party .close {
  width: 32px;
  height: 32px;
}
.invite,
.party-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 0;
}
.invite {
  background: #145674;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
}
.invite span,
.party-row span {
  margin-left: auto;
  font-size: 13px;
  color: #d4edf9;
}
.party-row {
  border-bottom: 1px solid #ffffff24;
  font-size: 14px;
}
.party-row .ranger-badge {
  height: 30px;
  width: 34px;
}
.party-row strong {
  overflow-wrap: anywhere;
}
.party-row b {
  min-width: 55px;
  text-align: right;
  color: #ffd880;
}
.party-row b.ready {
  color: #71f1bb;
}
.party label {
  margin: 18px 0 0;
}
.party select {
  width: 100%;
  background: #102e47;
  color: white;
  border: 1px solid #5b869f;
  border-radius: 6px;
  padding: 10px;
  font: inherit;
  margin: 6px 0 4px;
}
.arena .party .cta {
  height: 52px;
  font-size: 28px;
  margin-top: 0;
}
@media (max-width: 420px) {
  .party-row {
    gap: 5px;
  }
  .party-row span {
    font-size: 12px;
  }
  .invite {
    font-size: 14px;
    padding: 10px 6px;
  }
}
</style>
