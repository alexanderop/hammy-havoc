<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Options } from '../catalog'
import Match from '../Match.vue'
import { firstContact } from './firstContact'
import { missionPlayers } from './mission'
import { provingGrounds } from './provingGrounds'

const props = defineProps<{ name: string; skin: number; mission: string }>()
defineEmits<{ exit: [error?: string]; rename: [name: string] }>()
const mission = props.mission === firstContact.id ? firstContact : provingGrounds
const attempt = ref(0)
const config = computed<Options>(() => ({
  name: props.name,
  skin: props.skin,
  map: 1,
  mode: 0,
  level: 1,
  players: missionPlayers(mission),
  online: false,
  room: '',
}))
</script>
<template>
  <div class="loading">Landing…</div>
  <Match
    :key="attempt"
    :config="config"
    :draft="mission.arena"
    :campaign="mission"
    @retry="attempt++"
    @rename="$emit('rename', $event)"
    @exit="$emit('exit', $event)"
  />
</template>
