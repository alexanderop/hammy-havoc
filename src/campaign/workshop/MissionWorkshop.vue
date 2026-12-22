<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { ArrowLeft, Copy, Play, Plus, RotateCw, Save, Trash2, Undo2 } from '@lucide/vue'
import type { Options } from '../../catalog'
import { gear } from '../../equipment'
import Match from '../../Match.vue'
import { buildMission, inspectMission } from '../kit/build'
import { blankMap, blankStory } from '../kit/draftFile'
import {
  arrange,
  isStacked,
  looks,
  pieceArea,
  pieceNames,
  printDrawing,
  readDrawing,
  roofs,
  rotate,
  slug,
  tileOf,
  tiles,
  turns,
  ways,
  type Area,
  type Drawing,
} from '../kit/drawing'
import { missionPlayers } from '../mission'
import { drawn, missions } from '../missions'

const props = defineProps<{ name: string; skin: number }>()
defineEmits<{ exit: []; rename: [name: string] }>()
// Only the development server can write files. Anywhere else the map leaves by clipboard.
const canSave = import.meta.env.DEV
const key = (name: string) => 'hammy.mission.' + name
const wanted = new URLSearchParams(location.search).get('mission')
const id = ref((drawn.find((entry) => entry.id === wanted) ?? drawn[0])?.id ?? 'draft')
const file = computed(() => drawn.find((entry) => entry.id === id.value))
const notice = ref('')

function load(name: string): Drawing {
  const saved = drawn.find((entry) => entry.id === name)?.map ?? blankMap
  const draft = localStorage.getItem(key(name))
  if (draft && draft !== saved) notice.value = 'Unsaved changes from last time are back.'
  return readDrawing(draft ?? saved).drawing
}
const drawing = ref(load(id.value))
const text = computed(() => printDrawing(drawing.value))
const history = ref<string[]>([])
const built = computed(() => buildMission(id.value, text.value, file.value?.story))
const goals = computed(() => built.value.mission.objectives)
const problems = shallowRef<string[]>([])
const inspecting = ref(false)
let timer = 0
// Walking the whole map takes a moment, so wait until the brush rests.
watch(
  built,
  ({ mission, problems: mistakes }) => {
    clearTimeout(timer)
    inspecting.value = true
    timer = window.setTimeout(() => {
      inspecting.value = false
      if (mistakes.length > 0) problems.value = [...new Set(mistakes)]
      else {
        try {
          problems.value = [...new Set(inspectMission(mission))]
        } catch (error) {
          problems.value = [error instanceof Error ? error.message : 'This map does not work']
        }
      }
    }, 250)
  },
  { immediate: true },
)
watch(text, (now) => {
  if (now === file.value?.map) localStorage.removeItem(key(id.value))
  else localStorage.setItem(key(id.value), now)
})
const dirty = computed(
  () => !file.value || text.value !== printDrawing(readDrawing(file.value.map).drawing),
)

function remember() {
  if (history.value.at(-1) !== text.value) history.value.push(text.value)
  if (history.value.length > 80) history.value.shift()
}
function undo() {
  const last = history.value.pop()
  if (last) drawing.value = readDrawing(last).drawing
}
function change(edit: (drawing: Drawing) => void) {
  remember()
  edit(drawing.value)
}
function open(name: string) {
  id.value = name
  history.value = []
  notice.value = ''
  area.value = 0
  drawing.value = load(name)
  const query = new URLSearchParams({ campaign: 'workshop', mission: name })
  window.history.replaceState(window.history.state, '', '?' + query.toString())
}

