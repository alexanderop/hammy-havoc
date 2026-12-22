<script setup lang="ts">
import { computed } from 'vue'
import { Rocket, Swords } from '@lucide/vue'
import type { Pilot, State } from './arena'
import { flux } from './equipment'
import { useArenaControls } from './useArenaControls'
import { crew, flightCeiling, rides, seatNames, seats, type Seat } from './vehicles'

const props = defineProps<{
  ride: State['vehicles'][number]
  me: Pilot
  state: State
  nextSeat: Seat | undefined
  rollLabel: string
  touch: boolean
}>()
const { key: bind, keys: bindings, movement } = useArenaControls()
const crewmates = computed(() =>
  props.ride.kind === 'buggy'
    ? seats
        .filter((seat) => seat !== props.me.seat)
        .map((seat) => ({ seat, name: crew(props.state, props.me.ride, seat)?.name }))
    : [],
)
</script>
<template>
  <section class="dashboard" aria-label="Vehicle">
    <div class="ride-heading">
      <b
        >{{ rides[ride.kind].name }} · {{ ride.kind === 'buggy' ? seatNames[me.seat] : 'Pilot' }}</b
      >
      <strong
        ><span v-if="ride.braking" class="braking">Brake · </span
        >{{
          Math.round(
            Math.hypot(ride.v.x, ride.airframe || ride.mech ? ride.v.y : 0, ride.v.z) * 3.6,
          )
        }}
        km/h</strong
      >
    </div>
    <div class="ride-gauge" :style="{ '--tint': rides[ride.kind].color }">
      Hull <i><b :style="{ width: (100 * ride.hull) / rides[ride.kind].hull + '%' }"></b></i>
      {{ ride.disabled ? 'EMP' : ride.locked ? 'Cooling' : 'Heat' }}
      <i
        ><b
          :style="{
            width: (ride.disabled ? ride.disabled / flux.disableTime : ride.heat) * 100 + '%',
            background: ride.locked ? '#ff5362' : '#ffaf58',
          }"
        ></b
      ></i>
    </div>
    <div v-if="crewmates.length" class="crew-list">
      <div v-for="mate in crewmates" :key="mate.seat" :class="{ vacant: !mate.name }">
        {{ seatNames[mate.seat] }} · {{ mate.name || 'Seat open' }}
        <b v-if="!touch && nextSeat === mate.seat">{{ bind('seat') }}</b>
      </div>
    </div>
    <template v-if="ride.mech">
      <div class="rocket-status" :class="{ ready: !ride.mech.diving }">
        <Swords />
        {{
          ride.mech.diving
            ? 'Skyfall'
            : ride.mech.windup
              ? 'Launching'
              : ride.mech.clearance > 2
                ? 'Wings open'
                : ride.boost
                  ? 'Overdrive'
                  : 'Grounded'
        }}
        <strong v-if="ride.mech.chain">{{
          ['', 'Sweep I', 'Sweep II', 'Cyclone'][ride.mech.combo]
        }}</strong>
        <strong v-else>{{ Math.round(ride.mech.clearance) }} m</strong>
      </div>
      <div v-if="!touch">
        Hold fire · Dawnstar combo / {{ bind('dash') }} · Boost / {{ bind('use') }} · Exit
      </div>
      <div v-if="!touch">{{ bind('jump') }} · Leap & glide / {{ bindings('dive') }} · Dive</div>
      <div v-else>Dawnstar · Hold ↑ to glide · ↓ to dive</div>
    </template>
    <template v-else-if="ride.kind === 'plane'">
      <div
        class="rocket-status"
        :class="{ ready: !ride.disabled && !ride.rocketCooldown && !ride.boost }"
      >
        <Rocket /> {{ touch ? 'Rocket' : bind('rocket') + ' · Rocket' }}
        <strong>{{
          ride.disabled
            ? 'Disabled'
            : ride.rocketCooldown
              ? (Math.ceil(ride.rocketCooldown * 10) / 10).toFixed(1) + 's'
              : ride.boost
                ? 'Release boost'
                : 'Ready'
        }}</strong>
      </div>
      <div class="ride-heading">
        <span>Altitude {{ Math.floor(ride.p.y) }} / {{ flightCeiling }} m</span>
        <strong v-if="!touch"
          >{{ ride.airframe?.canRoll ? bind('roll') + ' · ' : '' }}{{ rollLabel }}</strong
        >
      </div>
      <div>
        {{
          ride.boost
            ? 'Boost · Look up to climb or down to dive'
            : touch
              ? '↑ climb · ↓ land'
              : `${bind('jump')} climb · ${bind('descend')} descend · ${bind('dash')} boost · ${bind('use')} exit`
        }}
      </div>
    </template>
    <div v-else-if="!touch">
      {{
        me.seat === 'passenger'
          ? 'Mouse · Look around'
          : me.seat === 'gunner'
            ? 'Rear turret · Aim + fire'
            : ride.kind === 'skimmer'
              ? `${movement} · Fire or ${bind('dash')} boost`
              : `${movement} · Mouse steer · ${bind('jump')} brake · ${bind('dash')} boost`
      }}
      · {{ bind('use') }} exit
    </div>
    <div v-else-if="ride.kind === 'skimmer'">Release boost to fire</div>
  </section>
</template>
