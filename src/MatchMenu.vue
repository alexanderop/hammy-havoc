<script setup lang="ts">
import { computed } from 'vue'
import { Copy, Trophy } from '@lucide/vue'
import type { Pilot, Point, State } from './arena'
import { maps, modes, type Options } from './catalog'
import ControlSettings from './ControlSettings.vue'
import { goal } from './customRules'
import { winningMargin } from './escort'
import { teamColors, teams, won } from './flags'
import { standings } from './game'
import type { Profile } from './graphics'
import GraphicsSettings from './GraphicsSettings.vue'
import type { ArenaDefinition } from './maps/definition'
import PartyReturn from './PartyReturn.vue'
import PlayerName from './PlayerName.vue'
import Podium from './Podium.vue'
import RangerBadge from './RangerBadge.vue'
import RoundReport from './RoundReport.vue'
import { useArenaControls } from './useArenaControls'
import { useInvite } from './useInvite'
import { outfit, styles } from './wardrobe'

/** Pause menu, standings and results. The match behind it keeps its own state. */
const props = defineProps<{
  state: State
  me: Pilot
  options: Options
  draft?: ArenaDefinition | undefined
  paused: boolean
  winners: Pilot[]
  unlocked: string[]
  stops: readonly { name: string; p: Point }[]
  inParty: boolean
  offline: boolean
  touch: boolean
}>()
const emit = defineEmits<{
  rename: [name: string]
  graphics: [profile: Profile, replay: boolean]
  resume: []
  rematch: []
  exit: []
}>()
const destination = defineModel<string>('destination', { required: true })
const { key: bind, guide } = useArenaControls()
const room = computed(() => props.options.room)
const { copied, inviteCopied, copyCode, copyInvite } = useInvite(room)
const done = computed(() => props.state.winner !== -1)
const ranks = computed(() => standings(props.state))
const scores = computed(() => props.state.teamScores ?? props.state.ctf?.scores)
</script>
<template>
  <div class="veil">
    <section
      class="panel extra modal"
      :class="{ results: done, operation: state.escort, 'pause-menu': paused && !done }"
    >
      <h2>
        {{
          done
            ? state.winner === -2
              ? 'Draw'
              : won(state, me.id)
                ? 'Victory!'
                : 'Match over'
            : paused
              ? room
                ? 'Match menu'
                : 'Paused'
              : 'Standings'
        }}
      </h2>
      <p v-if="done && !state.escort">
        {{ modes[options.mode] }} · {{ draft?.name ?? maps[options.map] }} ·
        {{ state.players.length }} players
      </p>
      <template v-else-if="!state.escort">
        <p>{{ modes[options.mode] }} · {{ goal(options.mode, options.rules?.target) }}</p>
        <p>
          {{ draft?.name ?? maps[options.map] }} · {{ state.players.length }} players ·
          {{ state.radius * 2 }} × {{ state.depth * 2 }}
        </p>
      </template>
      <div v-if="state.escort" class="team-result runs">
        <strong v-if="state.winner >= 0"
          ><Trophy /> {{ teams[state.winner] }} wins by {{ winningMargin(state.escort) }}</strong
        >
        <strong v-else
          >Bloomworks ·
          {{ done ? 'Equal distance' : 'Round ' + (state.escort.attack + 1) + ' of 2' }}</strong
        >
        <div class="splits">
          <div v-for="(team, i) in teams" :key="team" :style="{ '--side': teamColors[i] }">
            <b>{{ team }}</b>
            <template v-if="i <= state.escort.attack">
              <span
                >{{
                  (i === state.escort.attack ? state.escort.best : state.escort.first).toFixed(2)
                }}
                m</span
              >
              <small
                >{{
                  (i === state.escort.attack
                    ? state.escort.elapsed
                    : state.escort.firstTime
                  ).toFixed(2)
                }}s</small
              >
            </template>
            <span v-else>Defending</span>
          </div>
        </div>
      </div>
      <p v-if="scores" class="team-result">
        Red {{ scores[0] }} &nbsp; / &nbsp; {{ scores[1] }} Blue
      </p>
      <Podium v-if="done && winners.length" :winners="winners" />
      <RoundReport
        v-if="done"
        :players="ranks"
        :id="me.id"
        :unlocked="unlocked"
        :objective="
          state.ctf
            ? 'Flags'
            : state.escort
              ? 'Cart (s)'
              : state.ball || options.mode === 1
                ? 'Sec'
                : state.valley?.wave.length
                  ? 'UFOs'
                  : 'Medals'
        "
      />
      <div v-else class="rankings">
        <div class="rank">
          <strong>Player</strong><span>KOs</span
          ><span>{{ state.escort ? 'On cart (s)' : state.ctf ? 'Flags' : 'Score' }}</span>
        </div>
        <div
          class="rank"
          v-for="(player, i) in ranks"
          :key="player.id"
          :class="{ mine: player.id === me.id }"
        >
          <b v-if="scores || state.escort" :style="{ color: teamColors[player.team] }"
            >{{ player.kit?.role ?? teams[player.team] }}&nbsp;</b
          >
          <Trophy v-else-if="i === 0" />
          <RangerBadge :skin="player.skin" labeled /><strong
            >{{ player.name }} {{ player.id === me.id ? '(You)' : player.bot ? '· Bot' : ''
            }}<small v-if="outfit(player.skin).title" class="player-title">{{
              styles.title[outfit(player.skin).title]
            }}</small></strong
          ><PlayerName
            v-if="paused && player.id === me.id"
            :name="player.name"
            compact
            :online="!!room"
            :disabled="offline"
            @rename="emit('rename', $event)"
          /><span>{{ player.kos }}</span
          ><span>{{ Math.floor(player.score) }}</span>
        </div>
      </div>
      <template v-if="paused">
        <ControlSettings />
        <GraphicsSettings @change="(...change) => emit('graphics', ...change)" />
        <label v-if="state.valley" class="waypoint-picker"
          >Waypoint
          <select v-model="destination">
            <option value="">Off</option>
            <option v-for="stop in stops" :key="stop.name">{{ stop.name }}</option>
          </select>
        </label>
        <p v-if="room">Online play continues while this menu is open.</p>
        <button v-if="room" class="join" @click="copyCode">
          {{ copied ? 'Copied!' : 'Room ' + room }}<Copy />
        </button>
        <button v-if="room" class="join" @click="copyInvite">
          {{ inviteCopied ? 'Link copied' : 'Copy invite link' }}<Copy />
        </button>
        <p v-if="state.escort">
          {{
            me.team === state.escort.attack
              ? 'Stay in the ring to move the cart.'
              : 'Enter the ring to stop the cart.'
          }}
          {{
            touch
              ? 'Tap your ultimate at 100%.'
              : `${bind('dash')} for skill · ${bind('ultimate')} for ultimate · ${bind('escortSwap')} to swap · ${bind('tank')} / ${bind('damage')} / ${bind('support')} on respawn.`
          }}
        </p>
        <p v-else-if="!touch">
          {{
            guide
              .slice(0, 17)
              .map((row) => row.keys + ' ' + row.name)
              .join(' • ')
          }}
        </p>
      </template>
      <footer v-if="done" class="report-actions">
        <PartyReturn v-if="inParty" @back="emit('rematch')" />
        <button v-else-if="!room" class="cta" @click="emit('exit')">
          {{ draft ? 'Back to workshop' : 'Back to lobby' }}
        </button>
      </footer>
      <footer v-else-if="paused" class="report-actions">
        <button class="cta" @click="emit('resume')">Resume</button>
        <button class="join" @click="emit('exit')">
          {{ draft ? 'Back to workshop' : 'Leave match' }}
        </button>
      </footer>
    </section>
  </div>
