<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, nextTick } from 'vue'
import { Keyboard, RotateCcw, X } from '@lucide/vue'
import {
  actions,
  conflicts,
  defaults,
  overlaps,
  responseDefaults,
  turnDistance,
  label,
  sections,
  validCode,
  type Action,
  type Preset,
} from './arenaControls'
import { useArenaControls } from './useArenaControls'

defineProps<{ training?: boolean }>()
const emit = defineEmits<{ calibrate: [] }>()
function calibrate() {
  panel.value?.close()
  emit('calibrate')
}
const { settings, keys } = useArenaControls()
const panel = ref<HTMLDialogElement>()
const cancelMove = ref<HTMLButtonElement>()
let previousButton: HTMLButtonElement | undefined
const capture = shallowRef<{ action: Action; slot: number }>()
const conflict = shallowRef<{ code: string; owners: Action[] }>()
const message = ref('')
const presets: Preset[] = ['Standard', 'Gaming']
const tabs = ['Mouse', 'Gameplay', 'Keybindings'] as const
const tab = ref<(typeof tabs)[number]>('Mouse')
const behaviours = [
  ['toggleAim', 'Aim'],
  ['toggleSprint', 'Sprint'],
  ['toggleCrouch', 'Crouch'],
] as const
const distance = computed(() => turnDistance(settings.look, settings.dpi))
function numberField(event: Event, field: 'dpi' | 'look' | 'aim' | 'sniper' | 'high' | 'distance') {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const value = input.valueAsNumber
  if (Number.isFinite(value) && value > 0) {
    if (field === 'dpi') settings.dpi = Math.max(50, Math.min(64_000, Math.round(value)))
    else if (field === 'look' || field === 'distance') {
      const look = field === 'distance' ? turnDistance(value, settings.dpi) : value
      settings.look = Math.max(1, Math.min(180, Math.round(look * 100) / 100))
    } else settings[field] = Math.max(20, Math.min(180, Math.round(value)))
  }
  input.value = field === 'distance' ? distance.value.toFixed(2) : String(settings[field])
}
const sliders = [
  ['look', 'Look sensitivity'],
  ['aim', 'Aiming sensitivity'],
  ['sniper', 'Sniper 4×'],
  ['high', 'Sniper 8×'],
] as const
const custom = computed(() => {
  const base = defaults(settings.preset)
  return actions.some((a) => settings.bindings[a.id].some((code, n) => code !== base[a.id][n]))
})
function preset(name: Preset) {
  // Presets only replace mouse shortcuts. Keep unrelated keyboard edits.
  const next = defaults(name)
  for (const a of actions) {
    const pair = settings.bindings[a.id]
    for (const slot of [0, 1])
      if (['Mouse1', 'Mouse3', 'Mouse4'].includes(pair[slot])) pair[slot] = ''
  }
  for (const id of ['grenade', 'grapple', 'toggleZoom'] as const) {
    const button = next[id][1]
    if (!button) continue
    const pair = settings.bindings[id]
    if (!pair[1]) pair[1] = button
    else if (!pair[0]) pair[0] = button
  }
  settings.preset = name
  message.value = name + ' mouse shortcuts applied.'
}
function reset() {
  Object.assign(settings, {
    ...responseDefaults,
    preset: 'Gaming',
    bindings: defaults('Gaming'),
  })
  message.value = 'Default controls restored.'
}
function resetRow(action: Action) {
  const pair = defaults(settings.preset)[action.id]
  for (const key of pair) {
    if (!key) continue
    const owner = conflicts(settings.bindings, action, key)[0]
    if (owner) {
      message.value = label(key) + ' is in use by ' + owner.name + '. Move it first.'
      return
    }
  }
  settings.bindings[action.id] = pair
  message.value = action.name + ' restored.'
}
function start(action: Action, slot: number) {
  previousButton =
    document.activeElement instanceof HTMLButtonElement ? document.activeElement : undefined
  capture.value = { action, slot }
  message.value = ''
}
function cancel() {
  const previous = previousButton
  previousButton = undefined
  if (previous && panel.value?.open) void nextTick(() => previous.focus({ preventScroll: true }))
  capture.value = undefined
  conflict.value = undefined
  message.value = ''
}
function assign(code: string, move = false) {
  const selection = capture.value
  if (!selection) return
  const { action, slot } = selection
  if (code && !validCode(code)) {
    message.value = 'That input is reserved. Try another key or button.'
    return
  }
  const owners = code ? conflicts(settings.bindings, action, code) : []
  if (owners.length > 0 && !move) {
    conflict.value = { code, owners }
    void nextTick(() => cancelMove.value?.focus())
    return
  }
  for (const owner of owners) {
    const pair = settings.bindings[owner.id]
    for (const index of [0, 1]) {
      if (!overlaps(pair[index], code)) continue
      pair[index] =
        pair[index] === 'Wheel' && code !== 'Wheel'
          ? code === 'WheelUp'
            ? 'WheelDown'
            : 'WheelUp'
          : ''
    }
  }
  const pair = settings.bindings[action.id]
  if (code && overlaps(pair[1 - slot], code)) pair[1 - slot] = pair[slot]
  pair[slot] = code
  cancel()
  message.value = action.name + (code ? ' bound to ' + label(code) : ' binding cleared')
}
function onKey(e: KeyboardEvent) {
  if (!panel.value?.open) return
  e.stopPropagation()
  if (e.code === 'Escape') {
    e.preventDefault()
    if (capture.value) cancel()
    else panel.value.close()
  } else if (capture.value && !conflict.value) {
    e.preventDefault()
    if (!e.repeat) assign(e.code === 'Delete' || e.code === 'Backspace' ? '' : e.code)
  }
}
function mouse(e: MouseEvent) {
  if (!capture.value || conflict.value) return
  e.preventDefault()
  assign('Mouse' + e.button)
}
function wheel(e: WheelEvent) {
  if (!capture.value || conflict.value || !e.deltaY) return
  e.preventDefault()
  assign(e.deltaY < 0 ? 'WheelUp' : 'WheelDown')
}
function open() {
  cancel()
  tab.value = 'Mouse'
  panel.value?.showModal()
  panel.value?.querySelector('.scroll')?.scrollTo(0, 0)
  window.addEventListener('keydown', onKey, true)
}
function cleanup() {
  window.removeEventListener('keydown', onKey, true)
  cancel()
}
onUnmounted(cleanup)
</script>
<template>
  <button type="button" class="join" aria-haspopup="dialog" @click="open">
    <Keyboard />Keyboard &amp; Mouse
  </button>
  <Teleport to="body">
    <dialog
      ref="panel"
      class="bindings"
      aria-label="Keyboard & Mouse"
      @close="cleanup"
      @contextmenu.prevent
      @auxclick.prevent
      @mouseup="$event.button > 2 && $event.preventDefault()"
    >
      <header :inert="!!capture">
        <span><Keyboard />Keyboard &amp; Mouse</span
        ><button aria-label="Close controls" @click="panel?.close()"><X /></button>
      </header>
      <div class="options tabs" :inert="!!capture">
        <button v-for="name in tabs" :key="name" :aria-pressed="tab === name" @click="tab = name">
          {{ name }}
        </button>
      </div>
      <div :key="tab" class="scroll" :inert="!!capture">
        <template v-if="tab === 'Mouse'">
          <h3>Mouse preset <small v-if="custom">Custom</small></h3>
          <div class="options">
            <button
              v-for="name in presets"
              :key="name"
              :aria-pressed="settings.preset === name"
              @click="preset(name)"
            >
              {{ name }}<small>{{ name === 'Standard' ? '3 buttons' : '5 buttons' }}</small>
            </button>
          </div>
          <p>
            Grenade · {{ keys('grenade') }} &nbsp; Grapple · {{ keys('grapple') }} &nbsp; Zoom ·
            {{ keys('toggleZoom') }}
          </p>
          <h3>
            Mouse response
            <small>{{ distance.toFixed(1) }} cm / 360° at {{ settings.dpi }} DPI</small>
          </h3>
          <div class="slider" v-for="[field, title] in sliders" :key="field">
            <span>{{ title }}</span>
            <input
              type="range"
              :min="field === 'look' ? 1 : 20"
              :step="field === 'look' ? 0.01 : 1"
              max="180"
              :aria-label="title"
              v-model.number="settings[field]"
            />
            <input
              type="number"
              :min="field === 'look' ? 1 : 20"
              :step="field === 'look' ? 0.01 : 1"
              max="180"
              :aria-label="title + ' value'"
              :value="settings[field]"
              @change="numberField($event, field)"
            />%
          </div>
          <p>Zoom multipliers adjust the speed after magnification.</p>
          <h3>Calibrate a full turn</h3>
          <div class="options calibration">
            <label
              >Mouse DPI
              <input
                type="number"
                min="50"
                max="64000"
                :value="settings.dpi"
                @change="numberField($event, 'dpi')"
            /></label>
            <label
              >cm / 360°
              <input
                type="number"
                min="0.01"
                step="0.01"
                :value="distance.toFixed(2)"
                @change="numberField($event, 'distance')"
            /></label>
          </div>
          <p>
            Enter your DPI, then set the distance you want for a full turn. Check the estimate in
            training by aiming at a landmark and turning back to it.
          </p>
          <button v-if="training" @click="calibrate">Measure a turn in training</button>
          <div class="checks">
            <label><input type="checkbox" v-model="settings.invert" />Invert vertical axis</label>
            <label><input type="checkbox" v-model="settings.raw" />Raw mouse input</label>
          </div>
          <p>
            Raw input requests unaccelerated movement when the browser locks the pointer. The
            estimate assumes raw input.
          </p>
        </template>
        <template v-else-if="tab === 'Gameplay'">
          <h3>On foot</h3>
          <div class="behaviour" v-for="[field, name] in behaviours" :key="field">
            <span>{{ name }}</span>
            <button
              v-for="mode in ['Hold', 'Toggle']"
              :key="mode"
              :aria-label="name + ' ' + mode"
              :aria-pressed="settings[field] === (mode === 'Toggle')"
              :disabled="field === 'toggleSprint' && settings.autoSprint"
              @click="settings[field] = mode === 'Toggle'"
            >
              {{ mode }}
            </button>
          </div>
          <label><input type="checkbox" v-model="settings.autoSprint" />Automatic sprint</label>
          <p>Run when moving forward. Press {{ keys('dash') }} to dash.</p>
          <h3>Sights</h3>
          <label
            ><input
              type="checkbox"
              v-model="settings.sniperHybrid"
              :disabled="settings.toggleAim"
            />Tap to cycle sniper zoom in Hold mode</label
          >
          <p>Use {{ keys('toggleZoom') }} to change magnification while aiming.</p>
          <label><input type="checkbox" v-model="settings.lowered" />Lowered crosshair</label>
        </template>
        <template v-else>
          <div class="row heading">
            <strong>Action</strong><span>Primary</span><span>Secondary</span>
          </div>
          <section v-for="section in sections" :key="section.name">
            <h3>{{ section.name }}</h3>
            <div class="row" v-for="action in section.rows" :key="action.id">
              {{ action.name }}
              <button
                v-for="(code, index) in settings.bindings[action.id]"
                :key="index"
                :aria-label="
                  action.name +
                  ' ' +
                  (index ? 'secondary' : 'primary') +
                  ', ' +
                  (code ? label(code) : 'unbound')
                "
                :class="{ empty: !code }"
                :disabled="action.id === 'pause' && index === 0"
                @click="start(action, index)"
              >
                {{ label(code) }}
              </button>
              <button :aria-label="'Reset ' + action.name" @click="resetRow(action)">
                <RotateCcw :size="15" />
              </button>
            </div>
          </section>
        </template>
      </div>
      <footer :inert="!!capture">
        <button @click="reset"><RotateCcw />Reset defaults</button>
        <small role="status">{{ capture ? '' : message || 'Saved on this device' }}</small>
        <button class="done" @click="panel?.close()">Done</button>
      </footer>
      <div v-if="capture" class="capture" @mousedown="mouse" @wheel="wheel">
        <div role="alert">
          <h3>{{ capture.action.name }}</h3>
          <template v-if="conflict">
            <p>
              {{ label(conflict.code) }} is already bound to
              {{ conflict.owners.map((a) => a.name).join(', ') }}. Move it to
              {{ capture.action.name }}?
            </p>
            <button ref="cancelMove" @click="cancel">Cancel</button>
            <button class="done" @click="assign(conflict.code, true)">Move binding</button>
          </template>
          <template v-else>
            <strong>Press a key or mouse button</strong>
            <p>
              Scroll up or down to bind that direction. Backspace clears this slot. Esc cancels.
            </p>
            <p v-if="message">{{ message }}</p>
            <button @mousedown.left.stop @click="cancel">Cancel</button>
          </template>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>
