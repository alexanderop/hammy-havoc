<script setup lang="ts">
import { handCell, type Pilot, type State } from './arena'
import type { DamageView } from './damageView'
import { bloom, gear, heatsUp } from './equipment'

defineProps<{
  me: Pilot
  active: Pilot['slots'][number]
  ride: State['vehicles'][number] | undefined
  yaw: number
  incoming: DamageView['incoming']
  onTarget: boolean
  hooked: boolean
  kick: number
  leftKick: number
  zoomAmount: number
  crystalCount: number
  /** Counts hits, so every one restarts the marker. Empty between them. */
  hit: number | undefined
  finish: boolean
}>()
function handLevel(p: Pilot, left: boolean) {
  const { kind, ammo } = p.slots[left ? 1 - p.slot : p.slot]
  const remaining = left ? p.offhand.reload : p.reload
  if (remaining) return 1 - remaining / gear[kind].reload
  if (kind === 'flux' || heatsUp(kind)) {
    const cell = handCell(p, kind, left)
    return kind === 'flux' && cell.charge ? cell.charge : 1 - cell.heat
  }
  return ammo / gear[kind].size
}
</script>
<template>
  <div
    class="reticle"
    :class="[me.dual ? 'paired' : ride ? 'pulse' : active.kind, { zoomed: me.zoom, onTarget }]"
  >
    <svg
      v-for="[attacker, arc] in incoming"
      :key="attacker"
      class="incoming"
      viewBox="0 0 100 100"
      :style="{
        transform: 'rotate(' + (arc.bearing - yaw) + 'rad)',
        opacity: Math.min(1, arc.remaining * 3),
      }"
      aria-hidden="true"
    >
      <path d="M29 12 Q50 -1 71 12 L50 7 Z" fill="currentColor" />
      <path d="M42 13 50 9 58 13" fill="none" stroke="currentColor" />
    </svg>
    <span v-if="hooked" class="hook-lock" aria-label="Grapple in range"></span>
    <svg class="sight" viewBox="0 0 80 80" aria-hidden="true">
      <g v-if="me.dual">
        <g
          v-for="left in [true, false]"
          :key="String(left)"
          :transform="left ? 'translate(80 0) scale(-1 1)' : undefined"
        >
          <g
            class="brackets"
            :style="{ transform: 'scale(' + (1 + (left ? leftKick : kick) * 0.28) + ')' }"
          >
            <path d="M47 24 Q61 40 47 56 M54 40 H60" />
            <path
              d="M55 20 Q73 40 55 60"
              stroke-width="3.5"
              :stroke="gear[me.slots[left ? 1 - me.slot : me.slot].kind].color"
              pathLength="1"
              :stroke-dasharray="handLevel(me, left) + ' 1'"
            />
          </g>
        </g>
      </g>
      <g
        v-else-if="!ride?.mech"
        :opacity="
          active.kind === 'bloom' || active.kind === 'flux' || heatsUp(active.kind)
            ? 1
            : 1 - zoomAmount
        "
        :style="{
          transform:
            'scale(' + (1 + kick * 0.27 + (active.kind === 'pistol' ? me.spread : 0)) + ')',
        }"
        class="brackets"
      >
        <g v-if="!ride && active.kind === 'flux'">
          <g v-for="i in 3" :key="i" :transform="'rotate(' + i * 120 + ' 40 40)'">
            <path d="M28 26 Q40 17 52 26 M40 17 V22" />
          </g>
        </g>
        <g v-else-if="!ride && (active.kind === 'striker' || active.kind === 'arc')">
          <path d="M32 22H26L20 30V46L26 52 M48 22H54L60 30V46L54 52 M16 40H27 M53 40H64" />
          <path
            v-for="i in 3"
            :key="i"
            :d="'M' + (26 + i * 7) + ' 56h4'"
            :opacity="active.ammo >= i ? 1 : 0.22"
            stroke-width="3"
          />
        </g>
        <g v-else-if="!ride && active.kind === 'aurora'">
          <path
            v-for="i in 4"
            :key="i"
            :transform="
              'rotate(' +
              i * 90 +
              ' 40 40) translate(' +
              me.aurora.charge * 3 +
              ' ' +
              me.aurora.charge * 3 +
              ')'
            "
            d="M23 27 L24 24 27 23 M25 25 L32 32"
          />
        </g>
        <g v-else-if="!ride && active.kind === 'meteor'">
          <path d="M26 20 Q9 40 26 60 M54 20 Q71 40 54 60 M30 40 H34 M46 40 H50" />
          <path d="M35 48 H45 M32 55 H48 M29 63 H51" />
        </g>
        <g v-else-if="!ride && active.kind === 'dragon'">
          <path
            v-for="i in 3"
            :key="i"
            :transform="'rotate(' + i * 120 + ' 40 40)'"
            d="M22 24 Q40 9 58 24 M33 20 L40 27 47 20"
          />
        </g>
        <g v-else-if="!ride && active.kind === 'bloom'">
          <path
            v-for="i in bloom.threshold"
            :key="i"
            :transform="'rotate(' + ((i - 1) * 360) / bloom.threshold + ' 40 40)'"
            :d="onTarget ? 'M34 19L40 25 46 19' : 'M34 18L40 15 46 18'"
          />
        </g>
        <g v-for="i in 4" v-else :key="i" :transform="'rotate(' + i * 90 + ' 40 40)'">
          <path
            v-if="!ride && active.kind === 'sword'"
            :d="onTarget ? 'M31 21L40 30L49 21 M40 13V20' : 'M29 22L40 15L51 22'"
          />
          <template v-else>
            <path d="M31 19 A23 23 0 0 1 49 19" />
            <path d="M40 11 V17" />
          </template>
        </g>
      </g>
      <g v-if="!me.dual && !ride && heatsUp(active.kind) && me[active.kind].heat">
        <path d="M16 16 A34 34 0 1 0 64 16" stroke="#14283b" stroke-width="3.5" opacity=".58" />
        <path
          d="M16 16 A34 34 0 1 0 64 16"
          pathLength="1"
          :stroke-dasharray="me[active.kind].heat + ' 1'"
          :stroke="me[active.kind].vent || me[active.kind].heat >= 0.8 ? '#ff633d' : '#ffc76f'"
          stroke-width="3.2"
          stroke-linecap="round"
        />
      </g>
      <g
        v-if="
          !ride && (active.kind === 'bloom' || (me.dual && me.slots[1 - me.slot].kind === 'bloom'))
        "
        fill="#ff66cc"
        stroke="#fff1fd"
        stroke-width="1"
      >
        <path
          v-for="i in crystalCount"
          :key="i"
          :transform="'rotate(' + ((i - 1) * 360) / bloom.threshold + ' 40 40)'"
          d="M40 5L44 11 40 16 36 11Z"
        />
      </g>
      <g v-if="!me.dual && !ride && active.kind === 'flux'" transform="rotate(-90 40 40)">
        <circle
          v-if="me.flux.heat && !me.flux.vent"
          cx="40"
          cy="40"
          r="34"
          pathLength="1"
          :stroke-dasharray="me.flux.heat + ' 1'"
          stroke="#ffb45c"
          style="fill: none"
          stroke-width="2.5"
        />
        <circle
          v-if="me.flux.charge || me.flux.vent"
          cx="40"
          cy="40"
          r="28"
          pathLength="1"
          :stroke-dasharray="(me.flux.charge || me.flux.heat) + ' 1'"
          :stroke="me.flux.vent ? '#ff8b47' : gear.flux.color"
          style="fill: none"
          stroke-width="4"
        />
      </g>
      <circle :opacity="1 - zoomAmount" cx="40" cy="40" r="1.9" fill="white" stroke="none" />
      <path
        v-if="hit !== undefined"
        :key="hit"
        class="hit-mark"
        :class="{ finish }"
        d="M32 32 25 25M48 32 55 25M32 48 25 55M48 48 55 55"
      />
    </svg>
  </div>
</template>
