<script setup lang="ts">
import { computed } from 'vue'
import { goldenPaw } from './grandPrix'
import { Trophy, Box, Coins, Rocket, Star, Shield, Pause, Flag, Timer } from '@lucide/vue'
import { icons } from './powerIcons'
import { cards, powers, type Power } from './powerDeck'
import { springTime } from './lines'
import { routeTip, sector, pursuer } from './callouts'
import { charges, guarded, incomingPower, cometTime } from './racePowers'
import { roulette } from './feedback'
import { course } from './tracks/registry'
import {
  canTrick,
  clock,
  draftTime,
  driftStages,
  coinLimit,
  lap,
  laps,
  specs,
  starTime,
  standings,
  tier,
  type Race,
} from './simulation'
import type { Marker } from './view'

const props = defineProps<{
  state: Race
  id: number
  markers: Marker[]
  gamepad: boolean
  reverse: boolean
}>()
defineEmits<{ pause: [] }>()
const p = computed(() => ({ ...props.state.drivers[props.id] }))
const rank = computed(() => standings(props.state).findIndex((q) => q.id === props.id) + 1)
const track = course(props.state.track)
const { gap, inFlux, length, pose, ramps } = track
const start = pose(0).position
const path = Array.from({ length: 200 }, (_, i) => {
  const a = pose((length * i) / 200).position
  return a.x + ',' + a.z
}).join(' ')
const fork = track.split
const routes = fork
  ? [-1, 1].map((side) =>
      Array.from({ length: 32 }, (_, i) => {
        const d = fork[0] + ((fork[1] - fork[0]) * i) / 31
        const a = pose(d, side * track.dividerAt(d) * 3).position
        return a.x + ',' + a.z
      }).join(' '),
    )
  : []
