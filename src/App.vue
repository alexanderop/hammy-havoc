<script setup lang="ts">
import { ref, reactive, computed, watch, defineAsyncComponent, onUnmounted } from 'vue'
import {
  Sunrise,
  Orbit,
  Gamepad2,
  Shirt,
  Trophy,
  Settings,
  Volume2,
  VolumeX,
  Keyboard,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Scan,
  Flag,
  UserRound,
  Users,
  X,
  Check,
  Bot,
  Play,
  Square,
  PawPrint,
  Map,
  Globe,
  Maximize,
  Pencil,
  ArrowLeft,
} from '@lucide/vue'
import {
  ctfMode,
  coast,
  basin,
  maps,
  paints,
  helmets,
  paintIndex,
  helmetIndex,
  rangerLook,
  lookName,
  difficulty,
  modes,
  invasionMode,
  goals,
  tutorial,
  type Options,
  type Checkpoint,
} from './catalog'
import RangerBadge from './RangerBadge.vue'
import CampaignIntro from './CampaignIntro.vue'
import LobbyMusic from './LobbyMusic.vue'
import { teamRosterSize } from './flags'
import { missions, rescueId } from './encounters'
import { saved } from './savedSettings'
import { minPlayers, maxPlayers, arenaDepth, arenaRadius } from './roster'
import { tone, announce, calls, prepareRadio, stopAnnouncer } from './audio'
const LockerPilot = defineAsyncComponent(() => import('./LockerPilot.vue'))
const Starfall = defineAsyncComponent(() => import('./Starfall.vue'))
const storyParams = new URLSearchParams(location.search)
const marigold = ref(storyParams.has('marigold') || storyParams.has('starfall'))
const storyId = Number(storyParams.get('starfall'))
const launchChapter = ref(
  storyParams.has('marigold')
    ? 1
    : Number.isInteger(storyId) && storyId >= 1 && storyId <= 12
      ? storyId
      : 0,
)
function adventure(id: number) {
  launchChapter.value = id
  marigold.value = true
}
const EscapeRun = defineAsyncComponent(() => import('./EscapeRun.vue'))
const Match = defineAsyncComponent(() => import('./Match.vue'))
const roomsAvailable = import.meta.env.MODE !== 'pages'
// The sky URL is consumed in a separate stylesheet, so resolve it against the page.
const artRoot = new URL('art/', document.baseURI).href
const canFullscreen = document.fullscreenEnabled
const page = ref('Play'),
  overlay = ref(''),
  muted = ref(localStorage.getItem('silent') === 'true'),
  music = ref(localStorage.getItem('starfallMusic') !== 'off'),
  announcer = ref(localStorage.getItem('announcer') !== 'off'),
  preview = ref(''),
  sensitivity = ref(saved('sensitivity')),
  playing = ref(false)
const initialMode = new URLSearchParams(location.search).get('mode')
const flags = initialMode === 'ctf'
const config = reactive<Options>({
  map:
    initialMode === 'invasion' ||
    flags ||
    new URLSearchParams(location.search).get('map') === 'sunspire'
      ? basin
      : coast,
  players: saved('matchPlayers'),
  mode: flags ? ctfMode : initialMode === 'invasion' ? invasionMode : 0,
  level: 1,
  skin: saved('rangerLook'),
  name: saved('nickname'),
  online: false,
  room: '',
})
watch(
  () => config.map,
  (map) => {
    if (map !== basin && config.mode === invasionMode) config.mode = 0
  },
  { flush: 'sync' },
)
const teams = computed(() => config.mode === ctfMode)
watch(
  teams,
  (value) => {
    if (value) config.players = teamRosterSize(config.players)
  },
  { immediate: true, flush: 'sync' },
)
const halfWidth = computed(() => arenaRadius(config.players, config.map))
watch(
  () => config.players,
  (count) => localStorage.setItem('matchPlayers', String(count)),
)
const stats = reactive({
  matches: saved('matches'),
  wins: saved('wins'),
  kos: saved('kos'),
})
const join = ref(''),
  issue = ref('')