<style scoped>
.bindings {
  margin: auto;
  width: min(600px, 96vw);
  max-width: 96vw;
  max-height: 92dvh;
  background: #0b1c39;
  color: #effaff;
  border: 1px solid #6ccdf88c;
  padding: 0;
  border-radius: 20px;
  box-shadow: 0 24px 70px #0009;
  font:
    700 15px/1.35 'Nunito Sans',
    sans-serif;
  overflow: hidden;
  pointer-events: auto;
}
.bindings[open] {
  display: flex;
  flex-direction: column;
}
.bindings::backdrop {
  background: #020c22ab;
  backdrop-filter: blur(6px);
}
header,
footer,
header span,
.checks,
.options {
  display: flex;
  align-items: center;
  gap: 10px;
}
header,
footer {
  position: static;
  z-index: auto;
  padding: 12px 18px;
  justify-content: space-between;
  background: #132b50;
}
header span {
  font: 22px var(--round);
}
.scroll {
  padding: 0 20px 20px;
  overflow: auto;
  overscroll-behavior: contain;
}
.bindings button {
  min-height: 36px;
  border-radius: 8px;
  color: #e3f6ff;
  background: #213e68;
  padding: 5px 10px;
  font: inherit;
  box-shadow: none;
}
.bindings button:hover {
  background: #305482;
}
.bindings button:disabled {
  opacity: 0.6;
  cursor: default;
}
.bindings button.empty {
  color: #82a2c6;
}
.bindings button[aria-pressed='true'],
.bindings .done {
  background: #75edff;
  color: #092443;
}
.bindings button:focus-visible {
  outline: 2px solid #ffd060;
}
.options button {
  flex: 1;
  padding: 10px;
}
.options small {
  display: block;
  margin: 0;
  color: inherit;
  opacity: 0.8;
}
h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  font:
    800 13px 'Nunito Sans',
    sans-serif;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: #74e9ff;
  margin: 18px 0 8px;
}
small,
p {
  font-size: 13px;
  font-weight: 600;
  color: #bfd6f1;
  margin: 7px 0;
}
label {
  font: inherit;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: flex-start;
  min-height: 38px;
}
.tabs {
  padding: 10px 16px 0;
}
.slider,
.behaviour {
  display: grid;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  grid-template-columns: minmax(90px, 1fr) 1fr 76px auto;
}
.behaviour {
  grid-template-columns: 1fr 1fr 1fr;
}
.calibration {
  flex-wrap: wrap;
  justify-content: space-between;
}
input[type='number'] {
  width: 76px;
  color: inherit;
  font: inherit;
  background: #132b50;
  border: 1px solid #47719a;
  border-radius: 6px;
  padding: 5px;
  box-sizing: border-box;
}
input[type='range'] {
  min-width: 0;
  width: 100%;
  margin: 0 0 0 auto;
  padding: 0;
  accent-color: #7ee9ff;
}
.checks label {
  width: auto;
}
.checks {
  flex-wrap: wrap;
  gap: 0 24px;
}
input[type='checkbox'] {
  width: 18px;
  height: 18px;
  padding: 0;
  margin: 0;
  accent-color: #73eaff;
}
.row {
  display: grid;
  grid-template-columns: 1.55fr 1fr 1fr 38px;
  gap: 7px;
  align-items: center;
  margin: 5px 0;
}
.heading {
  position: sticky;
  top: 0;
  background: #0b1c39;
  padding: 12px 0 8px;
  font-size: 13px;
  color: #a8cae9;
  border-bottom: 1px solid #81bfff44;
  z-index: 1;
}
.heading span {
  text-align: center;
}
footer svg {
  width: 16px;
}
footer small {
  text-align: center;
}
.capture {
  z-index: 2;
  position: absolute;
  inset: 0;
  background: #031127de;
  display: grid;
  place-items: center;
  padding: 18px;
}
.capture div {
  max-width: 380px;
  padding: 20px;
  border-radius: 16px;
  background: #19355c;
  box-shadow: 0 15px 40px #0006;
  text-align: center;
}
.capture h3 {
  margin-top: 0;
  justify-content: center;
}
.capture button {
  margin: 8px 4px 0;
}
@media (max-width: 500px) {
  .bindings {
    font-size: 13px;
  }
  .scroll,
  header,
  footer {
    padding-inline: 10px;
  }
  header span {
    font-size: 18px;
  }
  .row {
    gap: 4px;
    grid-template-columns: 1.25fr 1fr 1fr 32px;
  }
  .row button {
    padding-inline: 2px;
    overflow-wrap: anywhere;
  }
  footer small {
    font-size: 11px;
  }
}
</style>
