<script setup lang="ts">
import { outfit, dress, advance, rewards, styles, type Progress } from './wardrobe'
import type { Destination } from './lobby'
import PilotOptions from './PilotOptions.vue'
import Wardrobe from './Wardrobe.vue'
import PlayerName from './PlayerName.vue'
import CustomGame from './CustomGame.vue'
import { leg } from './maps/bloomworks/definition'
import { cleanName, nameLimit } from './names'
import { botLevels, botDifficulty, standardRules, sameRules, goal, type Rules } from './customRules'
import { achievements, unlocks } from './report'
import type { Pilot } from './arena'
import { ref, shallowRef, reactive, computed, watch, defineAsyncComponent, onUnmounted } from 'vue'
import {
  Sun,
  GraduationCap,
  Medal,
  Shuffle,
  Swords,
  Lock,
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
  Gauge,
  Scan,
  Flag,
  Users,
  Zap,
  X,
  Check,
  Bot,
  Play,
  Square,
  PawPrint,
  Map as MapIcon,
  Globe,
  Maximize,
  Pencil,
  ArrowLeft,
  FlaskConical,
} from '@lucide/vue'
import {
  ctfMode,
  escortMode,
  oddballMode,
  deathmatchMode,
  fiestaMode,
  isTeamMode,
  coast,
  basin,
  maps,
  paints,
  helmets,
  paintIndex,
  helmetIndex,
  rangerLook,
  isTracker,
  trackerLook,
  pilotName,
  lookName,
  modes,
  invasionMode,
  goals,
  type Options,
} from './catalog'
import { earnedKey, missions, practiceOptions, type Mission } from './academy'
import Academy from './Academy.vue'
import type { Play as PlayStyle } from './roomProtocol'
import RangerBadge from './RangerBadge.vue'
import LobbyMusic from './LobbyMusic.vue'
import { arenaDefinition, arenaSlot, arenas } from './maps/registry'
import { teamRosterSize } from './flags'
import ControlSettings from './ControlSettings.vue'
import { provideControls } from './useArenaControls'
import GraphicsSettings from './GraphicsSettings.vue'
import { saved } from './savedSettings'
import { minPlayers, maxPlayers, arenaDepth, arenaRadius } from './roster'
import { tone, announce, calls, stopAnnouncer } from './audio'
const TrackStudio =
  import.meta.env.DEV && new URLSearchParams(location.search).has('track-studio')
    ? defineAsyncComponent(() => import('./race/TrackStudio.vue'))
    : undefined
const Slipstream = defineAsyncComponent(() => import('./race/Slipstream.vue'))
const MapWorkshop = defineAsyncComponent(() => import('./MapWorkshop.vue'))
const LockerPilot = defineAsyncComponent(() => import('./LockerPilot.vue'))
const Campaign = defineAsyncComponent(() => import('./campaign/Campaign.vue'))
const AlienLab = defineAsyncComponent(() => import('./campaign/lab/AlienLab.vue'))
const MissionWorkshop = defineAsyncComponent(
  () => import('./campaign/workshop/MissionWorkshop.vue'),
)
const Match = defineAsyncComponent(() => import('./Match.vue'))
const roomsAvailable = import.meta.env.MODE !== 'pages'
// The sky URL is consumed in a separate stylesheet, so resolve it against the page.
const artRoot = new URL('art/', document.baseURI).href
const canFullscreen = document.fullscreenEnabled
const params = new URLSearchParams(location.search)
const { guide } = provideControls()
const page = ref(params.has('tutorial') ? 'Tutorial' : 'Play'),
  overlay = ref(''),
  muted = ref(localStorage.getItem('silent') === 'true'),
  music = ref(
    (localStorage.getItem('lobbyMusic') ?? localStorage.getItem('starfallMusic')) !== 'off',
  ),
  announcer = ref(localStorage.getItem('announcer') !== 'off'),
  preview = ref(''),
  playing = ref(false)