const finale = track.kickers.filter((k) => k.final).map((k) => pose(k.d, k.x).position)
const dots = computed(() =>
  props.state.drivers.map((q) => pose(q.d, Math.sign(q.x) * track.dividerAt(q.d) * 3).position),
)
const live = computed(() => props.state.time)
const charge = computed(() => tier(p.value))
const stageName = computed(
  () => ['Charging drift', 'Release · boost', 'Release · hyper', 'Release · Aurora'][charge.value],
)
const speed = computed(() => Math.round(p.value.speed * 3.6))
function stageFill(index: number) {
  const start = driftStages[index - 1] ?? 0
  return Math.min(1, Math.max(0, (p.value.charge - start) / (driftStages[index] - start)))
}
function badge(name: Power) {
  return { icon: icons[name], color: cards[name][1] }
}
function rolling(roll: number, offset: number) {
  return badge(powers[(roulette(roll) * 5 + offset + props.id) % powers.length])
}
const cue = computed(() => routeTip(p.value, track, live.value))
const timing = computed(() => sector(p.value, track, live.value))
const chasing = computed(() => pursuer(p.value, props.state))
const warning = computed(() => incomingPower(props.state, p.value))
const item = computed(() => {
  const { power, roll } = p.value
  return power ? badge(power) : roll ? rolling(roll, 0) : undefined
})
const rollingReserve = computed(() => p.value.roll && (p.value.power || p.value.doubleRoll))
const reserve = computed(() => {
  const { reserve, roll } = p.value
  return reserve ? badge(reserve) : rollingReserve.value ? rolling(roll, 2) : undefined
})
const timedLaunch = computed(
  () => live.value >= -1 && p.value.launch > 0 && p.value.launch <= live.value + 1.04,
)
const countdown = computed(() => Math.min(3, Math.ceil(-live.value)))
const nextJump = computed(
  () =>
    track.stripAt(p.value.d, p.value.x)?.kind !== 'shortcut' &&
    !p.value.air &&
    p.value.speed > 15 &&
    (track.kickers.some(
      (k) =>
        (!k.final || lap(p.value) === laps) &&
        Math.abs(p.value.x - k.x) < 4 &&
        gap(p.value.d, k.d) > 0 &&
        gap(p.value.d, k.d) < p.value.speed * 0.75,
    ) ||
      ramps.some((d) => {
        const ahead = gap(p.value.d, d)
        return ahead > 0 && ahead < p.value.speed * 0.89
      })),
)
const split = computed(() => p.value.lastLap && live.value - p.value.lastLap < 2.25)
const direction = computed(() => {
  const from = dots.value[props.id]
  const to = pose(
    p.value.d + 12,
    Math.sign(p.value.x) * track.dividerAt(p.value.d + 12) * 3,
  ).position
  return (Math.atan2(to.x - from.x, from.z - to.z) * 180) / Math.PI
})
const gauge = Array.from({ length: 24 }, (_, i) => i)
</script>
<template>
  <div class="race-hud" :class="{ 'on-grid': live < 0, 'last-lap': lap(p) === laps }">
    <div class="race-lap">
      <div>
        <Flag /> LAP <strong>{{ lap(p) }}</strong> / {{ laps }}
      </div>

      <span
        class="coin-count"
        :key="p.coins"
        role="meter"
        aria-label="Coins"
        aria-valuemin="0"
        :aria-valuemax="coinLimit"
        :aria-valuenow="p.coins"
        :aria-valuetext="p.coins + ' coins, +' + p.coins + '% top speed'"
        :class="{ full: p.coins === coinLimit, collected: p.coinKick }"
      >
        <Coins />{{ p.coins }}<small>/{{ coinLimit }}</small>
        <b>+{{ p.coins }}%</b>
      </span>
    </div>
    <span v-if="state.cup && live < 0" class="cup-leg"
      ><Trophy />{{ state.cup.round + 1 }} / {{ goldenPaw.tracks.length }} · {{ track.name }}</span
    >
    <span class="race-clock"><Timer />{{ clock(live) }}</span>
    <div
      v-if="p.ink"
      class="ink-splash"
      aria-hidden="true"
      :style="{ opacity: Math.min(1, p.ink * 1.6) }"
    ></div>
    <button class="race-pause" aria-label="Race menu" @click="$emit('pause')"><Pause /></button>
    <svg :viewBox="track.bounds" class="track-map" aria-label="Circuit map">
      <polygon
        :points="path"
        stroke="#15133b"
        fill="none"
        stroke-width="42"
        stroke-linejoin="round"
      />
      <polygon
        :points="path"
        stroke="#ebeeff"
        fill="none"
        stroke-width="17"
        stroke-linejoin="round"
      />
      <polyline
        v-for="(line, i) in routes"
        :key="line"
        :points="line"
        :stroke="i ? '#ff8ffb' : '#ffc445'"
        fill="none"
        stroke-width="16"
      />
      <g v-if="lap(p) === laps">
        <path
          v-for="point in finale"
          :key="point.z"
          :transform="`translate(${point.x} ${point.z})`"
          d="M -22 11 L 0 -12 L 22 11"
          fill="none"
          stroke="#52fff5"
          stroke-width="18"
        />
      </g>
      <path :d="`M ${start.x - 35} ${start.z} h 70`" stroke="#ff5c81" stroke-width="19" />
      <circle
        v-for="(q, i) in dots"
        :key="i"
        :cx="q.x"
        :cy="q.z"
        r="20"
        :fill="
          state.drivers[i].star
            ? '#fff39a'
            : state.drivers[i].car === 'buggy'
              ? '#ff795d'
              : state.drivers[i].car === 'interceptor'
                ? '#cd89ff'
                : '#42ebff'
        "
        stroke-width="9"
        stroke="#131238"
      />
      <path
        :transform="'translate(' + dots[id].x + ' ' + dots[id].z + ') rotate(' + direction + ')'"
        d="M 0 -49 L 34 31 L 0 19 L -34 31 Z"
        stroke="#211238"
        stroke-linejoin="round"
        stroke-width="12"
        fill="#ffe431"
      />
    </svg>
    <div
      v-for="m in markers"
      :key="m.id"
      :style="{ left: m.x + '%', top: m.y + '%' }"
      class="rival"
    >
      {{ state.drivers[m.id].name }}
      <i
        :style="{
          width: (state.drivers[m.id].shield / specs[state.drivers[m.id].car].armor) * 100 + '%',
        }"
      ></i>
    </div>
    <div
      v-if="live < 0.72"
      role="timer"
      aria-label="Starting lights"
      class="race-count"
      :class="{ go: live >= 0 }"
      :key="countdown"
    >
      {{ live >= 0 ? 'GO!' : countdown }}
    </div>
    <div v-if="live < 0" class="launch-tip" :class="{ primed: timedLaunch && p.launch > 0.15 }">
      {{
        timedLaunch
          ? 'Hold gas!'
          : p.launch > 0 && live < -0.22
            ? live < -1
              ? 'Release gas · try again on 1'
              : 'Release and accelerate!'
            : 'Accelerate on 1 for a launch boost'
      }}
    </div>
    <div v-else-if="warning" :key="warning" class="launch-tip incoming" role="alert">
      <component :is="icons[warning]" /> {{ warning }} incoming!
      <template v-if="warning === 'Tracker' && guarded(p)"> · Guard ready</template>
    </div>
    <div v-else-if="split" class="notice lap-split">
      <Flag />{{ lap(p) === laps ? 'Final lap' : 'Lap ' + lap(p) }}
      <small>{{ clock(p.lapTimes[p.lapTimes.length - 1]) }}</small>
    </div>
    <div v-else-if="p.comet" class="notice">
      {{ p.comet < 0.75 ? 'Get ready to steer' : 'Comet rush' }}
    </div>
    <div
      v-else-if="(nextJump || canTrick(p, track)) && !p.trick && !p.stun && !p.fall"
      class="launch-tip"
      :class="{ primed: canTrick(p, track) }"
    >
      <template v-if="canTrick(p, track)"
        >Tap <span class="desktop-key">{{ gamepad ? 'RB' : 'Shift' }}</span><span class="touch-key"
          >Drift</span
        >
        · Trick!</template
      >
      <template v-else>Trick on the blue arrows</template>
    </div>
    <div v-else-if="cue && !reverse" :key="cue" class="launch-tip primed">{{ cue }}</div>
    <div v-else-if="timing && !reverse" :key="timing" class="launch-tip sector">{{ timing }}</div>
    <div v-else-if="p.show > 0" class="notice" :key="p.notice">{{ p.notice }}</div>
    <div v-else-if="p.gliding" class="launch-tip primed">Gliding · Brake to dive</div>
    <div v-else-if="reverse" class="launch-tip">Rear view</div>
    <div v-else-if="inFlux(p.d)" class="launch-tip primed">Bump rivals to boost</div>
    <div v-if="chasing && !reverse && !warning" class="closing" :class="chasing.side">
      <b>{{ chasing.side === 'left' ? '◀' : '▶' }}</b><span>{{ chasing.name }}</span
      >{{ chasing.metres }} m
    </div>
    <div class="rank" :class="{ leader: rank === 1 }">
      <strong :key="rank"
        >{{ rank }}<sup>{{ ['', 'st', 'nd', 'rd'][rank] || 'th' }}</sup></strong
      >
      <b>/ 8</b>
    </div>
    <div class="speedometer">
      <div v-if="p.comet" class="race-shield auto-rush">
        <Rocket /> Auto
        <div><i :style="{ width: (p.comet / cometTime) * 100 + '%' }"></i></div>
        <b>{{ p.comet.toFixed(1) }}s</b>
      </div>
      <div v-else-if="p.star" class="race-shield invincible">
        <Star fill="currentColor" /> Star
        <div><i :style="{ width: (p.star / starTime) * 100 + '%' }"></i></div>
        <b>{{ p.star.toFixed(1) }}s</b>
      </div>
      <div v-else class="race-shield" :class="{ danger: p.shield < 35 }">
        <Shield />
        <div><i :style="{ width: (p.shield / specs[p.car].armor) * 100 + '%' }"></i></div>
        <b>{{ Math.ceil(p.shield) }}</b>
      </div>
      <div
        class="velocity"
        role="meter"
        aria-label="Speed in km/h"
        aria-valuemin="0"
        aria-valuemax="353"
        :aria-valuenow="speed"
        :aria-valuetext="speed + ' km/h' + (p.boost || p.comet ? ', boosted' : '')"
      >
        <strong>{{ speed }}</strong> <b>KM/H</b>
      </div>
      <div class="speed-bar">
        <i
          v-for="i in gauge"
          :key="i"
          :class="{ on: p.speed > i * 3.4, turbo: !!p.boost || !!p.comet }"
        ></i>
      </div>
    </div>
    <div v-if="p.drift" class="drive-cue" :class="'stage-' + charge">
      <strong :key="charge">{{ stageName }}</strong>
      <div
        class="drift-gauge"
        role="meter"
        aria-label="Drift charge"
        aria-valuemin="0"
        :aria-valuemax="driftStages.length"
        :aria-valuenow="charge"
        :aria-valuetext="stageName"
      >
        <i v-for="(end, i) in driftStages" :key="end">
          <b :style="{ transform: 'scaleX(' + stageFill(i) + ')' }"></b>
        </i>
      </div>
    </div>
    <div v-else-if="p.spring > 0.18" class="drive-cue stage-2">
      <strong>{{ p.spring >= springTime ? 'Release · Jump' : 'Charging jump' }}</strong>
      <div class="drift-gauge">
        <i><b :style="{ transform: 'scaleX(' + p.spring / springTime + ')' }"></b></i>
      </div>
    </div>
    <div v-else-if="p.draft > 0.15" class="drive-cue">
      <strong>Drafting</strong>
      <div class="drift-gauge">
        <i><b :style="{ transform: 'scaleX(' + p.draft / draftTime + ')' }"></b></i>
      </div>
    </div>
    <div
      v-else-if="p.d > 110 && p.d < 175 && p.speed > 24 && !p.driftHeld && !p.stun && !reverse"
      class="drive-cue"
    >
      <strong
        ><span class="desktop-key">{{ gamepad ? 'RB' : 'Shift' }}</span
        ><span class="touch-key">Drift</span> + →</strong
      >
      Start a slide
    </div>
    <div class="equipment">
      <div
        class="item-slot"
        role="status"
        aria-label="Race item"
        :style="{ '--item': item?.color }"
        :class="{ loaded: p.power, rolling: p.roll && !p.power }"
      >
        <div class="item-badge" aria-hidden="true">
          <component :is="item?.icon ?? Box" />
        </div>
        <span v-if="p.roll && !p.power">Rolling…</span>
        <span v-else-if="p.power"
          >{{ p.power }}{{ p.power === 'Trio' || p.power === 'Bunch' ? ' ×' + charges(p) : ''
          }}<small>{{
            guarded(p) ? 'Rear guard' : p.power === 'Trio' ? 'Tap to burst' : cards[p.power][0]
          }}</small></span
        >
        <span v-else>Empty<small>Find a ? box</small></span>
        <kbd v-if="p.power">{{ gamepad ? 'B' : 'E' }}</kbd>
      </div>
      <div
        class="item-slot reserve"
        role="status"
        aria-label="Reserve item"
        :style="{ '--item': reserve?.color }"
        :class="{ loaded: p.reserve, rolling: rollingReserve }"
      >
        <div class="item-badge" aria-hidden="true">
          <component :is="reserve?.icon ?? Box" />
        </div>
        <span><small>Next</small>{{ p.reserve || (rollingReserve ? '…' : '—') }}</span>
      </div>
    </div>
  </div>
</template>
