<script setup lang="ts">
import { computed } from 'vue'
import { Box, Coins, Rocket, Crown, Star, Shield, Pause, Flag, Crosshair, Timer } from '@lucide/vue'
import { icons } from './powerIcons'
import { cards, powers, type Power } from './powerDeck'
import { incomingCrown, cometTime } from './racePowers'
import { roulette } from './feedback'
import { length, pose } from './course'
import {
  clock,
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

const props = defineProps<{ state: Race; id: number; markers: Marker[] }>()
defineEmits<{ pause: [] }>()
const p = computed(() => ({ ...props.state.drivers[props.id] }))
const rank = computed(() => standings(props.state).findIndex((q) => q.id === props.id) + 1)
const path = Array.from({ length: 200 }, (_, i) => {
  const a = pose((length * i) / 200).position
  return a.x + ',' + a.z
}).join(' ')
const dots = computed(() => props.state.drivers.map((q) => pose(q.d).position))
const live = computed(() => props.state.time)
const charge = computed(() => tier(p.value))
function badge(name: Power) {
  return { icon: icons[name], color: cards[name][1] }
}
function rolling(roll: number, offset: number) {
  return badge(powers[(roulette(roll) * 5 + offset + props.id) % powers.length])
}
const warning = computed(() => incomingCrown(props.state, p.value))
const item = computed(() => {
  const { power, roll } = p.value
  return power ? badge(power) : roll ? rolling(roll, 0) : undefined
})
const rollingReserve = computed(() => p.value.roll && (p.value.power || p.value.doubleRoll))
const reserve = computed(() => {
  const { reserve, roll } = p.value
  return reserve ? badge(reserve) : rollingReserve.value ? rolling(roll, 2) : undefined
})
const gauge = Array.from({ length: 24 }, (_, i) => i)
</script>
<template>
  <div class="race-hud">
    <div class="race-lap">
      <div>
        <Flag /> LAP <strong>{{ lap(p) }}</strong> / {{ laps }}
      </div>
      <span><Timer />{{ clock(live) }}</span>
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
    <div
      v-if="p.ink"
      class="ink-splash"
      aria-hidden="true"
      :style="{ opacity: Math.min(1, p.ink * 1.6) }"
    ></div>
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
    <button class="race-pause" aria-label="Race menu" @click="$emit('pause')"><Pause /></button>
    <svg viewBox="-390 -215 760 670" class="track-map" aria-label="Circuit map">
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
      <path d="M -35 112 H 35" stroke="#ff5c81" stroke-width="19" />
      <circle
        v-for="(q, i) in dots"
        :key="i"
        :cx="q.x"
        :cy="q.z"
        r="20"
        fill="#42ebff"
        stroke-width="9"
        stroke="#131238"
      />
      <circle
        :cx="dots[id].x"
        :cy="dots[id].z"
        r="31"
        stroke="#26203b"
        stroke-width="12"
        fill="#ffe431"
      />
    </svg>
    <div
      v-for="m in markers"
      :key="m.id"
      :style="{ left: m.x + '%', top: m.y + '%' }"
      class="rival"
      :class="{ locked: m.lock }"
    >
      <Crosshair v-if="m.lock" />{{ state.drivers[m.id].name }}
      <i
        :style="{
          width: (state.drivers[m.id].shield / specs[state.drivers[m.id].car].armor) * 100 + '%',
        }"
      ></i>
    </div>
    <div v-if="live < 0.72" class="race-count" :key="Math.ceil(-live)">
      {{ live >= 0 ? 'GO!' : Math.min(3, Math.ceil(-live)) }}
    </div>
    <div v-if="live < 0" class="launch-tip">Accelerate on 1 for a launch boost</div>
    <div v-else-if="warning" class="launch-tip incoming" role="alert">
      <Crown /> Crown incoming!
    </div>
    <div v-else-if="p.comet" class="notice">
      {{ p.comet < 0.75 ? 'Get ready to steer' : 'Comet rush' }}
    </div>
    <div v-else-if="p.air && p.vy > 5 && !p.trick" class="launch-tip">Tap Shift · Barrel roll</div>
    <div v-else-if="p.show > 0" class="notice" :key="p.notice">{{ p.notice }}</div>
    <div class="rank">
      <strong
        >{{ rank }}<sup>{{ ['', 'st', 'nd', 'rd'][rank] || 'th' }}</sup></strong
      >
      <b>/ 8</b>
    </div>
    <div class="speedometer">
      <div
        class="velocity"
        role="meter"
        aria-label="Speed in km/h"
        aria-valuemin="0"
        aria-valuemax="353"
        :aria-valuenow="Math.round(p.speed * 3.6)"
      >
        <strong>{{ Math.round(p.speed * 3.6) }}</strong> <b>KM/H</b>
      </div>
      <div class="speed-bar">
        <i
          v-for="i in gauge"
          :key="i"
          :class="{ on: p.speed > i * 3.4, turbo: !!p.boost || !!p.comet }"
        ></i>
      </div>
      <small v-if="p.drift" :class="{ charged: charge }">{{
        ['Charging drift', 'Release · boost', 'Release · hyper'][charge]
      }}</small>
      <small v-else-if="p.draft > 0.15">Drafting</small>
    </div>
    <div class="equipment">
      <div class="pulse-slot">
        <Crosshair />
        <div>
          {{ p.vent ? 'Venting' : 'Pulse' }}
          <div class="heat"><i :style="{ width: p.heat * 100 + '%' }"></i></div>
        </div>
      </div>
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
          >{{ p.power }}<small>{{ cards[p.power][0] }}</small></span
        >
        <span v-else>Empty<small>Find a ? box</small></span>
        <kbd v-if="p.power">E</kbd>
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