const editing = ref(params.has('editor'))
const campaigning = ref(params.has('campaign'))
const missionId = ref(params.get('campaign') ?? '')
const initialMode = params.get('mode')
const linkedModes = new Map([
  ['escort', escortMode],
  ['oddball', oddballMode],
  ['tdm', deathmatchMode],
  ['ctf', ctfMode],
  ['fiesta', fiestaMode],
  ['invasion', invasionMode],
])
const flags = initialMode === 'ctf'
const racing = ref(initialMode === 'race')
const config = reactive<Options>({
  map:
    arenaSlot(params.get('map') ?? '') ??
    (initialMode === 'escort'
      ? arenaSlot('bloomworks')!
      : initialMode === 'invasion' || flags || params.get('map') === 'sunspire'
        ? basin
        : coast),
  players: saved('matchPlayers'),
  mode: linkedModes.get(initialMode ?? '') ?? 0,
  level: 1,
  skin: saved('rangerLook'),
  name: saved('nickname'),
  online: roomsAvailable,
  room: '',
})
watch(
  () => config.map,
  (map, previous) => {
    const available = arenaDefinition(map).modes
    if (available.includes(escortMode)) {
      const players = Number(localStorage.getItem('escortPlayers'))
      config.players = [4, 6, 8].includes(players) ? players : 8
    } else if (previous !== undefined && arenaDefinition(previous).modes.includes(escortMode))
      config.players = saved('matchPlayers')
    if (!available.includes(config.mode)) config.mode = available[0]
  },
  { immediate: true, flush: 'sync' },
)
const variants = reactive(new Map<number, Rules>())
const rules = computed(() => variants.get(config.mode) ?? standardRules(config.mode))
function cycleBots(step: number) {
  applyRules({
    ...rules.value,
    bots: botLevels[(rules.value.bots + step + botLevels.length) % botLevels.length],
  })
}
function applyRules(next: Rules) {
  variants.set(config.mode, next)
}
const gameOptions = computed(() => {
  const options = { ...config, level: rules.value.bots }
  if (
    !options.room &&
    play.value !== 'quick' &&
    !sameRules(rules.value, standardRules(options.mode))
  )
    options.rules = { ...rules.value }
  return options
})
const teams = computed(() => isTeamMode(config.mode))
watch(
  teams,
  (value) => {
    if (value) config.players = teamRosterSize(config.players)
  },
  { immediate: true, flush: 'sync' },
)
const selected = computed(() => arenaDefinition(config.map))
const halfWidth = computed(() => arenaRadius(config.players, config.map))
watch(
  () => config.players,
  (count) =>
    localStorage.setItem(
      config.mode === escortMode ? 'escortPlayers' : 'matchPlayers',
      String(count),
    ),
)
const stats = reactive({
  matches: saved('matches'),
  wins: saved('wins'),
  kos: saved('kos'),
})
const play = ref<PlayStyle>()
const join = ref(''),
  issue = ref('')
