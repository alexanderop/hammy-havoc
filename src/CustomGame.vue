<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SlidersHorizontal,
  X,
  Timer,
  Trophy,
  Bot,
  Footprints,
  Orbit,
  RotateCcw,
  Check,
} from '@lucide/vue'
import { modes, oddballMode, escortMode, ctfMode, invasionMode } from './catalog'
import {
  botDifficulty,
  standardRules,
  sameRules,
  durations,
  speeds,
  respawns,
  scoreChoices,
  goal,
  type Rules,
} from './customRules'

const props = defineProps<{
  mode: number
  rules: Rules
  party?: boolean
  guest?: boolean
  offline?: boolean
  online?: boolean
}>()
const emit = defineEmits<{ apply: [rules: Rules] }>()
const dialog = ref<HTMLDialogElement>()
const draft = ref({ ...props.rules })
const defaults = computed(() => standardRules(props.mode))
const custom = computed(() => !sameRules(defaults.value, props.rules))
const scores = computed(() => scoreChoices(props.mode))
const unit = computed(() =>
  props.mode === escortMode
    ? 'districts'
    : props.mode === ctfMode
      ? 'flags'
      : props.mode === 1 || props.mode === oddballMode
        ? 'seconds'
        : props.mode === invasionMode
          ? 'saucers'
          : 'KOs',
)
const presets = computed(() => {
  const base = defaults.value
  return [
    { name: 'Standard', rules: base },
    {
      name: 'Blitz',
      rules: { ...base, seconds: 60, target: scores.value[0], respawn: 1, speed: 125 },
    },
    { name: 'Moon bounce', rules: { ...base, lowGravity: true, speed: 150, respawn: 1 } },
    { name: 'Endurance', rules: { ...base, seconds: 600, target: scores.value.at(-1)!, bots: 2 } },
  ] satisfies { name: string; rules: Rules }[]
})
watch(
  () => props.rules,
  (next, prev) => {
    if (!sameRules(next, prev)) draft.value = { ...next }
  },
)
function open() {
  draft.value = { ...props.rules }
  dialog.value?.showModal()
}
function apply() {
  if (props.guest || props.offline) return
  emit('apply', { ...draft.value })
  dialog.value?.close()
}
</script>
<template>
  <button
    class="rules-trigger"
    :class="{ changed: custom, 'in-room': party }"
    aria-label="Custom game settings"
    aria-haspopup="dialog"
    @click="open"
  >
    <SlidersHorizontal />{{
      custom
        ? rules.seconds / 60 +
          ' min · ' +
          rules.target +
          ' ' +
          (rules.target === 1 ? unit.slice(0, -1) : unit)
        : party
          ? guest
            ? 'View rules'
            : 'Edit rules'
          : 'Custom game'
    }}
  </button>
  <Teleport to="body">
    <dialog ref="dialog" aria-labelledby="rules-title" @keydown.stop>
      <div class="heading">
        <div>
          <small>{{ modes[mode] }}</small>
          <h2 id="rules-title">Custom game settings</h2>
        </div>
        <button aria-label="Close settings" @click="dialog?.close()"><X /></button>
      </div>
      <div class="body">
        <div v-if="!guest" class="presets" role="group" aria-label="Rule presets">
          <button
            v-for="preset in presets"
            :key="preset.name"
            :aria-pressed="sameRules(draft, preset.rules)"
            @click="draft = { ...preset.rules }"
          >
            {{ preset.name }}
          </button>
        </div>
        <fieldset :disabled="guest || offline">
          <label
            ><span><Trophy />{{ mode === escortMode ? 'Route length' : 'Score limit' }}</span
            ><select v-model="draft.target">
              <option v-for="n in scores" :key="n" :value="n">
                {{ n }} {{ n === 1 ? unit.slice(0, -1) : unit }}
              </option>
            </select></label
          >
          <label
            ><span><Timer />Time limit</span
            ><select v-model="draft.seconds">
              <option v-for="n in durations" :key="n" :value="n">{{ n / 60 }} min</option>
            </select></label
          >
          <label
            ><span><RotateCcw />Respawn delay</span
            ><select v-model="draft.respawn">
              <option v-for="n in respawns" :key="n" :value="n">{{ n }} s</option>
            </select></label
          >
          <label
            ><span><Bot />Bot difficulty</span
            ><select v-model="draft.bots">
              <option v-for="(name, i) in botDifficulty" :key="name" :value="i">{{ name }}</option>
            </select></label
          >
          <label
            ><span><Footprints />Run speed</span
            ><select v-model="draft.speed">
              <option v-for="n in speeds" :key="n" :value="n">{{ n }}%</option>
            </select></label
          >
          <label
            ><span><Orbit />Pilot gravity</span
            ><select v-model="draft.lowGravity">
              <option :value="false">Normal</option>
              <option :value="true">Low</option>
            </select></label
          >
        </fieldset>
        <p aria-live="polite">{{ goal(mode, draft.target) }}</p>
        <p>
          {{
            guest
              ? 'Only the host can change these settings.'
              : party
                ? 'Changing rules clears ready checks for everyone.'
                : online
                  ? 'Applies to Instant room and Create room. Quick Play uses standard rules.'
                  : 'These rules apply to you and the bots.'
          }}
        </p>
      </div>
      <footer>
        <button @click="dialog?.close()">{{ guest ? 'Done' : 'Cancel' }}</button>
        <button v-if="!guest" class="apply" :disabled="offline" @click="apply">
          <Check />Apply rules
        </button>
      </footer>
    </dialog>
  </Teleport>
