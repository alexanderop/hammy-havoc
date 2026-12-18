<script setup lang="ts">
import { ref } from 'vue'
import { Shirt, X } from '@lucide/vue'
import { helmetIndex, isTracker, lookName } from './catalog'
import type { Progress } from './wardrobe'
import LockerPilot from './LockerPilot.vue'
import PilotOptions from './PilotOptions.vue'
import Wardrobe from './Wardrobe.vue'

const props = defineProps<{
  me: { name: string; skin: number }
  progress: Progress
  offline: boolean
}>()
const emit = defineEmits<{ equip: [skin: number]; rename: [name: string] }>()
const dialog = ref<HTMLDialogElement>()
const draft = ref(0)
const design = ref(0)
const editing = ref(false)
function preview(skin: number) {
  draft.value = skin
  if (!isTracker(skin)) design.value = helmetIndex(skin)
}
function open() {
  preview(props.me.skin)
  editing.value = true
  dialog.value?.showModal()
}
function apply() {
  if (props.offline) return
  emit('equip', draft.value)
  dialog.value?.close()
}
</script>
<template>
  <button class="change-look" aria-haspopup="dialog" :disabled="offline" @click="open">
    <Shirt /> Change look
  </button>
  <dialog ref="dialog" @close="editing = false" aria-label="Change look" @keydown.stop>
    <template v-if="editing">
      <div class="preview">
        <LockerPilot idle :skin="draft" :name="lookName(draft)" :pilot-name="me.name" />
        <strong>{{ lookName(draft) }}</strong>
      </div>
      <div class="editor">
        <div class="heading">
          Your locker
          <button aria-label="Cancel look changes" @click="dialog?.close()"><X /></button>
        </div>
        <Wardrobe
          party
          :skin="draft"
          :name="me.name"
          :progress="progress"
          @equip="preview"
          @ready="apply"
          @rename="emit('rename', $event)"
        >
          <PilotOptions :skin="draft" :design="design" @equip="preview" />
        </Wardrobe>
      </div>
    </template>
  </dialog>
</template>
<style scoped>
.change-look {
  color: var(--ice);
  white-space: nowrap;
}
dialog {
  white-space: normal;
  margin: auto;
  padding: 0;
  width: min(820px, 96vw);
  max-width: 96vw;
  height: min(650px, 94dvh);
  max-height: 94dvh;
  border: 1px solid #649cbf;
  border-radius: 16px;
  color: white;
  background: #061b32;
  overflow: hidden;
}
dialog::backdrop {
  background: #001125bf;
  backdrop-filter: blur(5px);
}
dialog[open] {
  display: grid;
  grid-template-columns: 44% 56%;
}
.preview {
  background: radial-gradient(ellipse at 50% 62%, #3595aa, #143f61 55%, #091d33);
  display: grid;
  position: relative;
  place-items: end center;
  text-align: center;
  padding: 10px;
}
.preview strong {
  font-size: 14px;
}
.editor {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  padding: 12px 16px 18px;
}
.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font: italic 900 29px var(--bold);
  text-transform: uppercase;
  margin-bottom: 8px;
}
.heading button {
  height: 36px;
  width: 36px;
  font-size: 17px;
}
.editor :deep(.closet) {
  gap: 10px;
  font-size: 14px;
  flex: 1;
}
.editor :deep(.rack) {
  flex: 1;
}
.editor :deep(h3) {
  font-size: 13px;
  margin: 12px 0 8px;
}
.editor :deep(.pilots button) {
  height: 42px;
  font-size: 17px;
}
.editor :deep(.pilots svg) {
  height: 28px;
  width: 30px;
}
.editor :deep(.helmets button) {
  font-size: 15px;
  height: 68px;
}
.editor :deep(.helmets svg.ranger-badge) {
  height: 38px;
}
.editor :deep(.paints button) {
  height: 32px;
}
.editor :deep(.paints button[aria-pressed='true']) {
  outline-width: 2px;
}
.editor :deep(.paints svg) {
  height: 19px;
  width: 19px;
}
.editor :deep(.paints),
.editor :deep(.helmets) {
  gap: 7px;
}
.editor :deep(.tools-row button) {
  height: 40px;
  font-size: 13px;
}
.editor :deep(.tools-row .cta) {
  font-size: 19px;
}
@media (max-width: 640px) {
  dialog[open] {
    grid-template-columns: 100%;
    grid-template-rows: 30% 70%;
    height: 94dvh;
  }
  .preview {
    padding: 2px;
  }
  .editor {
    padding: 6px 10px 12px;
  }
  .heading {
    position: absolute;
    inset: 8px 8px auto 12px;
    font-size: 20px;
    align-items: start;
  }
  .editor :deep(.closet) {
    gap: 7px;
  }
}
</style>