const tabs = [
  { name: 'Play', icon: Gamepad2 },
  { name: 'Tutorial', icon: GraduationCap },
  { name: 'Locker', icon: Shirt },
  { name: 'Stats', icon: Trophy },
]
const color = computed(() => paintIndex(config.skin))
const tracker = computed(() => isTracker(config.skin))
const design = ref(helmetIndex(config.skin))
function chooseColor(i: number) {
  config.skin = dress(
    tracker.value ? trackerLook(i) : rangerLook(i, design.value),
    outfit(config.skin),
  )
}
const title = computed(() => lookName(config.skin))
function cycleColor(step: number) {
  chooseColor((color.value + step + paints.length) % paints.length)
}
watch(
  () => config.skin,
  (v) => localStorage.setItem('rangerLook', String(v)),
)
function cycleMap(i: number) {
  config.map = (config.map + i + maps.length) % maps.length
}
const destination = shallowRef<Destination>()
function changeGame(next: Destination) {
  destination.value = next
  racing.value = !racing.value
  playing.value = !racing.value
  config.online = true
  config.room = next.room
  config.gunner = false
  play.value = undefined
}
function openRace() {
  destination.value = undefined
  close()
  racing.value = true
}
function openJoin() {
  config.gunner = false
  join.value = ''
  overlay.value = 'Join room'
}
const invite = params.get('room')?.toUpperCase()
if (!racing.value && roomsAvailable && invite && /^[A-Z0-9]{5}$/.test(invite)) {
  openJoin()
  join.value = invite
}
function openWorkshop() {
  close()
  editing.value = true
}
// The Lab writes its pose into the address bar, so leaving puts the lobby's address back.
let lobbyUrl = location.pathname
function openCampaign(id: string) {
  close()
  if (!campaigning.value) lobbyUrl = location.href
  missionId.value = id
  campaigning.value = true
}
function openMissions() {
  history.replaceState(history.state, '', '?campaign')
  missionId.value = ''
}
function leaveLab() {
  history.replaceState(history.state, '', lobbyUrl)
  leaveCampaign()
}
function leaveMissions(error = '') {
  history.replaceState(history.state, '', lobbyUrl)
  leaveCampaign(error)
}
function selectMap(i: number) {
  config.map = i
  close()
}
function buttonTone(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('button')) tone()
}
function rename(name: string) {
  config.name = cleanName(name) || 'Hammy'
  localStorage.setItem('nickname', config.name)
}
function close() {
  stopPreview()
  rename(config.name)
  overlay.value = ''
}
const lesson = shallowRef<Mission>()
const attempt = ref(0)
function train(mission: Mission) {
  lesson.value = mission
  attempt.value++
  playing.value = true
  tone(380, 0.32, 1100, 0.11)
}
function start(code = '', style?: PlayStyle) {
  destination.value = undefined
  play.value = style
  if (!code) config.gunner = false
  close()
  config.room = code.trim().toUpperCase()
  playing.value = true
  issue.value = ''
  tone(380, 0.32, 1100, 0.11)
}
const collected = reactive(
  new Set(
    Object.keys(achievements).filter((key) => localStorage.getItem('earned.' + key) === 'yes'),
  ),
)
const unlocked = ref<string[]>([])
const progress = reactive<Progress>({
  wins: stats.wins,
  kos: stats.kos,
  teams: saved('teams'),
  fiestas: saved('fiestas'),
  flags: Math.max(Number(collected.has('capture')), saved('flags')),
  streak: collected.has('spree') ? 5 : saved('streak'),
  training: 0,
})
function syncTraining() {
  progress.training = missions.filter((m) => localStorage.getItem(earnedKey(m)) === 'yes').length
}
syncTraining()
function equip(skin: number) {
  config.skin = skin
  if (!isTracker(skin)) design.value = helmetIndex(skin)
}
function record(player: Pilot, won: boolean, mode: number) {
  const pending = rewards.filter((r) => progress[r.key] < r.target)
  const { kos } = player
  stats.matches++
  stats.kos += kos
  if (won) stats.wins++
  advance(progress, mode, won, player.report)
  progress.kos = stats.kos
  progress.wins = stats.wins
  for (const key of ['teams', 'fiestas', 'flags', 'streak'] as const)
    localStorage.setItem('style.' + key, String(progress[key]))
  unlocked.value = unlocks(player, won, stats.matches, stats.kos).filter(
    (key) => !collected.has(key),
  )
  for (const key of unlocked.value) {
    collected.add(key)
    localStorage.setItem('earned.' + key, 'yes')
  }
  for (const r of pending)
    if (progress[r.key] >= r.target) unlocked.value.push('style:' + styles[r.part][r.index])
  Object.assign(localStorage, {
    matches: String(stats.matches),
    kos: String(stats.kos),
    wins: String(stats.wins),
  })
}
function exit(error = '') {
  syncTraining()
  lesson.value = undefined
  playing.value = false
  if (error) {
    issue.value = error
    overlay.value = 'Connection'
  }
}
function leaveCampaign(error = '') {
  campaigning.value = false
  exit(error)
}
function sound() {
  muted.value = !muted.value
  localStorage.setItem('silent', String(muted.value))
  if (muted.value) stopPreview()
}
function toggleMusic() {
  music.value = !music.value
  localStorage.setItem('lobbyMusic', music.value ? 'on' : 'off')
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
  if (e.key === 'Escape' && !playing.value && !racing.value) {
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
  <TrackStudio v-if="TrackStudio" />
  <Slipstream
    v-else-if="racing"
    :name="config.name"
    :skin="config.skin"
    :muted="muted"
    :music="music"
    :online="roomsAvailable"
    @rename="rename"
    @sound="sound"
    :destination="destination"
    @switch="changeGame"
    @exit="racing = false"
  />
  <AlienLab v-else-if="campaigning && missionId === 'lab'" @exit="leaveLab" />
  <MissionWorkshop
    v-else-if="campaigning && missionId === 'workshop'"
    :name="config.name"
    :skin="config.skin"
    @rename="rename"
    @exit="openMissions"
  />
  <Campaign
    v-else-if="campaigning"
    :mission="missionId"
    :name="config.name"
    :skin="config.skin"
    @rename="rename"
    @open="openCampaign"
    @exit="leaveMissions"
  />
  <MapWorkshop
    v-else-if="editing"
    :config="{ ...config }"
    @rename="rename"
    @close="editing = false"
  />
  <template v-else-if="playing">
    <div class="loading">Entering arena…</div>
    <Match
      v-if="lesson"
      :key="attempt"
      :mission="lesson"
      :config="practiceOptions(config, lesson)"
      @rename="rename"
      @exit="exit"
      @train="train"
    />
    <Match
      v-else
      :config="gameOptions"
      :progress="progress"
      :ticket="destination?.ticket"
      @switch="changeGame"
      @equip="equip"
      @rename="rename"
      @exit="exit"
      :play="play"
      :unlocked="unlocked"
      @record="record"
    />
  </template>
  <main v-else class="lobby" @click.capture="buttonTone">
    <LobbyMusic :enabled="music && !muted" :previewing="!!preview" />
    <div
      class="sky"
      :class="{ bloomworks: config.mode === escortMode }"
      :style="{
        '--sky': 'url(' + artRoot + selected.backdrop + ')',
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
        <button
          v-for="tab in tabs"
          :key="tab.name"
          :class="{ active: page === tab.name }"
          @click="page = tab.name"
        >
          <component :is="tab.icon" />{{ tab.name }}
        </button>
        <button class="race-link" @click="openRace"><Gauge />Slipstream</button>
      </nav>
      <div class="tools">
        <button :aria-label="muted ? 'Enable sound' : 'Mute sound'" @click="sound">
          <VolumeX v-if="muted" /><Volume2 v-else /></button
        ><button aria-label="Settings" @click="overlay = 'Settings'"><Settings /></button>
      </div>
    </header>
    <Academy v-if="page === 'Tutorial'" :missions="missions" @train="train" @play="page = 'Play'" />
    <section v-else class="hero" :aria-label="pilotName(config.skin) + ' preview'">
      <div class="pad"><div></div></div>
      <LockerPilot
        v-if="page === 'Locker'"
        :pilot-name="config.name"
        :name="title"
        :skin="config.skin"
      />
      <template v-else>
        <LockerPilot idle :pilot-name="config.name" :name="title" :skin="config.skin" />
        <button class="inspect" aria-label="Preview animations in Locker" @click="page = 'Locker'">
          <span>Preview in 3D</span>
        </button>
      </template>
      <PlayerName v-if="page !== 'Locker'" profile :name="config.name" @rename="rename" />
      <div class="skin-picker">
        <button aria-label="Previous color" @click="cycleColor(-1)"><ChevronLeft /></button>
        <button class="skin-name" @click="page = 'Locker'">
          <Shirt /><span
            >{{ pilotName(config.skin)
            }}<small
              >{{ paints[color].name }} · {{ tracker ? 'Bounty hunter' : helmets[design] }}</small
            ></span
          >
        </button>
        <button aria-label="Next color" @click="cycleColor(1)"><ChevronRight /></button>
      </div>
    </section>
    <div v-if="page !== 'Tutorial'" class="right">
      <section class="panel setup" v-if="page === 'Play'">
        <div v-if="roomsAvailable" class="switch" role="group" aria-label="Match type">
          <button
            :class="{ selected: config.online }"
            :aria-pressed="config.online"
            @click="config.online = true"
          >
            <Users fill="currentColor" />Online
          </button>
          <button
            :class="{ selected: !config.online }"
            :aria-pressed="!config.online"
            @click="config.online = false"
          >
            <Bot />Bots
          </button>
        </div>
        <h3>
          <MapIcon />Map
          <span v-if="config.mode === escortMode" class="arena-size" aria-live="polite"
            >{{ rules.target * leg }} m route</span
          >
          <span v-else class="arena-size" aria-live="polite"
            >Auto · {{ halfWidth * 2 }} × {{ arenaDepth(halfWidth, config.map) * 2 }}</span
          >
        </h3>
        <div class="map" :style="{ backgroundImage: 'url(' + artRoot + selected.preview + ')' }">
          <button aria-label="Previous map" @click="cycleMap(-1)"><ChevronLeft /></button>
          <button class="map-name" @click="overlay = 'Choose map'">
            {{ maps[config.map] }}
            <span class="dots"
              ><i v-for="(_, i) in maps" :class="{ on: config.map === i }" :key="i"></i
            ></span>
          </button>
          <button aria-label="Next map" @click="cycleMap(1)"><ChevronRight /></button>
        </div>
        <h3>
          <Gamepad2 />Game Mode
          <CustomGame
            :mode="config.mode"
            :rules="rules"
            :online="config.online"
            @apply="applyRules"
          />
        </h3>
        <div v-if="config.mode === escortMode" class="operation-mode">
          <Sun /><strong>Escort</strong><span>Operation Sunseed</span>
        </div>
        <div v-else class="modes">
          <button
            v-if="!selected.modes.includes(invasionMode)"
            class="sunseed-choice"
            title="Play Escort on Bloomworks"
            @click="config.map = arenaSlot('bloomworks')!"
          >
            <Flag /> Escort
          </button>
          <button
            v-for="i in selected.modes"
            :key="i"
            :class="{ selected: config.mode === i }"
            @click="config.mode = i"
            :aria-pressed="config.mode === i"
            :title="config.mode === i ? goal(i, rules.target) : goals[i]"
          >
            <Crosshair v-if="!i" /><Scan v-else-if="i === 1" /><Orbit
              v-else-if="i === invasionMode || i === oddballMode"
            /><Swords v-else-if="i === deathmatchMode" /><Shuffle
              v-else-if="i === fiestaMode"
            /><Flag v-else fill="currentColor" />{{ modes[i]
            }}<b v-if="config.mode === i"><Check /></b>
          </button>
        </div>
        <div class="difficulty roster">
          <section>
            <h3><Users />Players</h3>
            <span>{{
              config.mode === escortMode
                ? config.players / 2 + ' vs ' + config.players / 2 + ' · Push & defend'
                : teams
                  ? config.players / 2 +
                    ' vs ' +
                    config.players / 2 +
                    ' · First to ' +
                    rules.target +
                    (config.mode === oddballMode
                      ? ' seconds'
                      : config.mode === ctfMode
                        ? rules.target === 1
                          ? ' flag'
                          : ' flags'
                        : ' KOs')
                  : config.mode === fiestaMode
                    ? 'New gear every life · First to ' + rules.target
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
            <button aria-label="Lower difficulty" @click="cycleBots(-1)">
              <ChevronLeft /></button
            >{{ botDifficulty[rules.bots]
            }}<button aria-label="Higher difficulty" @click="cycleBots(1)">
              <ChevronRight />
            </button>
          </div>
        </div>
        <div v-else class="room-choices">
          <button class="join" @click="openJoin" aria-label="Join with room code">
            <Globe />Join with code
          </button>
          <button class="join" @click="start()" title="Start a private match without waiting">
            <Zap />Instant room
          </button>
        </div>
        <div v-if="config.online" class="room-choices primary-choices">
          <button
            class="cta"
            @click="start('', 'quick')"
            title="Find players with the same arena, mode and roster size"
          >
            <Play fill="currentColor" />Quick Play
          </button>
          <button
            class="cta private-room"
            @click="start('', 'party')"
            title="Invite friends, chat and vote before playing"
          >
            Create room
          </button>
        </div>
        <button v-else class="cta" @click="start()"><Play fill="currentColor" />Start Match</button>
      </section>
      <section class="panel extra" :class="{ wardrobe: page === 'Locker' }" v-else>
        <button class="back" @click="page = 'Play'"><ArrowLeft />Play</button>
        <h2>{{ page }}</h2>
        <Wardrobe
          v-if="page === 'Locker'"
          :skin="config.skin"
          :name="config.name"
          :progress="progress"
          @equip="equip"
          @rename="rename"
          @ready="page = 'Play'"
        >
          <PilotOptions :skin="config.skin" :design="design" @equip="equip" />
        </Wardrobe>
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
          <button class="join" @click="overlay = 'Achievements'">
            <Medal />Achievements · {{ collected.size }} / {{ Object.keys(achievements).length }}
          </button>
          <p>Completed matches on this device</p>
        </template>
      </section>
    </div>
    <button v-if="page !== 'Tutorial'" class="controls" @click="overlay = 'Controls'">
      <Keyboard />Controls
    </button>
    <a v-if="page === 'Play'" class="watch-trailer" href="./trailer/">
      <Play fill="currentColor" />Watch trailer
    </a>
    <div class="veil" v-if="overlay" @click.self="close">
      <section
        role="dialog"
        aria-modal="true"
        :aria-label="overlay"
        class="panel extra modal"
        :class="{ 'arena-picker': overlay === 'Choose map' }"
      >
        <button class="close" aria-label="Close" @click="close"><X /></button>
        <h2>{{ overlay }}</h2>
        <template v-if="overlay === 'Achievements'">
          <p>
            {{ collected.size }} of {{ Object.keys(achievements).length }} earned on this device.
            Finish a round to save new awards.
          </p>
          <div
            v-for="([name, goal], key) in achievements"
            :key="key"
            class="achievement"
            :class="{ earned: collected.has(key) }"
          >
            <Medal v-if="collected.has(key)" aria-label="Earned" /><Lock
              v-else
              aria-label="Locked"
            />
            <div>
              <strong>{{ name }}</strong><span>{{ goal }}</span>
            </div>
          </div>
        </template>
        <template v-if="overlay === 'Controls'">
          <ControlSettings />
          <div class="keys" v-for="row in guide" :key="row.id">
            <kbd>{{ row.keys }}</kbd>{{ row.name }}
          </div>
          <p v-for="(goal, i) in goals" :key="i">
            <strong>{{ modes[i] }}</strong> · {{ goal }}
          </p>
        </template>
        <template v-if="overlay === 'Settings'">
          <label
            >Player name<input v-model="config.name" :maxlength="nameLimit" @keydown.enter="close"
          /></label>
          <div class="voice-controls">
            <button class="join" @click="openCampaign('')"><Flag />Missions</button>
            <button class="join" @click="openCampaign('lab')"><FlaskConical />Alien Lab</button>
          </div>
          <ControlSettings />
          <GraphicsSettings />
          <button class="join" @click="sound">
            <VolumeX v-if="muted" /><Volume2 v-else />Sound {{ muted ? 'off' : 'on' }}
          </button>
          <button class="join" :aria-pressed="music" @click="toggleMusic">
            Lobby music {{ music ? 'on' : 'off' }}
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
            >Player name<input v-model="config.name" :maxlength="nameLimit" autocomplete="nickname"
          /></label>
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
        <template v-if="overlay === 'Choose map'">
          <div class="arena-grid">
            <button
              v-for="(arena, i) in arenas"
              :key="arena.id"
              class="map choice"
              :aria-label="arena.name"
              :aria-pressed="config.map === i"
              :style="{
                backgroundImage:
                  'linear-gradient(0deg,#02122cef,transparent 70%),url(' +
                  artRoot +
                  arena.preview +
                  ')',
              }"
              @click="selectMap(i)"
            >
              <Check v-if="config.map === i" />
              <span v-if="arena.theme === 'bloomworks'">Escort</span>
              <span
                v-else-if="
                  arena.theme === 'heaven' ||
                  arena.theme === 'frostline' ||
                  arena.theme === 'stormhold' ||
                  arena.theme === 'canopy' ||
                  arena.theme === 'overdrive'
                "
                >New</span
              >
              {{ arena.name }}
            </button>
          </div>
          <button class="join" @click="openWorkshop"><MapIcon />Map workshop</button>
        </template>
      </section>
    </div>
  </main>
</template>