// Painting. The board shows the whole map. Every area keeps its own rows and its place on it.
const board = ref<HTMLCanvasElement>()
const brush = ref('#')
const area = ref(0)
const hover = ref<{ col: number; row: number }>()
const box = ref(false)
let corner: { col: number; row: number } | undefined
let painting = ''
let moving: { col: number; row: number } | undefined
const plan = computed(() => arrange(drawing.value))
const free = computed(() => !isStacked(drawing.value))
const columns = computed(() => plan.value.width)
const size = 22
function spot(event: PointerEvent) {
  const { left, top } = board.value!.getBoundingClientRect()
  const scale = board.value!.width / board.value!.getBoundingClientRect().width / devicePixelRatio
  return {
    col: Math.floor(((event.clientX - left) * scale) / size),
    row: Math.floor(((event.clientY - top) * scale) / size),
  }
}
const covers = (index: number, col: number, row: number) => {
  const plot = plan.value.plots.at(index)
  return (
    !!plot &&
    col >= plot.col &&
    row >= plot.row &&
    col < plot.col + plot.w &&
    row < plot.row + plot.h
  )
}
/** The area under a tile. Where two of them share a wall, the selected one wins. */
function areaAt(col: number, row: number) {
  if (covers(area.value, col, row)) return area.value
  return plan.value.plots.findIndex((_, index) => covers(index, col, row))
}
function put(col: number, row: number, symbol: string) {
  const index = areaAt(col, row)
  if (index === -1) return
  const plot = plan.value.plots[index]
  const { rows: lines } = drawing.value.areas[index]
  const y = row - plot.row,
    x = col - plot.col
  if (lines[y][x] !== symbol) lines[y] = lines[y].slice(0, x) + symbol + lines[y].slice(x + 1)
}
/** There is one player, so drawing a second start moves the first. */
function clearStart() {
  for (const { rows: lines } of drawing.value.areas)
    for (const [row, cells] of lines.entries()) lines[row] = cells.replaceAll('P', '.')
}
function press(event: PointerEvent) {
  if (event.button === 1) return
  board.value!.setPointerCapture(event.pointerId)
  remember()
  const at = spot(event)
  const under = areaAt(at.col, at.row)
  if (under !== -1) area.value = under
  if (event.altKey && under !== -1) {
    placeFreely()
    moving = at
    return
  }
  painting = event.button === 2 ? '.' : brush.value
  if (painting === 'P') clearStart()
  if (box.value || event.shiftKey) corner = at
  else put(at.col, at.row, painting)
}
function drag(event: PointerEvent) {
  const at = spot(event)
  const from = hover.value ?? at
  hover.value = at
  if (moving && (at.col !== moving.col || at.row !== moving.row)) {
    shift(at.col - moving.col, at.row - moving.row)
    moving = at
  }
  if (!painting || corner) return
  // Fill the gap a quick stroke leaves between two events.
  const steps = Math.max(1, Math.abs(at.col - from.col), Math.abs(at.row - from.row))
  for (let i = 1; i <= steps; i++)
    put(
      Math.round(from.col + ((at.col - from.col) * i) / steps),
      Math.round(from.row + ((at.row - from.row) * i) / steps),
      painting,
    )
}
function release(event: PointerEvent) {
  if (corner && painting) {
    const at = spot(event)
    for (let row = Math.min(corner.row, at.row); row <= Math.max(corner.row, at.row); row++)
      for (let col = Math.min(corner.col, at.col); col <= Math.max(corner.col, at.col); col++)
        put(col, row, painting)
  }
  corner = moving = undefined
  painting = ''
}
watchEffect(
  () => {
    const canvas = board.value
    const paper = canvas?.getContext('2d')
    if (!canvas || !paper) return
    const { grid, plots } = plan.value
    const width = columns.value * size,
      height = grid.length * size
    canvas.width = width * devicePixelRatio
    canvas.height = height * devicePixelRatio
    canvas.style.width = width + 'px'
    paper.scale(devicePixelRatio, devicePixelRatio)
    paper.textAlign = 'center'
    paper.textBaseline = 'middle'
    for (const [row, cells] of grid.entries())
      for (let col = 0; col < cells.length; col++) {
        const symbol = cells[col]
        const look = tileOf(symbol)
        const x = col * size,
          y = row * size
        const inside = plots.some((_, index) => covers(index, col, row))
        paper.fillStyle = (row + col) % 2 ? '#d98e5a' : '#d48853'
        paper.fillRect(x, y, size, size)
        if (look && symbol !== '.') {
          const round = look.group === 'Aliens' || look.group === 'Story'
          paper.fillStyle = look.color
          paper.beginPath()
          if (round) paper.arc(x + size / 2, y + size / 2, size * 0.46, 0, 7)
          else paper.rect(x, y, size, size)
          paper.fill()
          if (symbol !== '#' && symbol !== '~') {
            paper.fillStyle = round ? '#07182a' : '#fff'
            paper.font = '700 13px ui-monospace, monospace'
            paper.fillText(symbol, x + size / 2, y + size / 2 + 1)
          }
        }
        if (covers(area.value, col, row)) continue
        paper.fillStyle = inside ? '#06182b38' : '#06182bb0'
        paper.fillRect(x, y, size, size)
      }
    paper.font = "700 13px 'Nunito Sans', sans-serif"
    paper.textAlign = 'left'
    for (const [index, { name, col, row, w, h, roof }] of plots.entries()) {
      const label = roof ? name + ' · roof ' + roof + ' m' : name
      paper.strokeStyle = index === area.value ? '#ffdc54' : '#57e0ff'
      paper.lineWidth = 2
      paper.strokeRect(col * size + 1, row * size + 1, w * size - 2, h * size - 2)
      paper.fillStyle = '#06182bd9'
      paper.fillRect(col * size + 4, row * size + 4, paper.measureText(label).width + 12, 18)
      paper.fillStyle = '#ffdc54'
      paper.fillText(label, col * size + 10, row * size + 14)
    }
  },
  { flush: 'post' },
)

