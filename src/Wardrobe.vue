<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Shuffle, Lock, Save, Undo2, Trash2, Trophy } from '@lucide/vue'
import {
  outfit,
  styles,
  banners,
  hero,
  presets,
  dress,
  surprise,
  allowed,
  validLook,
  rewards,
  type Part,
  type Progress,
} from './wardrobe'
import { lookName } from './catalog'
import PlayerName from './PlayerName.vue'
import RangerBadge from './RangerBadge.vue'

const props = defineProps<{ skin: number; name: string; progress: Progress; party?: boolean }>()
const emit = defineEmits<{ equip: [skin: number]; ready: []; rename: [name: string] }>()
function switchTab(name: string) {
  tab.value = name
  status.value = ''
}
const tab = ref('Pilot')
const tabs = ['Pilot', 'Heroes', 'Style', 'Identity', 'Saved', 'Rewards']
const kit = computed(() => outfit(props.skin))
const previous = ref<number>()
const status = ref('')
const key = (index: number) => 'outfit.' + index
const slots = ref(
  Array.from({ length: 3 }, (_, i) => {
    const text = localStorage.getItem(key(i))
    const id = text === null ? null : Number(text)
    return validLook(id) ? id : null
  }),
)
const sections: { key: Part; name: string }[] = [
  { key: 'accent', name: 'Secondary color' },
  { key: 'visor', name: 'Visor' },
  { key: 'finish', name: 'Armor finish' },
  { key: 'helm', name: 'Headgear' },
  { key: 'cape', name: 'Cape' },
  { key: 'back', name: 'Back accessory' },
  { key: 'crest', name: 'Chest emblem' },
  { key: 'fun', name: 'Costume' },
  { key: 'trail', name: 'Footsteps' },
  { key: 'pose', name: 'Victory pose' },
  { key: 'title', name: 'Player title' },
  { key: 'card', name: 'Player card' },
]
function apply(next: number) {
  if (!allowed(next, props.progress) || next === props.skin) return
  previous.value = props.skin
  emit('equip', next)
  status.value = ''
}
function choose(field: Part, event: Event) {
  if (event.target instanceof HTMLSelectElement)
    apply(dress(props.skin, { [field]: Number(event.target.value) }))
}
function save(i: number, skin: number | null) {
  slots.value[i] = skin
  if (skin === null) localStorage.removeItem(key(i))
  else localStorage.setItem(key(i), String(skin))
  status.value = 'Slot ' + (i + 1) + (skin === null ? ' cleared' : ' saved')
}
function locked(key: Part, index: number) {
  const reward = rewards.find((r) => r.part === key && r.index === index)
  return reward && props.progress[reward.key] < reward.target
}
</script>
<template>
  <div class="closet">
    <div role="group" aria-label="Locker sections" class="tabs">
      <button
        v-for="name in tabs"
        :key="name"
        :aria-pressed="tab === name"
        @click="switchTab(name)"
      >
        {{ name }}
      </button>
    </div>
    <div :key="tab" class="rack">
      <slot v-if="tab === 'Pilot'" />
      <template v-else-if="tab === 'Heroes'">
        <div class="gallery">
          <button
            v-for="(preset, i) in presets"
            :key="i"
            :aria-label="styles.suit[i + 1]"
            :aria-pressed="kit.suit === i + 1"
            :style="{ '--tone': banners[preset.card] }"
            @click="apply(dress(hero(i + 1), { title: kit.title }))"
          >
            <RangerBadge :skin="hero(i + 1)" /><strong>{{ styles.suit[i + 1] }}</strong>
          </button>
        </div>
        <button class="reset" @click="apply(0)">Reset to original Ranger</button>
      </template>
      <template v-else-if="tab === 'Style' || tab === 'Identity'">
        <div v-if="tab === 'Identity'" class="banner" :style="{ '--tone': banners[kit.card] }">
          <RangerBadge :skin="skin" />
          <div>
            <strong>{{ name }}</strong><small>{{
              kit.title ? styles.title[kit.title] : lookName(skin)
            }}</small>
          </div>
          <PlayerName compact :name="name" @rename="emit('rename', $event)" />
        </div>
        <label
          v-for="item in tab === 'Style' ? sections.slice(0, 9) : sections.slice(9)"
          :key="item.key"
          >{{ item.name }}
          <select :value="kit[item.key]" @change="choose(item.key, $event)">
            <option
              v-for="(label, i) in styles[item.key]"
              :key="label"
              :value="i"
              :disabled="locked(item.key, i)"
            >
              {{ label }}{{ locked(item.key, i) ? ' · Locked' : '' }}
            </option>
          </select>
        </label>
        <p v-if="party">Apply your look to show it to the party.</p>
        <p v-else-if="tab === 'Identity'">
          Choose Victory above your pilot to rehearse the celebration.
        </p>
        <p v-else>Preview Footsteps with Run. See Rewards for locked styles.</p>
      </template>
      <template v-else-if="tab === 'Saved'">
        <div class="slot" v-for="(look, i) in slots" :key="i">
          <b>0{{ i + 1 }}</b>
          <div>
            <strong>{{ look === null ? 'Empty slot' : lookName(look) }}</strong>
            <small v-if="look !== null"
              >{{ styles.visor[outfit(look).visor] }} · {{ styles.cape[outfit(look).cape] }}</small
            >
          </div>
          <button v-if="look !== null" :aria-label="'Wear outfit ' + (i + 1)" @click="apply(look)">
            Wear
          </button>
          <button
            :aria-label="'Save outfit ' + (i + 1)"
            :disabled="look === skin"
            @click="save(i, skin)"
          >
            <Save />Save
          </button>
          <button
            v-if="look !== null"
            :aria-label="'Clear outfit ' + (i + 1)"
            @click="save(i, null)"
          >
            <Trash2 />
          </button>
        </div>
        <p role="status">{{ status || 'Save the current look in any slot on this browser.' }}</p>
      </template>
      <template v-else>
        <div class="reward" v-for="r in rewards" :key="r.hint">
          <Lock v-if="progress[r.key] < r.target" /><Trophy v-else />
          <div>
            <strong>{{ styles[r.part][r.index] }}</strong><small>{{ r.hint }}</small>
          </div>
          <button
            v-if="progress[r.key] >= r.target"
            :aria-label="'Equip ' + styles[r.part][r.index]"
            :disabled="kit[r.part] === r.index"
            @click="apply(dress(skin, { [r.part]: r.index }))"
          >
            {{ kit[r.part] === r.index ? 'On' : 'Equip' }}
          </button>
          <span v-else>{{ progress[r.key] }} / {{ r.target }}</span>
        </div>
      </template>
    </div>
    <div class="tools-row">
      <button aria-label="Randomize outfit" @click="apply(surprise(progress))">
        <Shuffle />Randomize
      </button>
      <button
        aria-label="Undo outfit change"
        :disabled="previous === undefined"
        @click="previous !== undefined && apply(previous)"
      >
        <Undo2 />
      </button>
      <button class="cta" @click="emit('ready')">
        <Check />{{ party ? 'Apply look' : 'Ready' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.closet {
  display: flex;
  flex-direction: column;
  gap: 12rem;
  clear: both;
  min-height: 0;
  font: 800 max(13px, 17rem)/1.15 'Nunito Sans';
}
.tabs,
.gallery {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6rem;
}
.tabs button,
.tools-row button:not(.cta),
.slot button,
.reward button,
.reset {
  padding: 7rem;
  background: #204265;
  border: 1px solid #6aa6d450;
  border-radius: 6px;
  min-height: 32px;
}
button[aria-pressed='true'] {
  border-color: #71eeff;
  box-shadow: inset 0 0 0 1px var(--ice);
  background: #095a7b;
  color: #b1ffff;
}
.rack {
  overflow: auto;
  scrollbar-width: thin;
  padding: 4px;
  overscroll-behavior: contain;
}
.tools-row {
  display: flex;
  gap: 8rem;
}
.tools-row button {
  min-width: 32px;
}
.tools-row .cta {
  margin: 0;
  height: clamp(38px, 61rem, 60px);
  min-width: 0;
  flex: 1;
  font-size: max(20px, 29rem);
}
.gallery {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rem;
}
.gallery button,
.banner {
  position: relative;
  display: flex;
  align-items: center;
  background: linear-gradient(130deg, var(--tone), #0a1e36 88%);
  border: 1px solid #ffffff50;
  overflow: hidden;
  border-radius: 9px;
  padding: 8rem;
  gap: 6rem;
}
.gallery button {
  min-height: 60px;
  font: 700 max(16px, 22rem)/1 var(--bold);
  text-align: left;
  justify-content: start;
}
.gallery button[aria-pressed='true'] {
  outline: 2px solid var(--ice);
}
.gallery svg {
  height: auto;
  width: 36%;
}
.banner {
  margin: 8px 0;
  padding: 16rem;
  font-size: max(17px, 24rem);
  gap: 15rem;
  overflow-wrap: anywhere;
}
.banner div {
  flex: 1;
}
.banner svg {
  height: 74rem;
}
label,
.slot,
.reward {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  gap: 7rem;
  padding: 9rem 0;
  border-bottom: 1px solid #ffffff22;
  min-height: 42px;
}
select {
  font: inherit;
  width: 51%;
  padding: 7rem;
  color: #fff;
  border: 1px solid #71cfff77;
  background: #09233d;
  border-radius: 6px;
  min-height: 32px;
}
.slot div,
.reward div {
  flex: 1;
  overflow-wrap: anywhere;
}
small {
  display: block;
  color: #c7e9ff;
  font: 700 max(12px, 14rem) 'Nunito Sans';
  margin-top: 4px;
}
.reward span,
.reward svg,
.slot b {
  color: #ffdc76;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
.reset {
  width: 100%;
  margin-top: 10rem;
}
@media (max-aspect-ratio: 9/10) {
  .tabs button,
  .tools-row button:not(.cta) {
    min-height: 26px;
  }
  .closet {
    gap: 7rem;
  }
}
</style>