</template>
<style scoped>
.operation {
  text-shadow: none;
  background: linear-gradient(128deg, #143457, #071b32 56%);
  width: min(94vw, 560px);
  padding: clamp(12px, 2.1dvh, 22px);
  font-size: clamp(13px, 1.52vw, 16px);
}
.operation h2 {
  font-size: clamp(26px, 4.2vw, 48px);
  margin: 0;
}
.rankings {
  display: contents;
}
.operation .rankings {
  display: block;
  min-height: 0;
  overflow: auto;
  touch-action: pan-y;
  scrollbar-width: thin;
}
.operation .rank:first-child {
  position: sticky;
  top: 0;
  background: #102945;
  z-index: 1;
}
.operation .rank {
  padding: 0.25em 0;
  gap: 0.45em;
}
.operation .rank b {
  width: 4.65em;
  flex: none;
}
.operation .rank span {
  width: 5.8em;
  text-align: center;
  white-space: nowrap;
}
.operation .rank span:first-of-type {
  width: 3em;
}
.operation:not(.results) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: auto auto minmax(0, 1fr);
  column-gap: 0.7em;
  align-content: start;
}
.operation:not(.results) > :not(button) {
  grid-column: 1 / -1;
}
.operation:not(.results) > button {
  height: clamp(38px, 6dvh, 58px);
  margin: 0.35em 0;
  font-size: 1.15em;
}
.operation:not(.results) > .cta {
  font-size: 1.55em;
}
.operation p {
  font-size: 0.9em;
  margin: 0.6em 0;
}
@media (max-width: 500px) {
  .operation .rank {
    font-size: 12px;
    gap: 0.22em;
  }
  .operation .rank .ranger-badge {
    display: none;
  }
}

.runs {
  margin: 0 0 0.28em;
}
.runs strong {
  display: flex;
  align-items: center;
  gap: 0.35em;
  color: #ffdf62;
  text-transform: uppercase;
  font-size: clamp(13px, 2vw, 22px);
  letter-spacing: 0.04em;
}
.splits {
  display: flex;
  gap: 0.7em;
  margin-top: 0.58em;
}
.splits div {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  padding: 0.45em 0.7em;
  background: linear-gradient(105deg, color-mix(in srgb, var(--side) 20%, #07192e), #041628);
  border-left: 4px solid var(--side);
  font-size: clamp(14px, 1.9vw, 22px);
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}
.splits b {
  text-transform: uppercase;
  color: var(--side);
}
.splits small {
  color: #b4d2ec;
}
@media (min-width: 650px) {
  .operation:not(.results) {
    grid-template-rows: auto minmax(0, 1fr);
  }
  .operation:not(.results) h2,
  .operation:not(.results) .runs {
    grid-row: 1;
    grid-column: 1/-1;
  }

  .runs strong {
    justify-content: flex-end;
    height: clamp(26px, 4.2vw, 48px);
  }
  .operation h2 {
    z-index: 1;
    pointer-events: none;
  }
  .operation.results h2 {
    position: absolute;
  }
}
@media (max-height: 500px) {
  .operation.results .podium {
    display: none;
  }
}
</style>