</template>
<style scoped>
.rules-trigger {
  margin-left: auto;
  background: #0b2949;
  border: 1px solid #589abd;
  border-radius: 8px;
  min-height: 32rem;
  padding: 4rem 10rem;
  font: 900 15rem 'Nunito Sans';
  color: var(--ice);
  letter-spacing: 0;
  text-transform: none;
  white-space: nowrap;
}
.rules-trigger.in-room {
  font-size: 13px;
  min-height: 34px;
  padding: 5px 12px;
  margin: 0;
}
.rules-trigger.changed {
  color: #ffe890;
  border-color: #ffd453aa;
  background: #43351a;
}
dialog {
  margin: auto;
  padding: 0;
  color: white;
  background: linear-gradient(145deg, #13395a, #07192f 70%);
  border: 1px solid #6ab3dc;
  border-radius: 18px;
  width: min(520px, 96vw);
  max-width: 96vw;
  max-height: 94dvh;
  font:
    800 15px/1.35 'Nunito Sans',
    sans-serif;
  box-shadow: 0 22px 65px #0009;
}
dialog[open] {
  display: flex;
  flex-direction: column;
}
dialog::backdrop {
  background: #010e25bf;
  backdrop-filter: blur(5px);
}
.heading,
footer,
.presets,
span {
  display: flex;
  align-items: center;
  gap: 8px;
}
.heading,
footer {
  padding: 15px 22px;
  justify-content: space-between;
}
.heading {
  border-bottom: 1px solid #a3dfff33;
}
small {
  font-size: 12px;
  letter-spacing: 1.6px;
  color: var(--ice);
  text-transform: uppercase;
}
h2 {
  font: 900 italic clamp(26px, 6vw, 35px)/1.1 var(--bold);
  -webkit-text-stroke: 0;
  margin: 3px 0;
  text-transform: uppercase;
  color: white;
}
dialog button {
  font: 900 14px 'Nunito Sans';
  border-radius: 8px;
  min-height: 40px;
  padding: 0 12px;
  background: #d6eeff10;
}
.body {
  padding: 18px 22px;
  overflow: auto;
  overscroll-behavior: contain;
}
.presets {
  margin-bottom: 18px;
  flex-wrap: wrap;
}
.presets button {
  border: 1px solid #85c7ff55;
  flex: auto;
  white-space: nowrap;
  padding: 0 9px;
}
.presets [aria-pressed='true'] {
  background: #136181;
  border-color: var(--ice);
  color: #affcff;
}
fieldset {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px 20px;
  margin: 0 0 16px;
  padding: 0;
  border: 0;
}
label {
  display: grid;
  gap: 6px;
  color: #d4e5f7;
  font-size: 14px;
  margin: 0;
}
span svg {
  width: 17px;
  color: var(--ice);
}
select {
  width: 100%;
  height: 43px;
  padding: 0 10px;
  color: white;
  background: #051932;
  border-radius: 8px;
  border: 1px solid #577694;
  font: 900 16px 'Nunito Sans';
  cursor: pointer;
}
select:disabled {
  opacity: 1;
  cursor: default;
  -webkit-text-fill-color: white;
}
select:focus-visible {
  outline: 2px solid var(--ice);
}
p {
  margin: 4px 0 0;
  font-size: 14px;
  color: #ffe48b;
}
p + p {
  color: #b8d5ed;
  font-size: 13px;
}
footer {
  border-top: 1px solid #a3dfff33;
}
.apply {
  background: linear-gradient(#ffeb68, #ffc229);
  color: var(--ink);
  font-size: 17px;
  min-width: 50%;
}
@media (max-width: 600px) {
  .rules-trigger.in-room {
    justify-self: end;
    padding: 4px 7px;
    font-size: 12px;
  }
  .rules-trigger:not(.in-room) {
    font-size: 13px;
    min-height: 30px;
  }
}
@media (max-width: 480px) {
  .body,
  .heading,
  footer {
    padding: 12px;
  }
  .presets {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-bottom: 12px;
  }
  fieldset {
    gap: 10px;
  }
  label {
    font-size: 13px;
  }
}
@media (max-height: 500px) {
  .heading,
  footer {
    padding: 6px 16px;
  }
  .heading small {
    display: none;
  }
  h2 {
    font-size: 23px;
  }
}
</style>