const tabs = [
  { name: 'Play', icon: Gamepad2 },
  { name: 'Locker', icon: Shirt },
  { name: 'Stats', icon: Trophy },
]
const color = computed(() => paintIndex(config.skin))
const design = computed(() => helmetIndex(config.skin))
const title = computed(() => lookName(config.skin))
function cycleColor(step: number) {
  config.skin = rangerLook((color.value + step + paints.length) % paints.length, design.value)
}
watch(
  () => config.skin,
  (v) => localStorage.setItem('rangerLook', String(v)),
)
watch(sensitivity, (v) => localStorage.setItem('sensitivity', String(v)))
function cycle(key: 'map' | 'level', i: number) {
  const n = { map: maps.length, level: difficulty.length }[key]
  config[key] = (config[key] + i + n) % n
}
function openJoin() {
  config.gunner = false
  join.value = ''
  overlay.value = 'Join room'
}
function selectMap(i: number) {
  config.map = i
  close()
}
function buttonTone(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('button')) tone()
}
function close() {
  stopPreview()
  config.name = config.name.trim() || 'Hammy'
  localStorage.setItem('nickname', config.name)
  overlay.value = ''
}
const checkpoint = ref(saved('starfallRoom'))
const intro = ref<'campaign' | 'replay'>()
const flight = ref(false)
const standalone = ref(false)
const savedFlight = saved('starfallFlight')
const sector = ref(savedFlight ?? 0)
const pendingEscape = ref(savedFlight !== undefined)
function trackFlight(stage: number, rings = saved('flightRings'), kills = saved('flightKills')) {
  if (standalone.value) return
  sector.value = stage
  pendingEscape.value = true
  localStorage.setItem('flightRings', String(stage ? rings : 0))
  localStorage.setItem('flightKills', String(stage ? kills : 0))
  localStorage.setItem('starfallFlight', String(stage))
}
function launchFlight(direct = false) {
  standalone.value = direct
  if (!direct) trackFlight(sector.value)
  playing.value = flight.value = true
}
function finishFlight() {
  if (standalone.value) return
  sector.value = 0
  pendingEscape.value = false
  localStorage.removeItem('starfallFlight')
  localStorage.removeItem('starfallIntro')
  localStorage.removeItem('flightRings')
  localStorage.removeItem('flightKills')
  save({ mission: rescueId, stage: 0 })
}
function restartFromFlight() {
  finishFlight()
  launch({ mission: rescueId, stage: 0 })
}
function campaign() {
  if (pendingEscape.value) launchFlight()
  else if (checkpoint.value === 0 && !localStorage.getItem('starfallIntro')) {
    prepareRadio(0)
    intro.value = 'campaign'
    void import('./Match.vue')
  } else launch()
}
function replayIntro() {
  stopPreview()
  intro.value = 'replay'
}
function finishIntro() {
  const startCampaign = intro.value === 'campaign'
  intro.value = undefined
  if (startCampaign) {
    localStorage.setItem('starfallIntro', 'seen')
    launch()
  }
}
const deployment = ref<Options>()
const sequence = ref(0)
function save(spot: Checkpoint) {
  if (spot.mission === rescueId) {
    checkpoint.value = spot.stage
    localStorage.setItem('starfallRoom', String(spot.stage))
    if (spot.core) localStorage.setItem('starfallCore', spot.core)
    else localStorage.removeItem('starfallCore')
    localStorage.setItem('starfallKills', String(spot.kos ?? 0))
  } else localStorage.setItem('invasionCheckpoint', String(spot.mission * 3 + spot.stage))
}
function savedCheckpoint(): Checkpoint {
  return {
    mission: rescueId,
    stage: checkpoint.value,
    kos: saved('starfallKills'),
    core: checkpoint.value > 1 ? saved('starfallCore') : undefined,
  }
}
function launch(spot = savedCheckpoint()) {
  flight.value = false
  close()
  if (spot.mission === rescueId) prepareRadio(spot.stage)
  save(spot)
  sequence.value++
  deployment.value = {
    ...config,
    room: '',
    online: false,
    mode: 0,
    players: 4,
    map: missions[spot.mission].map,
    campaign: spot,
  }
  playing.value = true
  tone(155, 0.55, 600, 0.08, 'triangle')
}
function fieldMissions() {
  const value = saved('invasionCheckpoint')
  launch({ mission: Math.floor(value / 3), stage: value % 3 })
}
if (!marigold.value && new URLSearchParams(location.search).has('escape')) launchFlight(true)
else if (!marigold.value && new URLSearchParams(location.search).has('campaign')) campaign()
else if (!marigold.value && new URLSearchParams(location.search).has('invasion')) fieldMissions()
function start(code = '') {
  deployment.value = undefined
  close()
  config.room = code.trim().toUpperCase()
  playing.value = true
  issue.value = ''
  tone(380, 0.32, 1100, 0.11)
}
function record(kos: number, won: boolean) {
  stats.matches++
  stats.kos += kos
  if (won) stats.wins++
  Object.assign(localStorage, {
    matches: String(stats.matches),
    kos: String(stats.kos),
    wins: String(stats.wins),
  })
}
function exit(error = '') {
  flight.value = false
  playing.value = false
  if (error) {
    issue.value = error
    overlay.value = 'Connection'
  }
}
function sound() {
  muted.value = !muted.value
  localStorage.setItem('silent', String(muted.value))
  if (muted.value) stopPreview()
}
function toggleMusic() {
  music.value = !music.value
  localStorage.setItem('starfallMusic', music.value ? 'on' : 'off')
}
function toggleAnnouncer() {
  announcer.value = !announcer.value
  localStorage.setItem('announcer', announcer.value ? 'on' : 'off')
  if (!announcer.value) stopPreview()
}
function stopPreview() {
  stopAnnouncer()
  preview.value = ''
}
function previewCall(index: number) {
  preview.value = calls[index] ?? ''
  if (preview.value) void announce(preview.value, () => previewCall(index + 1))
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape' && !playing.value && !intro.value && !marigold.value) {
    if (overlay.value) close()
    else page.value = 'Play'
  }
}
window.addEventListener('keydown', escape)
onUnmounted(() => window.removeEventListener('keydown', escape))
async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
</script>
<template>
  <Starfall
    v-if="marigold"
    :start="launchChapter"
    :sensitivity="sensitivity"
    :music="music"
    @exit="marigold = false"
  />
  <CampaignIntro v-else-if="intro" :muted="muted" :music="music" @finish="finishIntro" />
  <template v-else-if="playing"
    ><div class="loading">Entering arena…</div>
    <EscapeRun
      v-if="flight"
      :sector="standalone ? 0 : sector"
      :campaign="!standalone"
      :rings="standalone ? 0 : saved('flightRings')"
      :kills="standalone ? 0 : saved('flightKills')"
      @restart="restartFromFlight"
      @exit="exit"
      @checkpoint="trackFlight"
      @complete="finishFlight" />
    <Match
      v-else
      @escape="launchFlight()"
      :key="sequence"
      :config="deployment ?? { ...config }"
      @launch="launch"
      @field="fieldMissions"
      @save="save"
      :sensitivity="sensitivity"
      @exit="exit"
      @record="record"
  /></template>
  <main v-else class="lobby" @click.capture="buttonTone">
    <LobbyMusic :enabled="music && !muted" :previewing="!!preview" />
    <div
      class="sky"
      :style="{
        '--sky':
          'url(' +
          artRoot +
          (config.map === coast ? 'tide-relay' : config.map === 0 ? 'isles' : 'map' + config.map) +
          '.webp)',
      }"
    ></div>
    <div class="sparkles" aria-hidden="true">
      <i
        v-for="i in 28"
        :key="i"
        :style="{
          left: ((i * 17.37) % 100) + '%',
          bottom: ((i * i) % 65) + '%',
          animationDelay: -i * 0.71 + 's',
        }"
      ></i>
    </div>
    <header>
      <h1 aria-label="Hammy Havoc" class="logo">
        <span>HAMMY</span><span>HAV<PawPrint fill="currentColor" />C</span>
      </h1>
      <nav>
        <div class="port-launch">
          <button @click="adventure(0)" title="Story · 12 missions">Starfall</button>
          <button
            @click="adventure(1)"
            title="Port Marigold · Mission 01"
            aria-label="Port Marigold"
          >
            <Sunrise />
          </button>
        </div>
        <button
          class="campaign-launch"
          aria-label="Campaign"
          @click="campaign()"
          :title="
            checkpoint
              ? 'Continue ' + missions[rescueId].name
              : 'Rescue Princess Nova from the aliens'
          "
        >
          <Orbit />Campaign <small v-if="pendingEscape">Escape</small
          ><small v-else-if="checkpoint">Resume</small>
        </button>
        <button
          v-for="tab in tabs"
          :key="tab.name"
          :class="{ active: page === tab.name }"
          @click="page = tab.name"
        >
          <component :is="tab.icon" />{{ tab.name }}
        </button>
      </nav>
      <div class="tools">
        <button :aria-label="muted ? 'Enable sound' : 'Mute sound'" @click="sound">
          <VolumeX v-if="muted" /><Volume2 v-else /></button
        ><button aria-label="Settings" @click="overlay = 'Settings'"><Settings /></button>
      </div>
    </header>
    <section class="hero" aria-label="Reef Ranger preview">
      <div class="pad"><div></div></div>
      <LockerPilot v-if="page === 'Locker'" :name="title" :skin="config.skin" />
      <template v-else>
        <LockerPilot idle :name="title" :skin="config.skin" />
        <button class="inspect" aria-label="Preview animations in Locker" @click="page = 'Locker'">
          <span>Preview in 3D</span>
        </button>
      </template>
      <div class="skin-picker">
        <button aria-label="Previous color" @click="cycleColor(-1)"><ChevronLeft /></button>
        <button class="skin-name" @click="page = 'Locker'">
          <Shirt /><span
            >Reef Ranger<small>{{ paints[color].name }} · {{ helmets[design] }}</small></span
          >
        </button>
        <button aria-label="Next color" @click="cycleColor(1)"><ChevronRight /></button>
      </div>
    </section>
    <div class="right">
      <section class="panel setup" v-if="page === 'Play'">
        <div v-if="roomsAvailable" class="switch">
          <button :class="{ selected: !config.online }" @click="config.online = false">
            <UserRound fill="currentColor" />Single Player
          </button>
          <button :class="{ selected: config.online }" @click="config.online = true">
            <Users fill="currentColor" />Online
          </button>
        </div>
        <h3>
          <Map />Map
          <span class="arena-size" aria-live="polite"
            >Auto · {{ halfWidth * 2 }} × {{ arenaDepth(halfWidth, config.map) * 2 }}</span
          >
        </h3>
        <div
          class="map"
          :style="{ backgroundImage: 'url(' + artRoot + 'map' + config.map + '.webp)' }"
        >
          <button aria-label="Previous map" @click="cycle('map', -1)"><ChevronLeft /></button>
          <button class="map-name" @click="overlay = 'Choose map'">
            {{ maps[config.map] }}
            <span class="dots"
              ><i v-for="(_, i) in maps" :class="{ on: config.map === i }" :key="i"></i
            ></span>
          </button>
          <button aria-label="Next map" @click="cycle('map', 1)"><ChevronRight /></button>
        </div>
        <h3><Gamepad2 />Game Mode</h3>
        <div class="modes">
          <button
            v-for="(mode, i) in config.map === basin ? modes : modes.slice(0, invasionMode)"
            :key="mode"
            :class="{ selected: config.mode === i }"
            @click="config.mode = i"
            :aria-pressed="config.mode === i"
            :title="goals[i]"
          >
            <Crosshair v-if="!i" /><Scan v-else-if="i === 1" /><Orbit
              v-else-if="i === invasionMode"
            /><Flag v-else fill="currentColor" />{{ mode }}<b v-if="config.mode === i"><Check /></b>
          </button>
        </div>
        <div class="difficulty roster">
          <section>
            <h3><Users />Players</h3>
            <span>{{
              teams
                ? config.players / 2 + ' vs ' + config.players / 2 + ' · First to 3 flags'
                : config.online
                  ? 'Bots fill open slots'
                  : 'You + ' + (config.players - 1) + (config.players === 2 ? ' bot' : ' bots')
            }}</span>
          </section>
          <div>
            <button
              aria-label="Fewer players"
              :disabled="config.players === (teams ? 4 : minPlayers)"
              @click="config.players -= teams ? 2 : 1"
            >
              <ChevronLeft />
            </button>
            <output aria-label="Total players">{{ config.players }}</output>
            <button
              aria-label="More players"
              :disabled="config.players === maxPlayers"
              @click="config.players += teams ? 2 : 1"
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div class="difficulty" v-if="!config.online">
          <h3><Bot />Bot Difficulty</h3>
          <div>
            <button aria-label="Lower difficulty" @click="cycle('level', -1)">
              <ChevronLeft /></button
            >{{ difficulty[config.level]
            }}<button aria-label="Higher difficulty" @click="cycle('level', 1)">
              <ChevronRight />
            </button>
          </div>
        </div>
        <button v-else class="join" @click="openJoin"><Globe />Join with room code</button>
        <button class="cta" @click="start()">
          <Play fill="currentColor" />{{ config.online ? 'Create room' : 'Start Match' }}
        </button>
      </section>
      <section class="panel extra" v-else>
        <button class="back" @click="page = 'Play'"><ArrowLeft />Play</button>
        <h2>{{ page }}</h2>
        <template v-if="page === 'Locker'">
          <h3>
            Armor color <span class="look-label">{{ paints[color].name }}</span>
          </h3>
          <div class="paints" role="group" aria-label="Armor color">
            <button
              v-for="(paint, i) in paints"
              :key="paint.name"
              :title="paint.name"
              :aria-label="paint.name"
              :style="{ '--paint': paint.hex }"
              :aria-pressed="color === i"
              @click="config.skin = rangerLook(i, design)"
            >
              <Check v-if="color === i" />
            </button>
          </div>
          <h3>
            Helmet <span class="look-label">{{ helmets[design] }}</span>
          </h3>
          <div class="helmets" role="group" aria-label="Helmet">
            <button
              v-for="(helmet, i) in helmets"
              :key="helmet"
              :aria-pressed="design === i"
              :class="{ selected: design === i }"
              @click="config.skin = rangerLook(color, i)"
            >
              <RangerBadge :skin="rangerLook(color, i)" />{{ helmet }}
              <b v-if="design === i"><Check /></b>
            </button>
          </div>
          <button class="cta" @click="page = 'Play'"><Check />Ready</button>
        </template>
        <template v-else>
          <button class="profile" @click="overlay = 'Settings'">
            <RangerBadge :skin="config.skin" />{{ config.name }} <Pencil />
          </button>
          <div class="stat">
            <Gamepad2 />Matches <span>{{ stats.matches }}</span>
          </div>
          <div class="stat">
            <Trophy />Wins <span>{{ stats.wins }}</span>
          </div>
          <div class="stat">
            <Crosshair />Knockouts <span>{{ stats.kos }}</span>
          </div>
          <p>Completed matches on this device</p>
        </template>
      </section>
    </div>
    <button class="controls" @click="overlay = 'Controls'"><Keyboard />Controls</button>
    <div class="veil" v-if="overlay" @click.self="close">
      <section role="dialog" aria-modal="true" :aria-label="overlay" class="panel extra modal">
        <button class="close" aria-label="Close" @click="close"><X /></button>
        <h2>{{ overlay }}</h2>
        <template v-if="overlay === 'Controls'">
          <div class="keys" v-for="[key, action] in tutorial" :key="key">
            <kbd>{{ key }}</kbd>{{ action }}
          </div>
          <p v-for="(goal, i) in goals" :key="i">
            <strong>{{ modes[i] }}</strong> · {{ goal }}
          </p>
        </template>
        <template v-if="overlay === 'Settings'">
          <label
            >Player name<input v-model="config.name" maxlength="14" @keydown.enter="close"
          /></label>
          <label
            >Look sensitivity · {{ sensitivity }}%<input
              type="range"
              min="20"
              max="180"
              v-model.number="sensitivity"
          /></label>
          <button class="join" @click="sound">
            <VolumeX v-if="muted" /><Volume2 v-else />Sound {{ muted ? 'off' : 'on' }}
          </button>
          <button class="join" @click="replayIntro"><Play />Replay campaign intro</button>
          <button class="join" :aria-pressed="music" @click="toggleMusic">
            Lobby &amp; campaign music {{ music ? 'on' : 'off' }}
          </button>
          <div class="voice-controls">
            <button class="join" :aria-pressed="announcer" @click="toggleAnnouncer">
              Announcer {{ announcer ? 'on' : 'off' }}
            </button>
            <button
              class="join"
              :disabled="muted || !announcer"
              @click="preview ? stopPreview() : previewCall(0)"
              :aria-label="preview ? 'Stop preview' : 'Preview announcer'"
            >
              <Square v-if="preview" fill="currentColor" /><Play v-else fill="currentColor" />
              {{ preview || 'Preview' }}
            </button>
          </div>
          <button v-if="canFullscreen" class="join" @click="fullscreen">
            <Maximize />Toggle fullscreen
          </button>
          <button class="cta" @click="close">Done</button>
        </template>
        <form v-if="overlay === 'Join room'" @submit.prevent="start(join)">
          <label
            >Room code<input
              required
              placeholder="ABCDE"
              maxlength="5"
              minlength="5"
              pattern="[A-Za-z0-9]{5}"
              v-model.trim="join"
              style="text-transform: uppercase"
          /></label>
          <label class="crew-choice"
            ><input type="checkbox" v-model="config.gunner" />Ride with host · gunner seat, then
            passenger</label
          >
          <button class="cta">Join match</button>
        </form>
        <p v-if="issue && overlay === 'Connection'">{{ issue }}</p>
        <template v-if="overlay === 'Choose map'"
          ><button
            v-for="(m, i) in maps"
            :key="m"
            class="map choice"
            :style="{
              backgroundImage:
                'linear-gradient(0deg,#081636b0,transparent),url(' + artRoot + 'map' + i + '.webp)',
            }"
            @click="selectMap(i)"
          >
            {{ m }}
          </button></template
        >
      </section>
    </div>
  </main>
</template>