const here = computed(() => drawing.value.areas[area.value] ?? drawing.value.areas[0])
function rename(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const name = event.target.value.trim().toLowerCase().replaceAll(/\s+/g, '-')
  const used = drawing.value.areas.some((other) => other !== here.value && other.name === name)
  if (slug.test(name) && !used) change(() => (here.value.name = name))
  event.target.value = here.value.name
}
const wall = (inside: string, width = columns.value) =>
  '#' + inside.repeat(Math.max(0, width - 2)) + '#'
/** Gives every area a place of its own, right where it is now. */
function placeFreely() {
  if (free.value) return
  for (const [index, { col, row }] of plan.value.plots.entries())
    drawing.value.areas[index].at = { col, row }
}
function shift(right: number, down: number) {
  const { areas } = drawing.value
  const from = areas[area.value].at
  if (!from) return
  areas[area.value].at = { col: from.col + right, row: from.row + down }
  // The map starts where its first area starts, so everything else moves the other way.
  const west = Math.min(...areas.map(({ at }) => at?.col ?? 0))
  const north = Math.min(...areas.map(({ at }) => at?.row ?? 0))
  if (west >= 0 && north >= 0) return
  for (const other of areas)
    if (other.at)
      other.at = { col: other.at.col - Math.min(0, west), row: other.at.row - Math.min(0, north) }
}
const taken = (name: string) => drawing.value.areas.some((other) => other.name === name)
function freshName(base: string) {
  if (!taken(base)) return base
  let n = 2
  while (taken(base + '-' + n)) n++
  return base + '-' + n
}
function addArea() {
  const name = freshName('area')
  if (free.value) {
    const { col, row, w } = plan.value.plots[area.value]
    const rows = [wall('#', 14), ...Array.from({ length: 8 }, () => wall('.', 14)), wall('#', 14)]
    change(({ areas }) => areas.push({ name, rows, at: { col: col + w - 1, row } }))
    area.value = drawing.value.areas.length - 1
    return
  }
  // North of the current one, with a gap to walk through on its south side.
  const door = Math.floor(columns.value / 2) - 2
  const exit = '#'.repeat(door) + '....' + '#'.repeat(columns.value - door - 4)
  change(({ areas }) =>
    areas.splice(area.value, 0, {
      name,
      rows: [wall('#'), ...Array.from({ length: 10 }, () => wall('.')), exit],
    }),
  )
}
function addPiece(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  const { value } = event.target
  event.target.value = ''
  const piece = pieceNames.find((name) => name === value)
  if (!piece) return
  const { col, row, w } = plan.value.plots[area.value]
  change(({ areas }) => {
    placeFreely()
    areas.push({ ...pieceArea(freshName(piece), piece), at: { col: col + w - 1, row } })
  })
  area.value = drawing.value.areas.length - 1
}
function removeArea() {
  change(({ areas }) => areas.splice(area.value, 1))
  area.value = Math.max(0, area.value - 1)
}
/** A room that changed its size is not the ready-made one any more. */
function cutLoose(from: Area) {
  delete from.piece
  delete from.turn
}
function turnArea() {
  change(() => {
    placeFreely()
    const { rows: lines, piece, turn = 0 } = here.value
    here.value.rows = rotate(lines, 90)
    if (piece) here.value.turn = turns[(turns.indexOf(turn) + 1) % turns.length]
    if (here.value.back) here.value.back = ways[(ways.indexOf(here.value.back) + 1) % ways.length]
  })
}
function taller(step: number) {
  change(() => {
    const { rows: lines } = here.value
    const middle = Math.floor(lines.length / 2)
    if (step > 0) lines.splice(middle, 0, wall('.', lines[0].length))
    else if (lines.length > 4) lines.splice(middle, 1)
    cutLoose(here.value)
  })
}
const across = computed(() => (free.value ? here.value.rows[0].length : columns.value))
function wider(step: number) {
  if (step < 0 && across.value < (free.value ? 5 : 12)) return
  const middle = Math.floor(across.value / 2)
  change(({ areas }) => {
    for (const one of free.value ? [here.value] : areas) {
      for (const [row, cells] of one.rows.entries())
        one.rows[row] =
          step > 0
            ? cells.slice(0, middle) + (cells[middle] === '#' ? '#' : '.') + cells.slice(middle)
            : cells.slice(0, middle) + cells.slice(middle + 1)
      cutLoose(one)
    }
  })
}
function setRoof(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const height = Number(event.target.value)
  change(() => {
    if (height >= roofs.min) here.value.roof = Math.min(roofs.max, height)
    else delete here.value.roof
  })
  event.target.value = String(here.value.roof ?? '')
}
function setLight(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const level = Number(event.target.value) / 100
  change(() => {
    if (level < 1) here.value.light = level
    else delete here.value.light
  })
}
const marks = computed(() => {
  const used = new Set(plan.value.grid.flatMap((cells) => cells.match(/[1-9]/g) ?? []))
  return [...used].sort()
})
function mark(digit: string, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const { value } = event.target
  change((now) => (now.marks[digit] = value.trim().toLowerCase().replaceAll(/\s+/g, '-')))
}

