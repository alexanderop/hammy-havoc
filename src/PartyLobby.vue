<script setup lang="ts">
import { outfit, styles, banners } from './wardrobe'
import PlayerName from './PlayerName.vue'
import CustomGame from './CustomGame.vue'
import { computed, onUnmounted, ref } from 'vue'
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
import { isTeamMode } from './matchRules'
import { teams, teamColors } from './flags'
import RangerBadge from './RangerBadge.vue'
import LockerPilot from './LockerPilot.vue'
import PartyChat from './PartyChat.vue'
import { arenas, maps } from './maps/registry'
import { modes } from './catalog'
import { goal } from './customRules'
import { winningMap, type Party, type Seat, type LobbyAction } from './party'

const props = defineProps<{ party: Party; seat: Seat; rematch: boolean; offline: boolean }>()
const emit = defineEmits<{ action: [action: LobbyAction]; exit: []; rename: [name: string] }>()
const me = computed(() => props.party.members.find((m) => m.id === props.seat.id))
const host = computed(() => props.party.members[0]?.id === props.seat.id)
const leader = computed(() => winningMap(props.party.members.map((m) => m.vote)))
const open = computed(() => props.party.players - props.party.members.length - props.party.reserved)
const ready = computed(() => props.party.members.filter((m) => m.ready).length)
const canInvite = computed(() => !props.rematch && !props.party.locked && open.value > 0)
const available = computed(() =>
  arenas
    .map((arena, i) => ({ arena, i }))
    .filter(({ arena }) => arena.modes.includes(props.party.mode)),
)
const art = new URL('art/', document.baseURI).href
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
  url.searchParams.set('room', props.seat.room)
  const value = kind === 'link' ? url.href : props.seat.room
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
  if (event.target instanceof HTMLSelectElement)
    emit('action', { vote: Number(event.target.value), ready: false })
}
</script>
<template>
  <section
    v-if="me"
    class="party"
    aria-label="Party lobby"
    :style="{ '--scene': 'url(' + art + arenas[leader].backdrop + ')' }"
  >
    <div class="deck">
      <div class="topline">
        <button class="leave" aria-label="Leave party" title="Leave party" @click="emit('exit')">
          <ArrowLeft />
        </button>
        <h2>{{ rematch ? 'Play again' : 'Party lobby' }}</h2>
        <CustomGame
          v-if="party.rules"
          :mode="party.mode"
          :rules="party.rules"
          party
          :guest="!host"
          :offline="offline"
          @apply="emit('action', { rules: $event })"
        />
        <div class="sharing">
          <button
            v-if="!rematch || party.locked"
            class="access"
            :disabled="!host || offline"
            :aria-label="host ? (party.locked ? 'Unlock room' : 'Lock room') : undefined"
            :title="
              party.locked ? 'Only returning players can join' : 'Anyone with the code can join'
            "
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
          <button
            class="code"
            :aria-label="'Room ' + seat.room + ' · Copy code'"
            @click="copy('code')"
          >
            <span>Room </span>{{ seat.room }}<Check v-if="copied === 'code'" /><Copy v-else />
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
          :style="{ backgroundImage: 'url(' + art + arenas[leader].preview + ')' }"
        >
          <span><MapPin /> {{ party.countdown ? 'Up next' : 'Leading vote' }}</span>
          <strong>{{ maps[leader] }}</strong>
          <b>{{ modes[party.mode] }}</b>
          <p>{{ goal(party.mode, party.rules?.target) }}</p>
        </div>
        <label
          >Vote for an arena
          <span class="select-box">
            <select :value="me.vote" :disabled="offline || available.length === 1" @change="choose">
              <option v-for="{ arena, i } in available" :key="i" :value="i">
                {{ arena.name }}
              </option>
            </select>
            <ChevronDown v-if="available.length > 1" />
          </span>
        </label>
      </section>
      <div v-if="showPilot" class="pilot">
        <div class="pad"><div></div></div>
        <LockerPilot idle :pilot-name="me.name" :name="me.name" :skin="me.skin" />
        <div class="nameplate"><Crown v-if="host" />{{ me.name }}<Check v-if="me.ready" /></div>
      </div>
      <section class="team glass" aria-label="Players">
        <div class="section-title">
          <Users />Players<span>{{ party.members.length }} of {{ party.players }} players</span>
        </div>
        <div class="lineup" :class="{ crowded: party.players > 5 }">
          <div
            class="person"
            v-for="(member, i) in party.members"
            :key="member.id"
            :class="{ self: member.id === me.id }"
            :style="{
              backgroundImage:
                'linear-gradient(112deg,' +
                banners[outfit(member.skin).card] +
                '99, #08223888 72%)',
            }"
          >
            <RangerBadge :skin="member.skin" labeled />
            <div class="identity">
              <strong
                ><Crown v-if="i === 0" role="img" aria-label="Host" /><bdi>{{ member.name }}</bdi
                ><small v-if="member.id === me.id">You</small></strong
              >
              <small v-if="outfit(member.skin).title" class="player-title">{{
                styles.title[outfit(member.skin).title]
              }}</small>
              <span
                ><b v-if="isTeamMode(party.mode)" :style="{ color: teamColors[member.id % 2] }"
                  >{{ teams[member.id % 2] }} · </b
                >{{ maps[member.vote] }}</span
              >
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
                ? maps[leader]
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
          @click="emit('action', { ready: !me.ready, vote: me.vote })"
        >
          <X v-if="me.ready" /><Check v-else />{{ me.ready ? 'Cancel ready' : 'Ready up' }}
        </button>
      </section>
    </div>
  </section>
</template>
<style scoped src="./partyLobby.css"></style>
