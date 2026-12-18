<script setup lang="ts">
import { computed, ref, watch, defineAsyncComponent } from 'vue'
import { ArrowLeft, Download, Upload, Undo2, Plus, Play, Trash2 } from '@lucide/vue'
import { isTeamMode, modes, type Options } from './catalog'
import { arenaSlot, layouts } from './maps/registry'
import { compileArena } from './maps/compiler'
import { inspectLayout } from './maps/inspect'
import { canPlaceStairs, freightYard, readYard, type YardPlan } from './maps/freight'
import { materials } from './maps/cover'
import original from './maps/switchyard/yard.json'
import { rostersFor } from './matchRules'
import { teamRosterSize } from './flags'

const Match = defineAsyncComponent(() => import('./Match.vue'))
const props = defineProps<{ config: Options; sensitivity: number }>()
defineEmits<{ close: []; rename: [name: string] }>()
const key = 'hammy.yard.v1'
const notice = ref('')
function load() {
  try {
    const stored = localStorage.getItem(key)
    if (stored) return readYard(JSON.parse(stored))
  } catch {
    notice.value = 'Saved draft unavailable. Loaded the original yard.'
  }
  return readYard(original)
}
const plan = ref(load())
const index = ref(0)
const item = computed(() => plan.value.pieces[index.value])
const map = arenaSlot('switchyard')!
const players = ref(props.config.players),
  mode = ref(0)
const playing = ref(false),
  routePreview = ref('intact')
const board = ref<SVGSVGElement>(),
  picker = ref<HTMLInputElement>()