async function send(body: { id: string; map: string; story?: string }) {
  try {
    const reply = await fetch('/__mission', { method: 'POST', body: JSON.stringify(body) })
    notice.value = (reply.ok ? 'Saved to ' : '') + (await reply.text())
    return reply.ok
  } catch {
    notice.value = 'The development server did not answer.'
    return false
  }
}
async function save() {
  if (await send({ id: id.value, map: text.value })) localStorage.removeItem(key(id.value))
}
const naming = ref(false)
const title = ref('')
async function create() {
  const name = title.value
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^[-0-9]+|-+$/g, '')
  if (!slug.test(name)) {
    notice.value = 'Give the mission a name with letters in it.'
    return
  }
  const chapter = 1 + Math.max(0, ...missions.map((mission) => mission.chapter ?? 0))
  const story = blankStory(title.value.trim(), chapter)
  if (await send({ id: name, map: blankMap, story }))
    location.search = new URLSearchParams({ campaign: 'workshop', mission: name }).toString()
}
async function copy() {
  await navigator.clipboard.writeText(text.value)
  notice.value = 'Map copied. Paste it into a map.txt file.'
}

const playing = ref(false)
const attempt = ref(0)
const config = computed<Options>(() => ({
  name: props.name,
  skin: props.skin,
  map: 1,
  mode: 0,
  level: 1,
  players: missionPlayers(built.value.mission),
  online: false,
  room: '',
}))
function keydown(event: KeyboardEvent) {
  if (playing.value || event.target instanceof HTMLInputElement) return
  if ((event.metaKey || event.ctrlKey) && event.code === 'KeyZ') {
    event.preventDefault()
    undo()
  } else if ((event.metaKey || event.ctrlKey) && event.code === 'KeyS') {
    event.preventDefault()
    if (canSave) void save()
  } else if (!event.metaKey && !event.ctrlKey && tileOf(event.key)) brush.value = event.key
}
onMounted(() => window.addEventListener('keydown', keydown))
onUnmounted(() => {
  window.removeEventListener('keydown', keydown)
  clearTimeout(timer)
})
const groups = ['Ground', 'Cover', 'Aliens', 'Story'] as const
const weapons = Object.keys(gear)
</script>
<template>
  <Match
    v-if="playing"
    :key="attempt"
    :config="config"
    :draft="built.mission.arena"
    :campaign="built.mission"
    @retry="attempt++"
    @rename="$emit('rename', $event)"
    @exit="playing = false"
  />
  <main v-else class="workshop">
    <div class="bar">
      <button aria-label="Back to missions" @click="$emit('exit')"><ArrowLeft /></button>
      <h1>Mission Workshop</h1>
      <select
        aria-label="Mission"
        :value="id"
        @change="open(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="entry in drawn" :key="entry.id" :value="entry.id">
          {{ entry.story?.title ?? entry.id }}
        </option>
      </select>
      <button v-if="canSave && !naming" @click="naming = true"><Plus />New</button>
      <form v-if="naming" @submit.prevent="create">
        <input v-model="title" placeholder="Mission name" aria-label="Mission name" autofocus />
        <button>Create</button>
        <button type="button" @click="naming = false">Cancel</button>
      </form>
      <span class="space">{{ notice }}</span>
      <button :disabled="history.length === 0" @click="undo"><Undo2 />Undo</button>
      <button @click="copy"><Copy />Copy</button>
      <button v-if="canSave" :disabled="!dirty" @click="save">
        <Save />{{ dirty ? 'Save' : 'Saved' }}
      </button>
      <button class="play" :disabled="problems.length > 0 || inspecting" @click="playing = true">
        <Play fill="currentColor" />Play
      </button>
    </div>
    <div class="palette" role="group" aria-label="Tiles">
      <section v-for="group in groups" :key="group">
        <h2>{{ group }}</h2>
        <template v-for="entry in tiles" :key="entry.symbol">
          <button
            v-if="entry.group === group"
            :aria-pressed="brush === entry.symbol"
            @click="brush = entry.symbol"
          >
            <i :style="{ background: entry.color }">{{ entry.symbol }}</i>{{ entry.name }}
          </button>
        </template>
      </section>
    </div>
    <div class="scroll">
      <canvas
        ref="board"
        aria-label="Map. North is up."
        @pointerdown="press"
        @pointermove="drag"
        @pointerup="release"
        @pointercancel="release"
        @contextmenu.prevent
      ></canvas>
    </div>
    <aside>
      <section aria-live="polite">
        <h2>Check</h2>
        <p v-if="inspecting">Checking…</p>
        <p v-else-if="problems.length === 0" class="good">Ready to play</p>
        <ul v-else>
          <li v-for="problem in problems.slice(0, 8)" :key="problem">{{ problem }}</li>
        </ul>
      </section>
      <section>
        <h2>Area</h2>
        <input :value="here.name" aria-label="Area name" @change="rename" />
        <div class="row">
          <button @click="addArea">
            <Plus />{{ free ? 'Area next to it' : 'Area north of it' }}
          </button>
          <button
            :disabled="drawing.areas.length < 2"
            aria-label="Remove this area"
            @click="removeArea"
          >
            <Trash2 />
          </button>
        </div>
        <div class="row">
          <span>Height {{ here.rows.length * 2 }} m</span>
          <button aria-label="Shorter" @click="taller(-1)">−</button>
          <button aria-label="Taller" @click="taller(1)">+</button>
        </div>
        <div class="row">
          <span>{{ free ? 'Width' : 'Map width' }} {{ across * 2 }} m</span>
          <button aria-label="Narrower" @click="wider(-1)">−</button>
          <button aria-label="Wider" @click="wider(1)">+</button>
        </div>
        <div class="row">
          <select aria-label="Add a ready-made room" @change="addPiece">
            <option value="">Add a room…</option>
            <option v-for="piece in pieceNames" :key="piece" :value="piece">{{ piece }}</option>
          </select>
          <button aria-label="Turn this area" @click="turnArea"><RotateCw /></button>
        </div>
        <button v-if="!free" class="wide" @click="change(placeFreely)">Place areas freely</button>
        <div v-else class="row">
          <span>Move</span>
          <button aria-label="Move west" @click="change(() => shift(-1, 0))">←</button>
          <button aria-label="Move north" @click="change(() => shift(0, -1))">↑</button>
          <button aria-label="Move south" @click="change(() => shift(0, 1))">↓</button>
          <button aria-label="Move east" @click="change(() => shift(1, 0))">→</button>
        </div>
        <label class="setting">
          Roof, m
          <input
            type="number"
            :value="here.roof ?? ''"
            :min="roofs.min"
            :max="roofs.max"
            step="0.2"
            placeholder="open sky"
            @change="setRoof"
          />
        </label>
        <label class="setting">
          Light
          <input
            type="range"
            min="0"
            max="100"
            :value="(here.light ?? 1) * 100"
            @change="setLight"
          />
        </label>
        <div class="row" role="group" aria-label="The squad falls back">
          <span>Falls back</span>
          <button
            v-for="way in ways"
            :key="way"
            :aria-label="way"
            :aria-pressed="(here.back ?? 'north') === way"
            @click="change(() => (here.back = way))"
          >
            {{ way[0].toUpperCase() }}
          </button>
        </div>
      </section>
      <section>
        <h2>Look</h2>
        <div class="row">
          <button
            v-for="look in looks"
            :key="look"
            :aria-pressed="drawing.look === look"
            @click="change((now) => (now.look = look))"
          >
            {{ look }}
          </button>
        </div>
      </section>
      <section>
        <h2>World</h2>
        <div class="row">
          <span>Around it</span>
          <button
            v-for="outside in ['cliff', 'sea'] as const"
            :key="outside"
            :aria-pressed="drawing.outside === outside"
            @click="change((now) => (now.outside = outside))"
          >
            {{ outside }}
          </button>
        </div>
        <div class="row">
          <span>Brood</span>
          <button
            v-for="brood in ['loyal', 'wild'] as const"
            :key="brood"
            :aria-pressed="drawing.brood === brood"
            @click="change((now) => (now.brood = brood))"
          >
            {{ brood }}
          </button>
        </div>
      </section>
      <section v-if="marks.length > 0">
        <h2>Marks</h2>
        <label v-for="digit in marks" :key="digit"
          >{{ digit
          }}<input
            :value="drawing.marks[digit] ?? ''"
            list="weapons"
            placeholder="beacon, shotgun…"
            @change="mark(digit, $event)"
        /></label>
        <datalist id="weapons">
          <option v-for="weapon in weapons" :key="weapon" :value="weapon"></option>
        </datalist>
      </section>
      <section>
        <h2>Story</h2>
        <ol>
          <li v-for="(goal, index) in goals" :key="index">{{ goal.title }}</li>
        </ol>
        <p v-if="file?.story">Edit it in missions/{{ id }}/story.ts</p>
        <p v-else>No story yet, so you fight every area from south to north.</p>
      </section>
      <p class="tips">
        Drag to paint · right-drag for floor · hold Shift for a box · hold Alt to move an area ·
        type a symbol to pick it
      </p>
    </aside>
  </main>
