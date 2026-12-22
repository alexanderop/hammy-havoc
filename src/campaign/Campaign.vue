<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { Options } from '../catalog'
import Match from '../Match.vue'
import { saved } from '../savedSettings'
import type { Mission } from './mission'
import { missionPlayers } from './mission'
import MissionBoard from './MissionBoard.vue'
import { missionAfter, missions } from './missions'
import { movementZoo } from './movementZoo'
import { provingGrounds } from './provingGrounds'

const props = defineProps<{ name: string; skin: number; mission: string }>()
const emit = defineEmits<{ exit: [error?: string]; open: [id: string]; rename: [name: string] }>()
const all = [...missions, provingGrounds, movementZoo]
const mission = shallowRef<Mission | undefined>(all.find(({ id }) => id === props.mission))
const attempt = ref(0)
// `&act=2` starts there. It belongs to the link, so it is gone once the player moves on.
const act = ref(Number(new URLSearchParams(location.search).get('act')) || 1)
const finished = ref(saved('missions'))
const next = computed(() => mission.value && missionAfter(mission.value))
const config = computed<Options>(() => ({
  name: props.name,
  skin: props.skin,
  map: 1,
  mode: 0,
  level: 1,
  players: mission.value ? missionPlayers(mission.value) : 1,
  online: false,
  room: '',
}))
// The address always names what is on screen, so a link or a reload comes back to it.
watch(mission, (now) => {
  const query = new URLSearchParams(location.search)
  query.set('campaign', now?.id ?? '')
  query.delete('act')
  act.value = 1
  history.replaceState(history.state, '', '?' + query.toString().replace(/=(?=&|$)/, ''))
})
function choose(id: string) {
  const found = all.find((other) => other.id === id)
  if (found) mission.value = found
  else emit('open', id)
}
function complete() {
  if (!mission.value || finished.value.includes(mission.value.id)) return
  finished.value = [...finished.value, mission.value.id]
  localStorage.setItem('missions', finished.value.join(','))
}
function leave(error?: string) {
  mission.value = undefined
  if (error) emit('exit', error)
}
</script>
<template>
  <MissionBoard
    v-if="!mission"
    :missions="missions"
    :finished="finished"
    @play="choose"
    @exit="$emit('exit')"
  />
  <template v-else>
    <div class="loading">Landing…</div>
    <Match
      :key="mission.id + attempt"
      :config="config"
      :draft="mission.arena"
      :campaign="mission"
      :act="act"
      :next="next?.title"
      @record="complete"
      @next="mission = next"
      @retry="attempt++"
      @rename="$emit('rename', $event)"
      @exit="leave"
    />
  </template>
</template>