const history = ref<YardPlan[]>([])
const config = computed(() => ({
  ...props.config,
  mode: mode.value,
  players: players.value,
  map,
  online: false,
  room: '',
}))
const draft = computed(() => freightYard('workshop', 'Workshop', 1, plan.value))
const layout = computed(() => compileArena(config.value, draft.value))
const inspection = computed(() => inspectLayout(layout.value))
const breached = computed(() => routePreview.value === 'breached')
const preview = computed(() =>
  breached.value
    ? inspection.value.breached
    : { blocks: layout.value.blocks, routes: inspection.value.routes },
)
const side = computed(() => layout.value.radius)
const roster = computed(() => rostersFor(mode.value))
const fields = [
  { key: 'x', label: 'X', min: -24, max: 24 },
  { key: 'z', label: 'Z', min: -24, max: 24 },
  { key: 'w', label: 'Width', min: 2, max: 12 },
  { key: 'd', label: 'Depth', min: 2, max: 12 },
  { key: 'h', label: 'Height', min: 0.6, max: 9 },
] as const
watch(
  mode,
  () => {
    if (isTeamMode(mode.value)) players.value = teamRosterSize(players.value)
  },
  { flush: 'sync' },
)
watch(
  plan,
  () => {
    notice.value = ''
    try {
      localStorage.setItem(key, JSON.stringify(plan.value))
    } catch {
      notice.value = 'Autosave unavailable. Export to keep this draft.'
    }
  },
  { deep: true },
)
function remember() {
  history.value.push(readYard(plan.value))
  if (history.value.length > 60) history.value.shift()
}
function undo() {
  const last = history.value.pop()
  if (last) {
    plan.value = last
    index.value = 0
  }
}
function replace(data: YardPlan) {
  remember()
  plan.value = data
  index.value = 0
}
function addPiece() {
  remember()
  // Start in an empty space when one is available on the current board.
  const blocks = layout.value.blocks
  for (const z of [6, 12, 18, 0, 23])
    for (const x of [18, -18, 12, -12, 6, -6, 23, -23]) {
      if (
        blocks.some((b) =>
          [-1, 1].some(
            (sign) =>
              Math.abs(b.x - x * sign) < b.w / 2 + 2 && Math.abs(b.z - z * sign) < b.d / 2 + 2,
          ),
        )
      )
        continue
      index.value = plan.value.pieces.push({ x, z, w: 4, d: 4, h: 3 }) - 1
      return
    }
  index.value = plan.value.pieces.push({ x: 0, z: 6, w: 4, d: 4, h: 3 }) - 1
}
function remove() {
  remember()
  plan.value.pieces.splice(index.value, 1)
  index.value = Math.max(0, index.value - 1)
}
function change(field: (typeof fields)[number], e: Event) {
  const input = e.target
  if (!(input instanceof HTMLInputElement) || !item.value) return
  const n = input.valueAsNumber
  if (Number.isFinite(n)) {
    remember()
    item.value[field.key] = Math.min(field.max, Math.max(field.min, n))
    fixStairs()
  }
  input.value = String(item.value[field.key])
}
function fixStairs() {
  const p = item.value
  if (!p?.stairs) return
  p.stairs = Math.min(p.w, p.stairs)
  if (!canPlaceStairs(p)) delete p.stairs
}
function changeMaterial(event: Event) {
  const select = event.target
  if (!(select instanceof HTMLSelectElement) || !item.value || item.value.stairs) return
  const material = materials.find((m) => m === select.value)
  remember()
  if (material) item.value.breakable = material
  else delete item.value.breakable
}
function stairs() {
  if (!item.value) return
  remember()
  if (item.value.stairs) delete item.value.stairs
  else {
    item.value.stairs = Math.min(3, item.value.w)
    fixStairs()
  }
}
let drag: { x: number; z: number; sign: number; pointer: number } | undefined
function local(e: PointerEvent) {
  const matrix = board.value!.getScreenCTM()!.inverse()
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix)
}
function startDrag(e: PointerEvent, i: number, sign: number) {
  if (e.button !== 0) return
  const p = local(e)
  index.value = i
  remember()
  drag = { x: p.x * sign - item.value.x, z: p.y * sign - item.value.z, sign, pointer: e.pointerId }
  board.value!.setPointerCapture(e.pointerId)
}
const snap = (n: number) => Math.max(-24, Math.min(24, Math.round(n * 2) / 2))
function move(e: PointerEvent) {
  if (!drag || drag.pointer !== e.pointerId || !item.value) return
  const p = local(e)
  item.value.x = snap(p.x * drag.sign - drag.x)
  item.value.z = snap(p.y * drag.sign - drag.z)
  fixStairs()
}
async function importPlan() {
  const input = picker.value!
  const file = input.files?.[0]
  if (!file) return
  try {
    if (file.size > 32_768) throw new Error('Large file')
    replace(readYard(JSON.parse(await file.text())))
  } catch {
    notice.value = 'Invalid yard file. Choose a format 1 plan under 32 KB.'
  }
  input.value = ''
}
function exportPlan() {
  const link = document.createElement('a')
  link.href =
    'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(plan.value, null, 2))
  link.download = 'yard.json'
  link.click()
}
function checkAll() {
  let count = 0
  for (const choice of layouts()) {
    if (choice.map !== map) continue
    const issue = inspectLayout(compileArena(choice, draft.value)).issues[0]
    if (issue) {
      mode.value = choice.mode
      players.value = choice.players
      notice.value = 'Check stopped at ' + modes[choice.mode] + ' · ' + choice.players + ' players'
      return
    }
    count++
  }
  notice.value = 'Passed all ' + count + ' layouts'
}
function exit(error = '') {
  playing.value = false
  notice.value = error
}
</script>
<template>
  <Match
    v-if="playing"
    :config="config"
    :draft="draft"
    :sensitivity="sensitivity"
    @exit="exit"
    @rename="$emit('rename', $event)"
  />
  <main v-else class="workshop">
    <div class="bar">
      <button aria-label="Back to lobby" @click="$emit('close')"><ArrowLeft /></button>
      <strong>Map workshop</strong>
      <button @click="undo" :disabled="!history.length"><Undo2 />Undo</button>
      <input
        hidden
        ref="picker"
        type="file"
        accept=".json"
        aria-label="Import yard file"
        @change="importPlan"
      />
      <button @click="picker?.click()"><Upload />Import</button>
      <button @click="exportPlan"><Download />Export</button>
      <button class="launch" :disabled="inspection.issues.length > 0" @click="playing = true">
        <Play />Test with bots
      </button>
    </div>
    <div class="workspace">
      <section>
        <div class="caption">
          <b>Switchyard · {{ side * 2 }} × {{ side * 2 }} m</b>
          <select v-model="routePreview" aria-label="Ground routes">
            <option value="intact">Ground routes</option>
            <option value="breached">After destruction</option>
            <option value="off">Hide routes</option>
          </select>
        </div>
        <svg
          ref="board"
          aria-label="Top-down arena layout"
          :viewBox="[-side, -side, 2 * side, 2 * side].join(' ')"
          @pointermove="move"
          @lostpointercapture="drag = undefined"
        >
          <defs>
            <pattern id="grid" width="4" height="4" patternUnits="userSpaceOnUse">
              <path d="M4 0H0V4" stroke="#1c4158" stroke-width=".18" fill="none" />
            </pattern>
          </defs>
          <rect :x="-side" :y="-side" :width="2 * side" :height="2 * side" fill="url(#grid)" />
          <circle r="5.5" stroke="#62f4ff" fill="#18475e" stroke-width=".25" />
          <rect
            v-for="(b, i) in preview.blocks"
            :key="i"
            :x="b.x - b.w / 2"
            :y="b.z - b.d / 2"
            :width="b.w"
            :height="b.d"
            :fill="b.kind === 'step' ? '#9caec2' : '#365975'"
            stroke="#102b46"
            stroke-width=".1"
          />
          <g v-for="(p, i) in plan.pieces" :key="i">
            <rect
              v-for="sign in [-1, 1]"
              :key="sign"
              :x="p.x * sign - p.w / 2"
              :y="p.z * sign - p.d / 2"
              :width="p.w"
              :height="p.d"
              :fill="breached && p.breakable ? 'transparent' : i === index ? '#ffbf43' : '#c36835'"
              :stroke="i === index ? '#fff9bc' : '#ffb96a'"
              :stroke-dasharray="p.breakable ? '.65 .32' : undefined"
              stroke-width=".25"
              style="cursor: grab"
              @pointerdown="startDrag($event, i, sign)"
            />
          </g>
          <g pointer-events="none">
            <template v-if="routePreview !== 'off'">
              <polyline
                v-for="(path, i) in preview.routes"
                :key="i"
                :points="path.map((p) => p.x + ',' + p.z).join(' ')"
                stroke="#57ede0"
                fill="none"
                stroke-width=".28"
                stroke-dasharray=".9 .6"
              />
            </template>
            <circle
              v-for="(p, i) in layout.pads"
              :key="'p' + i"
              :cx="p.p.x"
              :cy="p.p.z"
              r=".65"
              fill="#ffef82"
            />
            <circle
              v-for="(p, i) in layout.starts.slice(0, players)"
              :key="'s' + i"
              :cx="p.x"
              :cy="p.z"
              r="1.25"
              fill="#64ffff"
            />
            <rect
              v-for="(v, i) in layout.vehicles"
              :key="'v' + i"
              :x="v.home.x - 1.2"
              :y="v.home.z - 1.9"
              width="2.4"
              height="3.8"
              rx=".7"
              fill="#bf96ff"
            />
            <circle
              v-for="(f, i) in layout.flags?.flags"
              :key="'f' + i"
              :cx="f.home.x"
              :cy="f.home.z"
              r="1.6"
              :fill="i ? '#658fff' : '#ff6960'"
            />
          </g>
        </svg>
        <div class="legend"><span>● Starts</span><span>● Pickups</span><span>■ Vehicles</span></div>
      </section>
      <aside>
        <div class="row">
          <label
            >Mode<select v-model="mode">
              <option v-for="m in draft.modes" :key="m" :value="m">{{ modes[m] }}</option>
            </select></label
          >
          <label
            >Players<select v-model="players">
              <option v-for="n in roster" :key="n" :value="n">{{ n }}</option>
            </select></label
          >
        </div>
        <h3>Mirrored cover</h3>
        <p>Drag either orange building to move the pair. The outer lanes scale with the roster.</p>
        <div class="row">
          <select v-model="index" aria-label="Selected pair">
            <option v-for="(_, i) in plan.pieces" :key="i" :value="i">
              Pair {{ i + 1 }}
            </option></select
          ><button @click="addPiece" :disabled="plan.pieces.length >= 32"><Plus />Add</button
          ><button aria-label="Remove pair" :disabled="!item" @click="remove"><Trash2 /></button>
        </div>
        <template v-if="item">
          <div class="fields">
            <label v-for="field in fields" :key="field.key"
              >{{ field.label
              }}<input
                type="number"
                step=".1"
                :min="field.min"
                :max="field.max"
                :value="item[field.key]"
                @change="change(field, $event)"
            /></label>
          </div>
          <label
            >Cover material
            <select
              :value="item.breakable ?? ''"
              :disabled="!!item.stairs"
              @change="changeMaterial"
            >
              <option value="">Permanent</option>
              <option v-for="material in materials" :key="material" :value="material">
                {{ material[0].toUpperCase() + material.slice(1) }}
              </option>
            </select>
          </label>
          <button
            :disabled="!!item.breakable || !canPlaceStairs(item)"
            :aria-pressed="!!item.stairs"
            @click="stairs"
          >
            {{ item.stairs ? 'Remove stairs' : 'Add stairs' }}
          </button>
        </template>
        <div class="checks" role="status">
          <div :class="{ warn: inspection.issues.length }">
            {{ inspection.issues[0] ?? 'Layout checks passed' }}
          </div>
          {{ notice }}
        </div>
        <div class="row">
          <button @click="checkAll">Check all layouts</button
          ><button @click="replace(readYard(original))">Reset</button>
        </div>
        <p>Local draft · Export a JSON file for review. Online rooms use registered maps only.</p>
      </aside>
    </div>
  </main>
