<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Check, Pencil, UserRound } from '@lucide/vue'
import { cleanName, nameLimit } from './names'

const props = defineProps<{
  name: string
  compact?: boolean
  disabled?: boolean
  online?: boolean
  profile?: boolean
}>()
const emit = defineEmits<{ rename: [name: string] }>()
const draft = ref('')
const chosen = computed(() => cleanName(draft.value))
const editing = ref(false)
const modal = ref<HTMLDialogElement>()
const field = ref<HTMLInputElement>()
async function edit() {
  draft.value = props.name
  editing.value = true
  await nextTick()
  modal.value?.showModal()
  field.value?.select()
}
function submit() {
  if (!chosen.value || props.disabled) return
  if (chosen.value !== props.name) emit('rename', chosen.value)
  modal.value?.close()
}
</script>
<template>
  <button
    type="button"
    class="player-name"
    :class="{ compact, nametag: profile }"
    aria-label="Change name"
    :title="'Change name · ' + name"
    :disabled="disabled"
    @click="edit"
  >
    <template v-if="!compact"
      ><UserRound /><bdi>{{ props.name }}</bdi></template
    >
    <Pencil />
  </button>
  <Teleport to="body">
    <dialog
      v-if="editing"
      ref="modal"
      aria-labelledby="rename-title"
      @close="editing = false"
      @keydown.stop
      @keyup.stop
    >
      <form @submit.prevent="submit">
        <h2 id="rename-title">Change name</h2>
        <label
          ><span
            >Player name
            <small aria-hidden="true">{{ draft.length }} / {{ nameLimit }}</small></span
          >
          <input
            ref="field"
            v-model="draft"
            :maxlength="nameLimit"
            autocomplete="nickname"
            enterkeyhint="done"
            autocapitalize="off"
            spellcheck="false"
            autofocus
            required
        /></label>
        <p>
          {{
            !chosen
              ? 'Enter a name to continue.'
              : online
                ? 'Everyone in the room will see your new name. Duplicate names get a number.'
                : 'Saved on this browser for future games.'
          }}
        </p>
        <div>
          <button type="button" @click="modal?.close()">Cancel</button>
          <button type="submit" :disabled="!chosen || disabled"><Check />Save name</button>
        </div>
      </form>
    </dialog>
  </Teleport>
</template>
<style scoped>
button.player-name {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 34px;
  padding: 4px 12px;
  max-width: 100%;
  border-radius: 9px;
  border: 1px solid #78cbea96;
  background: #082441ec;
  color: #fff;
  font:
    900 15px/1.2 'Nunito Sans',
    sans-serif;
  text-transform: none;
  letter-spacing: normal;
}
.player-name bdi {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.player-name svg {
  width: 16px;
  height: 16px;
  color: var(--ice);
}
button.compact {
  padding: 0;
  min-width: 30px;
  min-height: 30px;
  background: #0b2949a8;
  border-color: #76deff66;
}
button.nametag {
  position: absolute;
  top: 10%;
  left: 50%;
  translate: -50% 0;
  z-index: 3;
  max-width: 90%;
  font-size: clamp(13px, 22rem, 20px);
  min-height: clamp(30px, 47rem, 46px);
  box-shadow: 0 3px 6px #00112660;
}
@media (max-aspect-ratio: 9/10) {
  button.nametag {
    top: 4%;
    left: 0;
    translate: 0;
    max-width: 39%;
    padding: 4px 7px;
    gap: 4px;
  }
  button.nametag svg:first-child {
    display: none;
  }
}
dialog {
  background: linear-gradient(145deg, #13395a, #07192f 70%);
  width: min(380px, 94vw);
  max-width: 94vw;
  max-height: 92dvh;
  border: 1px solid #6ab3dc;
  border-radius: 16px;
  box-shadow: 0 22px 65px #0009;
  padding: clamp(16px, 4vw, 24px);
  color: white;
  font:
    800 16px/1.35 'Nunito Sans',
    sans-serif;
  text-align: left;
}
dialog::backdrop {
  background: #010e25bf;
  backdrop-filter: blur(4px);
}
h2 {
  font: italic 900 32px/1 var(--bold);
  margin: 0 0 18px;
}
label {
  margin: 0;
  font:
    800 15px 'Nunito Sans',
    sans-serif;
}
span,
div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
small {
  font-size: 13px;
  color: var(--ice);
}
input {
  padding: 10px 12px;
  margin: 6px 0 0;
  font: 800 18px 'Nunito Sans';
  border: 1px solid #5b86a1;
  background: #04162c;
  border-radius: 8px;
}
input:focus {
  outline: 2px solid var(--ice);
}
p {
  font-size: 14px;
  color: #c5def5;
  margin: 12px 0 20px;
}
dialog button {
  border-radius: 8px;
  min-height: 42px;
  padding: 0 16px;
  background: #d6eeff18;
}
button[type='submit'] {
  background: linear-gradient(#ffeb68, #ffc229);
  color: var(--ink);
  flex: 1;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
</style>
