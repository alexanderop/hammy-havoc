<script setup lang="ts">
import {
  ArrowDown,
  ArrowUp,
  ChevronsRight,
  Crosshair,
  Flashlight,
  Music2,
  RefreshCw,
  Repeat2,
  Rocket,
  ScanEye,
  Sun,
  Swords,
  ZoomIn,
} from '@lucide/vue'
import type { TrainingControl } from './academy'
import type { Pilot, State } from './arena'
import { bombNames, gear, otherBomb } from './equipment'
import { specials } from './escort'
import { clamp } from './game'
import GrenadeIcon from './GrenadeIcon.vue'
import { extended } from './sim/grapple'
import { canShoot, seatNames, type Seat } from './vehicles'
import { sights } from './zoom'

const props = defineProps<{
  me: Pilot
  active: Pilot['slots'][number]
  ride: State['vehicles'][number] | undefined
  escort: boolean
  online: boolean
  holdingBall: boolean
  training: boolean
  /** The control a lesson is teaching right now. */
  cue: TrainingControl | undefined
  hookReady: boolean
  zoomLevel: number
  nextSeat: Seat | undefined
  rollLabel: string
  /** The helmet lamp. Missing on maps without dark rooms. */
  torch: boolean | undefined
}>()
/** A tap happens once. A press lasts until the finger lifts. */
const emit = defineEmits<{ tap: [code: string]; press: [code: string]; lift: [code: string] }>()
const stick = defineModel<{ x: number; y: number }>('stick', { required: true })
const guided = (control: TrainingControl) => props.cue === control
function moveStick(e: PointerEvent) {
  const target = e.currentTarget
  if (!(target instanceof HTMLElement)) return
  if (e.type === 'pointerdown') target.setPointerCapture(e.pointerId)
  if (!target.hasPointerCapture(e.pointerId)) return
  const b = target.getBoundingClientRect()
  stick.value = {
    x: clamp(((e.clientX - b.left - b.width / 2) * 2) / b.width, -1, 1),
    y: clamp(((e.clientY - b.top - b.height / 2) * 2) / b.height, -1, 1),
  }
}
function touchKey(e: PointerEvent, key: string) {
  const target = e.currentTarget
  if (!(target instanceof HTMLElement)) return
  target.setPointerCapture(e.pointerId)
  emit('press', key)
  target.addEventListener('lostpointercapture', () => emit('lift', key), { once: true })
}
</script>
<template>
  <button
    v-if="!training && !ride && !escort"
    class="action grapple"
    :aria-label="extended(me.grapple) ? 'Release grapple' : 'Grapple'"
    :class="{ anchored: extended(me.grapple) || hookReady }"
    :disabled="!!me.hookCooldown && !extended(me.grapple)"
    @click="$emit('tap', 'KeyF')"
  >
    <span v-if="me.hookCooldown && !extended(me.grapple)">{{ me.hookCooldown.toFixed(1) }}</span>
    <svg
      v-else
      viewBox="0 0 24 24"
      width="26"
      height="26"
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 19 18 6m-9 0 10-1-1 10M5 11l-2 2 8 8 2-2" />
    </svg>
  </button>
  <div v-if="ride" class="touchkit seats">
    <button
      :class="{ guided: guided('KeyQ') }"
      v-if="ride.airframe"
      aria-label="Barrel roll"
      :disabled="!ride.airframe.canRoll"
      @click="$emit('tap', 'KeyQ')"
    >
      {{ ride.airframe.rollCooldown ? rollLabel : 'Roll' }}
    </button>
    <button :class="{ guided: guided('KeyQ') }" v-if="nextSeat" @click="$emit('tap', 'KeyQ')">
      Switch to {{ seatNames[nextSeat] }}
    </button>
    <button :class="{ guided: guided('KeyE') }" @click="$emit('tap', 'KeyE')">Exit vehicle</button>
  </div>
  <div v-else class="touchkit">
    <button
      aria-label="Dance"
      :aria-pressed="!!me.dance"
      :class="{ guided: guided('KeyB'), on: me.dance }"
      @click="$emit('tap', 'KeyB')"
    >
      <Music2 />
    </button>
    <button
      :class="{ guided: guided('KeyQ') }"
      aria-label="Swap"
      :disabled="me.vacant >= 0"
      @click="$emit('tap', escort ? 'KeyG' : 'KeyQ')"
    >
      <Repeat2 />
    </button>
    <button :class="{ guided: guided('KeyR') }" aria-label="Reload" @click="$emit('tap', 'KeyR')">
      <RefreshCw />
    </button>
    <button
      aria-label="Dual wield"
      :aria-pressed="me.dual"
      :class="{ on: me.dual }"
      @click="$emit('tap', 'KeyX')"
    >
      {{ me.dual ? 'Solo' : 'Dual' }}
    </button>
    <button
      v-if="!me.dual && !holdingBall"
      aria-label="Zoom"
      :class="{ guided: guided('KeyZ'), on: zoomLevel > 0 }"
      @click="$emit('tap', 'KeyZ')"
    >
      <span v-if="active.kind === 'sniper' && zoomLevel">{{
        zoomLevel === 1 ? sights.sniper.high + '×' : '1×'
      }}</span>
      <ZoomIn v-else />
    </button>
    <button
      v-if="torch !== undefined"
      aria-label="Torch"
      :aria-pressed="torch"
      :class="{ on: torch }"
      @click="$emit('tap', 'Torch')"
    >
      <Flashlight />
    </button>
    <button :class="{ guided: guided('KeyV') }" aria-label="Camera" @click="$emit('tap', 'KeyV')">
      <ScanEye />
    </button>
    <button
      :class="{ guided: guided('KeyH') }"
      v-if="!escort && !holdingBall"
      aria-label="Change grenade"
      :title="'Switch to ' + bombNames[otherBomb(me.bomb)]"
      @click="$emit('tap', 'KeyH')"
    >
      <GrenadeIcon v-if="online" :kind="otherBomb(me.bomb)" />
      <template v-else>{{ me.bomb === 'pop' ? 'B' : 'S' }}</template>
    </button>
  </div>
  <button
    :class="{ guided: guided('KeyG') }"
    v-if="!ride && !escort && !holdingBall"
    class="action toss"
    aria-label="Throw grenade"
    @click="$emit('tap', 'KeyG')"
  >
    <GrenadeIcon :kind="me.bomb" />
  </button>
  <button
    :class="{ guided: guided('KeyC') }"
    v-if="!ride"
    class="action strike"
    aria-label="Melee"
    @click="$emit('tap', 'KeyC')"
  >
    <Swords />
  </button>
  <button
    :class="{ guided: guided('Rocket') }"
    v-if="ride?.kind === 'plane'"
    class="action strike launch"
    aria-label="Launch rocket"
    :disabled="!!ride.disabled || !!ride.rocketCooldown || ride.boost"
    @click="$emit('tap', 'Rocket')"
  >
    <Rocket />
  </button>
  <div
    class="stick"
    role="group"
    aria-label="Movement stick"
    :class="{ guided: guided('move') }"
    @pointerdown="moveStick"
    @pointermove="moveStick"
    @lostpointercapture="stick = { x: 0, y: 0 }"
  >
    <i :style="{ translate: stick.x * 65 + '% ' + stick.y * 65 + '%' }"></i>
  </div>
  <button v-if="holdingBall" class="action blast" @click="$emit('tap', 'KeyU')">
    <span>Pass</span>
  </button>
  <button
    :class="{ guided: guided('KeyJ') }"
    v-else-if="!ride || canShoot(me, ride)"
    class="action blast"
    :style="me.dual ? { backgroundColor: gear[active.kind].color + 'a8' } : undefined"
    aria-label="Fire"
    @pointerdown="touchKey($event, 'KeyJ')"
  >
    <Crosshair /><span v-if="me.dual">R</span>
  </button>
  <button
    v-if="me.dual && !holdingBall"
    class="action blast off-blast"
    :style="{ backgroundColor: gear[me.slots[1 - me.slot].kind].color + 'a8' }"
    aria-label="Fire offhand"
    @pointerdown="touchKey($event, 'KeyT')"
  >
    <Crosshair /><span>L</span>
  </button>
  <button
    :class="{ guided: guided('KeyC') }"
    v-if="ride?.kind === 'plane' || ride?.mech"
    class="action toss"
    :aria-label="ride?.mech ? 'Dive' : 'Descend'"
    @pointerdown="touchKey($event, 'KeyC')"
  >
    <ArrowDown />
  </button>
  <button
    v-if="!ride || ride.kind === 'plane' || ride.mech"
    class="action fly"
    :class="{ guided: guided('Space'), depleted: !ride && me.jetLocked && me.fuel < 100 }"
    :aria-label="escort ? 'Jump' : 'Fly'"
    @pointerdown="touchKey($event, 'Space')"
  >
    <ArrowUp />
  </button>
  <button
    :class="{ guided: guided('Space') }"
    v-if="ride?.kind === 'buggy' && me.seat === 'driver'"
    class="action fly handbrake"
    aria-label="Handbrake"
    @pointerdown="touchKey($event, 'Space')"
  >
    Brake
  </button>
  <button
    :class="{ guided: guided('ShiftLeft') }"
    v-if="!ride || me.seat === 'driver'"
    class="action dash"
    :aria-label="ride ? 'Boost' : me.kit ? specials[me.kit.role] : 'Dash'"
    @pointerdown="touchKey($event, 'ShiftLeft')"
  >
    <template v-if="me.kit && (me.kit.cooldown || (me.kit.role === 'Damage' && me.dash))">{{
      Math.ceil(me.kit.cooldown || me.dash)
    }}</template>
    <Music2 v-else-if="me.kit?.role === 'Support'" />
    <Sun v-else-if="me.kit?.role === 'Tank'" />
    <ChevronsRight v-else />
  </button>
</template>
<style scoped>
.visor .guided {
  outline: 3px solid #ffe458;
  outline-offset: 3px;
  box-shadow: 0 0 18px #ffbf26b8;
}
</style>
