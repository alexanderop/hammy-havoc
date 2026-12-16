<script setup lang="ts">
import { computed } from 'vue'
import { Shield, Zap, Orbit, Pause, Flag, Crosshair, Timer } from '@lucide/vue'
import { length, pose } from './course'
import { clock, lap, laps, specs, standings, tier, type Race } from './simulation'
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
const gauge = Array.from({ length: 24 }, (_, i) => i)
</script>
<template>
  <div class="race-hud">
    <div class="race-lap">
      <div>
        <Flag /> LAP <strong>{{ lap(p) }}</strong> / {{ laps }}
      </div>
      <span><Timer />{{ clock(live) }}</span>
    </div>
    <div class="race-shield" :class="{ danger: p.shield < 35 }">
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
        aria-valuemax="267"
        :aria-valuenow="Math.round(p.speed * 3.6)"
      >
        <strong>{{ Math.round(p.speed * 3.6) }}</strong> <b>KM/H</b>
      </div>
      <div class="speed-bar">
        <i v-for="i in gauge" :key="i" :class="{ on: p.speed > i * 3, turbo: !!p.boost }"></i>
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
      <div class="core-slot" :class="{ loaded: p.power }">
        <Shield v-if="p.power === 'Aegis'" /><Orbit v-else-if="p.power === 'Nova'" /><Zap v-else />
        <span>{{ p.power || 'Empty' }}</span> <kbd v-if="p.power">E</kbd>
      </div>
    </div>
  </div>
</template>
