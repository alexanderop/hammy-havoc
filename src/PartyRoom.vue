<script setup lang="ts">
import PlayerName from './PlayerName.vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Lock,
  LockOpen,
  MapPin,
  Plus,
  UserPlus,
  Users,
  X,
} from '@lucide/vue'
import PartyChat from './PartyChat.vue'

import type { Party } from './party'

type Room = Pick<Party, 'members' | 'players' | 'reserved' | 'countdown' | 'locked' | 'history'>
const props = defineProps<{
  party: Room
  room: string
  id: number
  rematch: boolean
  offline: boolean
  race?: boolean
  choices: { index: number; name: string }[]
  leader: string
  subtitle: string
  description: string
  poster?: string
  memberStyle?: (skin: number) => { backgroundImage: string }
}>()
const emit = defineEmits<{
  action: [action: { ready: boolean; vote: number } | { locked: boolean } | { chat: string }]
  exit: []
  rename: [name: string]
}>()
const me = computed(() => props.party.members.find((m) => m.id === props.id))
// Ready can be pressed before the server echoes the latest selection.
const selectedVote = ref<number>()
watch(
  () => props.offline,
  () => {
    selectedVote.value = undefined
  },
)
const host = computed(() => props.party.members[0]?.id === props.id)
const open = computed(() => props.party.players - props.party.members.length - props.party.reserved)
const ready = computed(() => props.party.members.filter((m) => m.ready).length)
const canInvite = computed(() => !props.rematch && !props.party.locked && open.value > 0)
const wide = window.matchMedia('(min-width: 930px) and (min-height: 540px)')
const showPilot = ref(wide.matches)
function resize() {
  showPilot.value = wide.matches
}
wide.addEventListener('change', resize)
const copied = ref('')
let feedback = 0
onUnmounted(() => {
  wide.removeEventListener('change', resize)
  clearTimeout(feedback)
})
async function copy(kind: 'code' | 'link') {
  const url = new URL(location.pathname, location.origin)
  if (props.race) url.searchParams.set('mode', 'race')
  url.searchParams.set('room', props.room)
  const value = kind === 'link' ? url.href : props.room
  try {
    await navigator.clipboard.writeText(value)
    copied.value = kind
    clearTimeout(feedback)
    feedback = window.setTimeout(() => (copied.value = ''), 1800)
  } catch {
    window.prompt(kind === 'link' ? 'Invite link' : 'Room code', value)
  }
}
function choose(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  selectedVote.value = Number(event.target.value)
  emit('action', { vote: selectedVote.value, ready: false })
}
</script>
<template>
  <section v-if="me" class="party" aria-label="Party lobby" :class="{ racing: race }">
    <div class="deck">
      <div class="topline">
        <button class="leave" aria-label="Leave party" title="Leave party" @click="emit('exit')">
          <ArrowLeft />
        </button>
        <h2>{{ rematch ? 'Play again' : 'Party lobby' }}</h2>
        <slot name="settings" :host="host" />
        <div class="sharing">
          <button
            v-if="!rematch || party.locked"
            class="access"
            :disabled="!host || offline"
            :aria-label="host ? (party.locked ? 'Unlock room' : 'Lock room') : undefined"
            :title="party.locked ? 'New players cannot join' : 'Anyone with the code can join'"
            @click="emit('action', { locked: !party.locked })"
          >
            <Lock v-if="party.locked" /><LockOpen v-else />{{
              host
                ? party.locked
                  ? 'Unlock room'
                  : 'Lock room'
                : party.locked
                  ? 'Locked'
                  : 'Code only'
            }}
          </button>
          <button class="code" :aria-label="'Room ' + room + ' · Copy code'" @click="copy('code')">
            <span>Room </span>{{ room }}<Check v-if="copied === 'code'" /><Copy v-else />
          </button>
          <button v-if="!rematch" class="invite" :disabled="!canInvite" @click="copy('link')">
            <Check v-if="copied === 'link'" /><UserPlus v-else />
            {{
              party.locked
                ? 'Locked'
                : !open
                  ? 'Room full'
                  : copied === 'link'
                    ? 'Link copied'
                    : 'Copy invite link'
            }}
          </button>
        </div>
      </div>
      <section class="brief glass">
        <div
          class="poster"
          :style="poster ? { backgroundImage: 'url(' + poster + ')' } : undefined"
        >
          <slot name="art" />
          <span><MapPin /> {{ party.countdown ? 'Up next' : 'Leading vote' }}</span>
          <strong>{{ leader }}</strong>
          <b>{{ subtitle }}</b>
          <p>{{ description }}</p>
        </div>
        <label
          >{{ race ? 'Vote for a race' : 'Vote for an arena' }}
          <span class="select-box">
            <select
              :value="selectedVote ?? me.vote"
              :disabled="offline || choices.length === 1"
              @change="choose"
            >
              <option v-for="choice in choices" :key="choice.index" :value="choice.index">
                {{ choice.name }}
              </option>
            </select>
            <ChevronDown v-if="choices.length > 1" />
          </span>
        </label>
      </section>
      <div v-if="showPilot" class="pilot">
        <slot name="pilot" :me="me" />
        <div class="nameplate"><Crown v-if="host" />{{ me.name }}<Check v-if="me.ready" /></div>
      </div>
      <section class="team glass" aria-label="Players">
        <div class="section-title">
          <Users />Players<span>{{ party.members.length }} of {{ party.players }} players</span>
        </div>
        <div class="lineup" :class="{ crowded: party.players > 5 }">
          <div
            class="person"
            role="group"
            :aria-label="member.name"
            v-for="(member, i) in party.members"
            :key="member.id"
            :class="{ self: member.id === me.id }"
            :style="memberStyle?.(member.skin)"
          >
            <slot name="badge" :member="member" :position="i" />
            <div class="identity">
              <strong
                ><Crown v-if="i === 0" role="img" aria-label="Host" /><bdi>{{ member.name }}</bdi
                ><small v-if="member.id === me.id">You</small></strong
              >
              <slot name="identity" :member="member" :position="i" />
            </div>
            <PlayerName
              v-if="member.id === me.id"
              :name="me.name"
              compact
              online
              :disabled="offline"
              @rename="emit('rename', $event)"
            />
            <b :class="{ ready: member.ready }"
              ><Check v-if="member.ready" />{{ member.ready ? 'Ready' : 'Waiting' }}</b
            >
          </div>
          <div v-for="i in party.reserved" :key="'hold' + i" class="vacancy">
            Seat reserved · Reconnecting
          </div>
          <button
            v-for="i in open"
            :key="'open' + i"
            class="vacancy"
            :disabled="!canInvite"
            @click="copy('link')"
          >
            <Plus v-if="canInvite" />{{ canInvite ? 'Invite player' : 'Bot' }}
          </button>
        </div>
      </section>
      <PartyChat
        class="glass"
        :history="party.history"
        :offline="offline"
        @send="emit('action', { chat: $event })"
      />
      <section class="launch glass" :class="{ starting: party.countdown }">
        <div role="status">
          <p>
            {{
              party.countdown
                ? 'Starting in ' + party.countdown + '…'
                : ready + ' / ' + party.members.length + ' ready'
            }}
          </p>
          <span
            >{{
              party.countdown
                ? leader
                : party.members.length === 1
                  ? 'Ready up to start solo.'
                  : 'Everyone must be ready.'
            }}
            {{ party.players > party.members.length ? 'Bots fill open slots.' : '' }}</span
          >
        </div>
        <button
          class="cta"
          :class="{ cancel: me.ready }"
          :disabled="offline"
          @click="emit('action', { ready: !me.ready, vote: selectedVote ?? me.vote })"
        >
          <X v-if="me.ready" /><Check v-else />{{ me.ready ? 'Cancel ready' : 'Ready up' }}
        </button>
      </section>
    </div>
  </section>
</template>
<style scoped src="./partyLobby.css"></style>