</template>
<style scoped>
.workshop {
  position: fixed;
  inset: 0;
  display: grid;
  grid-template: auto 1fr / 236px 1fr 250px;
  background: #06182b;
  color: #dff5ff;
  font:
    700 13px/1.35 'Nunito Sans',
    sans-serif;
}
.bar {
  display: flex;
  grid-column: 1 / -1;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: #0b2a40;
}
h1 {
  margin: 0 8px 0 0;
  color: #ffdc54;
  font: normal 22px var(--round);
}
h2 {
  margin: 0 0 6px;
  font-style: normal;
  text-shadow: none;
  color: var(--ice);
  font: 700 14px var(--bold);
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.space {
  flex: 1;
  color: #ffe9a3;
  text-align: right;
}
form {
  display: flex;
  gap: 6px;
}
button,
input,
select {
  min-height: 32px;
  padding: 4px 10px;
  border: 1px solid #a6efff33;
  border-radius: 7px;
  background: #123a54;
  color: inherit;
  font: inherit;
}
input {
  min-width: 0;
  background: #041423;
}
button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
button:not(:disabled):hover {
  background: #1c5270;
}
button svg {
  width: 16px;
  height: 16px;
}
button[aria-pressed='true'] {
  background: #ffdc54;
  color: #0a2233;
}
.play:not(:disabled) {
  background: #ffb229;
  color: #0a2233;
}
.palette,
aside {
  overflow: auto;
  padding: 14px;
}
.palette button {
  justify-content: flex-start;
  width: 100%;
  margin-bottom: 3px;
  padding: 3px 8px 3px 4px;
  text-align: left;
}
.palette i {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 5px;
  color: #07182a;
  font:
    700 14px ui-monospace,
    monospace;
}
section {
  margin-bottom: 18px;
}
aside input {
  width: 100%;
  height: 32px;
  margin: 0;
}
aside label {
  display: grid;
  margin-top: 0;
  grid-template-columns: 16px 1fr;
  align-items: center;
  margin-bottom: 4px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}
.row span {
  flex: 1;
}
.wide {
  width: 100%;
  margin-top: 6px;
}
aside label.setting {
  grid-template-columns: 70px 1fr;
  margin-top: 6px;
}
.good {
  color: #7dffb2;
}
ul,
ol {
  margin: 0;
  padding-left: 20px;
}
ul {
  color: #ffb59c;
}
p {
  margin: 6px 0 0;
}
.tips {
  opacity: 0.7;
}
.scroll {
  overflow: auto;
  padding: 18px;
  background: #030d18;
}
canvas {
  display: block;
  margin: 0 auto;
  cursor: crosshair;
  touch-action: none;
}
@media (max-width: 900px) {
  .workshop {
    grid-template: auto 34dvh 1fr / 1fr 1fr;
  }
  .scroll {
    grid-row: 3;
    grid-column: 1 / -1;
  }
}
</style>
