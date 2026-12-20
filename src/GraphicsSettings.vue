<script setup lang="ts">
import { ref } from 'vue'
import { profiles, type Profile } from './graphics'
import { saved } from './savedSettings'

const emit = defineEmits<{ change: [profile: Profile, replay: boolean] }>()
const profile = ref(saved('arenaGraphics'))
const replay = ref(saved('arenaReplay') === 'on')
const hints = {
  Competitive: 'Prioritize frame rate with lighter shadows and effects.',
  Balanced: 'Target 60 FPS with adaptive resolution and reflections.',
  Mobile: 'Target 60 FPS with a smaller image and fewer effects.',
  Ultra: 'Sharper edges, longer detail range and richer reflections.',
}
function select(name: Profile) {
  profile.value = name
  save()
}
function save() {
  localStorage.setItem('arenaGraphics', profile.value)
  localStorage.setItem('arenaReplay', replay.value ? 'on' : 'off')
  emit('change', profile.value, replay.value)
}
</script>
<template>
  <fieldset class="graphics">
    <legend>Arena graphics</legend>
    <div class="presets">
      <button
        v-for="name in profiles"
        :key="name"
        type="button"
        :aria-pressed="profile === name"
        @click="select(name)"
      >
        {{ name }}
      </button>
    </div>
    <small>{{ hints[profile] }}</small>
    <label><input type="checkbox" v-model="replay" @change="save" />Replay my elimination</label>
    <small v-if="replay">Slow motion from your view during respawn. Uses extra memory.</small>
  </fieldset>
</template>
<style scoped>
.graphics {
  margin: 12px 0;
  padding: 10px 12px;
  min-width: 0;
  border: 1px solid #86d8ff55;
  border-radius: 12px;
  background: #05183177;
  text-align: left;
  font:
    700 clamp(13px, 17rem, 18px)/1.3 'Nunito Sans',
    sans-serif;
}
legend {
  color: var(--ice);
  padding: 0 6px;
  font-weight: 900;
}
.presets {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.graphics button {
  flex: 1;
  padding: 9px 5px;
  font: inherit;
  font-size: clamp(12px, 15rem, 16px);
  min-height: 38px;
  border-radius: 7px;
  color: #d5eeff;
  background: #203b64;
  box-shadow: none;
}
.graphics button[aria-pressed='true'] {
  background: #74edff;
  color: #071d3b;
}
small {
  display: block;
  margin-top: 6px;
  color: #c6def2;
  font-size: max(12px, 0.85em);
}
label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 9px 0 0;
  min-height: 30px;
  cursor: pointer;
}
input {
  width: 18px;
  height: 18px;
  margin: 0;
  padding: 0;
  cursor: pointer;
}
</style>