</template>
<style scoped>
.workshop {
  height: 100dvh;
  background: #091628;
  color: #f2f8ff;
  overflow: auto;
  font:
    800 14px 'Nunito Sans',
    sans-serif;
}
.bar,
.row,
.caption,
.legend {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bar {
  padding: 14px 3%;
  background: #102641;
  flex-wrap: wrap;
}
strong,
h3 {
  font: normal 23px var(--round);
  margin: 0 auto 0 0;
}
h3 {
  margin-top: 22px;
}
button,
input,
select {
  background: #23415d;
  color: white;
  padding: 9px 12px;
  border-radius: 8px;
  font: inherit;
  border: 0;
  margin: 0;
}
input[hidden] {
  display: none;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.launch {
  background: #ffdb46;
  color: #0e2440;
}
.workspace {
  max-width: 1280px;
  margin: auto;
  padding: 20px;
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 28px;
}
section {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.caption,
.legend {
  justify-content: space-between;
  width: min(100%, 100dvh - 190px);
}
section > svg {
  background: #0e253b;
  touch-action: none;
  width: min(100%, 100dvh - 190px);
  height: auto;
  aspect-ratio: 1;
  border: 2px solid #47738a;
  border-radius: 8px;
  stroke-width: 0;
}
.legend {
  color: #64ffff;
  justify-content: center;
  gap: 22px;
}
.legend span:nth-child(2) {
  color: #ffef82;
}
.legend span:last-child {
  color: #bf96ff;
}
aside {
  padding: 20px;
  background: #102641;
  border-radius: 16px;
  align-self: start;
}
label {
  color: #afc5d9;
  margin: 0;
  display: grid;
  gap: 4px;
}
.caption select {
  width: auto;
  max-width: 48%;
}
input,
select {
  background: #091b30;
  min-width: 0;
  width: 100%;
}
.row > * {
  flex: auto;
}
.row button {
  flex-shrink: 0;
}
.fields {
  margin: 14px 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
p {
  font-size: 13px;
  line-height: 1.55;
  color: #b1c7d9;
}
.checks {
  margin: 16px 0;
  color: #7af7d6;
}
.warn {
  color: #ffb260;
}
@media (max-width: 750px) {
  .workspace {
    grid-template-columns: 1fr;
  }
  .caption,
  .legend,
  section > svg {
    width: 100%;
  }
  .bar {
    gap: 6px;
  }
  strong {
    font-size: 20px;
  }
  .bar button {
    font-size: 12px;
  }
}
</style>
