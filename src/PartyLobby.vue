<script setup lang="ts">
import { computed } from 'vue'
import PartyMaps from './PartyMaps.vue'
import PartyLocker from './PartyLocker.vue'
import { outfit, styles, banners, type Progress } from './wardrobe'
import CustomGame from './CustomGame.vue'
import { isTeamMode } from './matchRules'
import { teams, teamColors } from './flags'
import RangerBadge from './RangerBadge.vue'
import LockerPilot from './LockerPilot.vue'
import PartyRoom from './PartyRoom.vue'
import { arenas, maps } from './maps/registry'
import { modes } from './catalog'
import { goal } from './customRules'
import { winningMap, type Party, type Seat, type LobbyAction } from './party'

const props = defineProps<{
  party: Party
  seat: Seat
  progress?: Progress | undefined
  rematch: boolean
  offline: boolean
}>()
const emit = defineEmits<{ action: [action: LobbyAction]; exit: []; rename: [name: string] }>()
const leader = computed(() => winningMap(props.party.members.map((m) => m.vote)))
const choices = computed(() =>
  arenas
    .map((arena, index) => ({ name: arena.name, index }))
    .filter(({ index }) => arenas[index].modes.includes(props.party.mode)),
)
const art = new URL('art/', document.baseURI).href
function memberStyle(skin: number) {
  return {
    backgroundImage: 'linear-gradient(112deg,' + banners[outfit(skin).card] + '99, #08223888 72%)',
  }
}
</script>
<template>
  <PartyRoom
    :party="party"
    :arena="party"
    :room="seat.room"
    :id="seat.id"
    :rematch="rematch"
    :offline="offline"
    :style="{ '--scene': 'url(' + art + arenas[leader].backdrop + ')' }"
    :choices="choices"
    :leader="maps[leader]"
    :subtitle="modes[party.mode]"
    :description="goal(party.mode, party.rules?.target)"
    :poster="art + arenas[leader].preview"
    :member-style="memberStyle"
    @action="emit('action', 'vote' in $event ? { ...$event, revision: party.revision } : $event)"
    @mode="emit('action', { mode: $event })"
    @pin="emit('action', { pin: $event })"
    @size="emit('action', { players: $event })"
    @exit="emit('exit')"
    @rename="emit('rename', $event)"
  >
    <template #look="{ me }">
      <PartyLocker
        v-if="progress"
        :me="me"
        :progress="progress"
        :offline="offline"
        @equip="emit('action', { skin: $event })"
        @rename="emit('rename', $event)"
      />
    </template>
    <template #maps>
      <PartyMaps
        :leader="leader"
        :mode="party.mode"
        :choices="choices"
        :pinned="party.pinned"
        :offline="offline"
        @pin="emit('action', { pin: $event })"
      />
    </template>
    <template #settings="{ host }">
      <CustomGame
        v-if="party.rules"
        :mode="party.mode"
        :rules="party.rules"
        party
        :guest="!host"
        :offline="offline"
        @apply="emit('action', { rules: $event })"
      />
    </template>
    <template #pilot="{ me }">
      <div class="pad"><div></div></div>
      <LockerPilot idle :pilot-name="me.name" :name="me.name" :skin="me.skin" />
    </template>
    <template #badge="{ member }">
      <RangerBadge :skin="member.skin" labeled />
    </template>
    <template #identity="{ member }">
      <small v-if="outfit(member.skin).title" class="player-title">{{
        styles.title[outfit(member.skin).title]
      }}</small>
      <span
        ><b v-if="isTeamMode(party.mode)" :style="{ color: teamColors[member.id % 2] }"
          >{{ teams[member.id % 2] }} · </b
        >{{ maps[member.vote] }}</span
      >
    </template>
  </PartyRoom>
</template>
