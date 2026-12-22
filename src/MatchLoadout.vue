<script setup lang="ts">
import type { Pilot } from './arena'
import DualHud from './DualHud.vue'
import { bombNames, gear, grenade, otherBomb } from './equipment'
import GrenadeIcon from './GrenadeIcon.vue'
import { useArenaControls } from './useArenaControls'
import { sights } from './zoom'

defineProps<{
  me: Pilot
  active: Pilot['slots'][number]
  escort: boolean
  online: boolean
  holdingBall: boolean
  pairable: boolean
  touch: boolean
}>()
const { settings, key: bind } = useArenaControls()
</script>
<template>
  <section class="kit" aria-label="Equipment" :style="{ '--accent': gear[active.kind].color }">
    <template v-if="holdingBall">
      <div class="equipped">
        <span>Oddball</span><strong>{{ me.score }}s</strong>
      </div>
      <div class="backup">
        {{ touch ? 'Melee or pass' : bind('melee') + ' · Melee   ' + bind('drop') + ' · Pass' }}
      </div>
    </template>
    <DualHud v-else-if="me.dual" :pilot="me" :touch="touch" />
    <template v-else>
      <div class="equipped" :class="{ low: active.ammo <= gear[active.kind].size * 0.24 }">
        <svg class="silhouette" viewBox="0 0 96 32" aria-hidden="true" fill="currentColor">
          <path
            v-if="active.kind === 'striker' || active.kind === 'arc'"
            fill-rule="evenodd"
            d="M1 12H20L26 7H49V2H68L71 7H82L95 11V23H79L72 18H64L62 30H52L51 19H42L36 27H30L33 18H20L17 16H1ZM27 10V14H31V10ZM34 10V14H38V10ZM41 10V14H45V10ZM53 4V7H65V4Z"
          />
          <path
            v-else-if="active.kind === 'pulse'"
            fill-rule="evenodd"
            d="M2 12h11l6-6h24l4-4h14l4 4h11l6 3h12v17H77l-10-6H53l-5 10H37l3-11H20l-5-3H2zM24 10v2h11v-2zM49 10v2h23v-2z"
          />
          <path
            v-else-if="active.kind === 'aurora'"
            fill-rule="evenodd"
            d="M5 8Q28 -2 57 4L73 11Q82 16 70 21L59 22 63 31H49L42 22Q20 24 6 18L34 16 36 11Z M44 9L46 14H49L47 9Z M51 9L53 14H56L54 9Z"
          />
          <path
            v-else-if="active.kind === 'meteor'"
            fill-rule="evenodd"
            d="M4 6H14L21 2H49L57 6H78L91 12V23H75L68 19H60L63 30H49L44 20H19L14 24H4Z M22 11A6 6 0 1 0 34 11A6 6 0 1 0 22 11 M38 8V14H52V8Z"
          />
          <path
            v-else-if="active.kind === 'dragon'"
            fill-rule="evenodd"
            d="M1 7L17 10H34L42 6H58L60 2H80L87 9V23L80 28H60L53 19H46L48 30H37L34 19H17L1 21Z M62 6V23H66V6Z M76 6V23H80V6Z M7 12V16H12V12Z"
          />
          <path
            v-else-if="active.kind === 'flux'"
            d="M15 10Q38 -5 60 6L74 17 64 21 68 31H52L46 20 24 19 18 15 43 14 38 10Z"
          />
          <path
            v-else-if="active.kind === 'pistol' || active.kind === 'thorn'"
            d="M22 4h49l3 9-9 3 6 14H55l-5-14H27z"
          />
          <path
            v-else-if="active.kind === 'sniper'"
            d="M0 13h39l5-4h8V6h-6V2h25v4h-8v3h15l4 4h14v11H81l-8-5h-9l-5 9H49l4-10H39l-2-2H0z"
          />
          <path
            v-else-if="active.kind === 'shotgun'"
            d="M3 9h52l4-4h11l5 4h17l3 15H81l-11-6H54l-3 10H41l2-10H17v-5H3z"
          />
          <path
            v-else-if="active.kind === 'bloom'"
            d="M7 16 24 11 19 3 33 10 34 1 43 10 51 1 54 11 70 4 64 13 83 12 70 22 59 23 62 30 49 30 43 23 24 21Z"
          />
          <path
            v-else-if="active.kind === 'rocket'"
            fill-rule="evenodd"
            d="M1 7h8v1h23V5h13l4-5h22l4 5h7v3h9v14h-5v4H75v-3H62l2 8H53l-2-8H32v-3H9v1H1v-6h27v-2H1ZM51 5h17l-2-2H53Z"
          />
          <path v-else d="M0 15 26 7l45 4 6-9v11h18v6H77v11l-6-9-45 3z" />
        </svg>
        <span>{{ gear[active.kind].name }}</span>
        <strong
          >{{ me.kit?.role === 'Tank' && active.kind === 'sword' ? '∞' : active.ammo
          }}<small v-if="active.kind !== 'sword'"> / {{ active.reserve }}</small></strong
        >
      </div>
      <div class="charge" :style="{ '--cells': gear[active.kind].size }">
        <i
          :style="{
            width:
              (me.reload
                ? 1 - me.reload / gear[active.kind].reload
                : active.ammo / gear[active.kind].size) *
                100 +
              '%',
          }"
        ></i>
      </div>
      <div v-if="me.vacant < 0" class="backup">
        <span v-if="pairable && !touch" class="pair-hint">{{ bind('pair') }} · Dual wield</span>
        <span
          v-else-if="
            active.kind === 'sniper' && !touch && settings.bindings['toggleZoom'].some(Boolean)
          "
          class="pair-hint"
        >
          {{ bind('toggleZoom') }} · {{ gear.sniper.zoom }}× / {{ sights.sniper.high }}×
        </span>
        {{ touch ? 'Swap' : bind(escort ? 'escortSwap' : 'swap') }} ·
        {{ gear[me.slots[1 - me.slot].kind].name }}
      </div>
    </template>
    <div v-if="!escort && !holdingBall" class="bomb">
      <GrenadeIcon :kind="me.bomb" />
      <span>
        {{ touch ? '' : bind('grenade') + ' · ' }}{{ bombNames[me.bomb] }}
        {{ online ? '∞' : '× ' + me.bombs[me.bomb] }}
      </span>
      <small v-if="!touch" :class="{ 'next-bomb': online }">
        {{ bind('changeBomb') }} ·
        {{ online ? bombNames[otherBomb(me.bomb)] : 'Switch' }}
      </small>
      <progress
        v-if="me.throwTime"
        aria-label="Grenade cooldown"
        :value="grenade.duration - me.throwTime"
        :max="grenade.duration"
      />
    </div>
  </section>
</template>
