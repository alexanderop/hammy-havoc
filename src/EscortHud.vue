<script setup lang="ts">
import { useArenaControls } from './useArenaControls'
import { computed } from 'vue'
import { Shield, HeartPulse, ChevronsRight, Music, Sun, Flag, Crosshair } from '@lucide/vue'
import type { Pilot, State } from './arena'
import { roles, ultimateDuration, specials, ultimates, overtimeGrace, type Escort } from './escort'
import { cartStatus, cartSignal } from './escortDisplay'
import EscortSquad from './EscortSquad.vue'
import { leg, districts } from './maps/bloomworks/definition'
import EscortDraft from './EscortDraft.vue'

const { key: bind } = useArenaControls()
const roleKeys = ['tank', 'damage', 'support'] as const
const props = defineProps<{
  e: Escort
  state: State
  me: Pilot
  clock: string
  touch: boolean
  local: boolean
}>()
defineEmits<{ tap: [code: string]; deploy: [] }>()
const k = computed(() => props.me.kit!)
const cooldown = computed(() => (k.value.role === 'Damage' ? props.me.dash : k.value.cooldown))
const attacking = computed(() => props.me.team === props.e.attack)
const target = computed(() => (props.state.rules?.target ?? 3) * leg)
const task = computed(() => cartStatus(props.e, props.me))
const overtime = computed(() => props.e.grace > 0 && !props.e.delivered)
</script>
<template>
  <EscortDraft
    v-if="e.setup > 0"
    :e="e"
    :me="me"
    :players="state.players"
    :target="target"
    :touch="touch"
    :local="local"
    @tap="$emit('tap', $event)"
    @deploy="$emit('deploy')"
    ><slot
  /></EscortDraft>
  <template v-else>
    <EscortSquad :players="state.players" :me="me" :e="e" />
    <div class="track" :style="{ '--signal': cartSignal(e) }" aria-label="Escort progress">
      <div class="line">
        <strong
          ><Flag fill="currentColor" />{{ attacking ? 'Escort' : 'Defend' }} ·
          {{ e.attack + 1 }}/2</strong
        >
        <time v-if="overtime" class="extra-time">Overtime</time>
        <time v-else>{{ clock }}</time>
        <b role="status" :key="task">{{ task }}</b>
      </div>
      <div
        class="rail"
        role="meter"
        aria-label="Payload distance"
        :aria-valuemax="target"
        :aria-valuenow="e.distance"
      >
        <div :style="{ width: (e.distance / target) * 100 + '%' }"></div>
        <i
          v-for="n in target / leg"
          :class="{ reached: e.distance >= n * leg }"
          :key="n"
          :style="{ left: ((n * leg) / target) * 100 + '%' }"
        ></i>
        <span class="seed" :style="{ left: (e.distance / target) * 100 + '%' }"><Sun /></span>
        <em v-if="e.attack" :style="{ left: (e.first / target) * 100 + '%' }"></em>
      </div>
      <div class="line meta">
        <span>{{ districts[e.stage] }}</span>
        <span v-if="e.attack"
          >Red
          {{ e.first === target ? e.firstTime.toFixed(1) + 's' : e.first.toFixed(1) + 'm' }}</span
        >
        <span>{{ e.distance.toFixed(1) }} / {{ target }} m</span>
      </div>
      <div
        v-if="overtime"
        class="grace"
        role="meter"
        aria-label="Overtime remaining"
        :aria-valuemax="overtimeGrace"
        :aria-valuenow="e.grace"
      >
        <div :style="{ transform: 'scaleX(' + e.grace / overtimeGrace + ')' }"></div>
      </div>
    </div>
    <div v-if="me.dead" class="switcher">
      <small>Regroup in {{ Math.ceil(me.dead) }}s · Choose class</small>
      <div class="classes">
        <button
          v-for="(role, i) in roles"
          :key="role"
          :aria-pressed="k.next === role"
          @click="$emit('tap', 'Digit' + (i + 1))"
        >
          <component :is="[Shield, Crosshair, Music][i]" />
          {{ touch ? '' : bind(roleKeys[i]) + ' · ' }}{{ role }}
        </button>
      </div>
    </div>
    <div v-if="!me.dead" class="skills">
      <span v-if="!touch" class="skill"
        ><kbd>{{ bind('dash') }}</kbd> {{ specials[k.role] }}
        <b v-if="cooldown">{{ cooldown.toFixed(1) }}s</b>
      </span>
      <button
        class="ultimate"
        :class="{ ready: k.charge === 100 || k.ultimate }"
        :disabled="k.charge < 100"
        :aria-label="ultimates[k.role] + ' ultimate'"
        @click="$emit('tap', 'KeyQ')"
      >
        <kbd v-if="!touch">{{ bind('ultimate') }}</kbd><Sun v-else />
        {{ ultimates[k.role] }}
        <b>{{
          k.ultimate
            ? Math.ceil(k.ultimate) + 's'
            : k.charge === 100
              ? 'Ready'
              : Math.floor(k.charge) + '%'
        }}</b>
        <span class="battery" aria-hidden="true"
          ><span
            :style="{
              transform:
                'scaleX(' + (k.ultimate ? k.ultimate / ultimateDuration : k.charge / 100) + ')',
            }"
          ></span
        ></span>
      </button>
    </div>
    <div v-if="!me.dead" class="power">
      <strong><HeartPulse /> {{ Math.ceil(me.shield + me.life) }}</strong>
      <div v-if="k.boost || k.healing" class="buff">
        <HeartPulse v-if="k.healing" /><ChevronsRight v-else />{{
          k.healing && k.boost
            ? 'Encore'
            : k.healing
              ? k.amplified
                ? 'Heal +'
                : 'Healing'
              : k.amplified
                ? 'Speed +'
                : 'Speed boost'
        }}
      </div>
      <button
        v-if="k.role !== 'Damage'"
        :class="{ charging: k.role === 'Tank' && !k.active && k.energy < 20 }"
        :disabled="!!k.ultimate"
        :aria-pressed="k.active"
        @click="$emit('tap', 'KeyY')"
      >
        <kbd v-if="!touch">{{ bind('ability') }}</kbd>
        <Shield v-if="k.role === 'Tank'" /><Music v-else />{{
          k.ultimate
            ? k.role === 'Tank'
              ? 'Fortified'
              : 'Both auras'
            : k.role === 'Tank'
              ? (k.active ? 'Lower' : k.energy < 20 ? 'Charging' : 'Barrier') +
                ' ' +
                Math.ceil(k.energy) +
                '%'
              : k.active
                ? 'Switch to heal'
                : 'Switch to speed'
        }}
        <span v-if="k.role === 'Tank'" class="battery" aria-hidden="true">
          <span :style="{ transform: 'scaleX(' + k.energy / 100 + ')' }"></span>
        </span>
      </button>
      <span v-else><Crosshair /> Damage</span>
    </div>
  </template>
</template>
<style scoped>
.skills {
  --gold: #ffdc54;
  position: absolute;
  bottom: 5%;
  left: var(--utility-left);
  z-index: 2;
  display: grid;
  gap: 4px;
  font: 700 clamp(12px, 1.18vw, 18px)/1 var(--bold);
  color: white;
  text-transform: uppercase;
  letter-spacing: 0.035em;
  font-variant-numeric: tabular-nums;
}
.skills > * {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.34em;
  overflow: hidden;
  padding: 0.44em 0.6em;
  border-radius: 5px;
  text-shadow: none;
  background: #081832e8;
}
.skills b {
  margin-left: auto;
  color: #88f5ff;
  padding-left: 0.3em;
}
.skills .ready {
  background: var(--gold);
  border-color: #fffce7;
  box-shadow: 0 0 16px #ffae3080;
  color: #0a1934;
}
.ready b {
  color: inherit;
}
.ultimate:disabled {
  opacity: 1;
}
.ultimate svg {
  width: 1.4em;
  height: 1.4em;
}
@media (pointer: coarse) {
  .skills {
    bottom: 2%;
  }
  .skills .ultimate {
    min-height: 38px;
  }
}
@media (pointer: coarse) and (orientation: portrait) {
  .skills {
    bottom: 4%;
  }
}

.track,
.power,
.switcher {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  color: white;
  font: 700 clamp(14px, 1.42vw, 21px)/1 var(--bold);
  text-transform: uppercase;
  text-shadow: none;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.035em;
  white-space: nowrap;
  --gold: #ffdc54;
}
.track {
  top: max(2%, env(safe-area-inset-top));
  width: clamp(314px, 37vw, 540px);
  filter: drop-shadow(0 3px 4px #04112855);
}
.extra-time {
  font-size: 1.32em;
  width: 4.7em;
  line-height: 1.82;
  text-transform: uppercase;
}
.grace {
  height: 0.34em;
  background: #441831;
  margin: 0 7%;
}
.grace div {
  height: 100%;
  background: #ff9657;
  box-shadow: 0 0 10px #fa5723;
}
.rail .reached {
  background: var(--signal);
}
@media (prefers-reduced-motion: no-preference) {
  .line b {
    animation: announce 0.24s ease-out;
  }
  @keyframes announce {
    from {
      transform: translateX(-0.55em);
      opacity: 0.35;
    }
  }
}
.line {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  text-align: center;
}
.line strong,
.line b {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(90deg, #091c37e8, #08162df7);
  height: 2.08em;
  gap: 0.5em;
}
.line strong {
  clip-path: polygon(0 0, 100% 0, 100% 100%, 8% 100%);
  padding-left: 5%;
}
.line strong svg {
  width: 1em;
  height: 1em;
  color: var(--signal);
}
.line b {
  color: var(--signal);
  clip-path: polygon(0 0, 100% 0, 92% 100%, 0 100%);
  padding-right: 5%;
}
time {
  background: var(--signal);
  color: #0a1a34;
  font: italic 900 1.65em/1.44 var(--bold);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  width: 3.1em;
  border-radius: 4px;
  box-shadow: inset 0 2px #fff8;
}
.rail {
  margin: 0.28em 5% 0;
  height: 0.56em;
  background: #122541;
  border: 2px solid #091733;
  box-shadow: inset 0 0 0 6px #ffffff38;
  position: relative;
}
.rail div {
  height: 100%;
  background: var(--signal);
}
i,
em,
.seed {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%) rotate(45deg);
  width: 0.85em;
  height: 0.85em;
  background: white;
  border: 2px solid #091733;
}
em {
  width: 0.38em;
  height: 1.15em;
  background: #ff6b73;
  transform: translate(-50%, -50%);
  border: 1px solid #260e27;
}
.seed {
  background: var(--signal);
  color: #201b2b;
  display: grid;
  place-items: center;
  width: 1.4em;
  height: 1.4em;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
}
.seed svg {
  width: 1em;
  height: 1em;
  stroke-width: 3;
}
.meta {
  font-size: 0.84em;
  background: linear-gradient(90deg, transparent, #061730cf 7% 93%, transparent);
  display: flex;
  padding: 0.48em 8% 0.32em;
  justify-content: space-between;
  color: #e4f6ff;
}
.meta span:nth-child(2):not(:last-child) {
  color: #ffac9e;
}
.power {
  bottom: calc(3.2% + 29px);
  display: flex;
  align-items: center;
  gap: 0.75em;
  padding: 4px 5px 4px 0.7em;
  border-radius: 7px;
  background: #081832e8;
  box-shadow: 0 2px 6px #0210284d;
  font-size: clamp(13px, 1.18vw, 18px);
}
.power > * {
  display: flex;
  align-items: center;
  gap: 0.32em;
}
.power strong {
  font-size: 1.35em;
}
.power strong svg {
  color: #80e7ff;
}
.power svg {
  width: 1.1em;
  height: 1.1em;
}
.power > span {
  padding: 0.6em;
  color: #ffad7e;
}
.buff {
  color: #86ffc2;
}
kbd {
  font: inherit;
  min-width: 0;
  margin-right: 0.25em;
  padding: 0.14em 0.35em;
  border-radius: 3px;
  background: white;
  color: #122344;
}
button {
  background: #153958;
  border: 1px solid #86ddff91;
  border-radius: 5px;
  padding: 0.44em 0.68em;
  color: white;
  font: inherit;
  text-transform: uppercase;
}
button[aria-pressed='true'],
.power button:disabled {
  background: var(--gold);
  color: #0a1934;
  border-color: #fff1b1;
}
.power button {
  position: relative;
  overflow: hidden;
}
.battery {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: #0005;
  height: 3px;
}
.battery span {
  display: block;
  height: 100%;
  transform-origin: left;
  background: #63eaff;
}
button[aria-pressed='true'] .battery span {
  background: #0b2548;
}
button.charging {
  color: #ffd2b8;
  border-color: #ff906b;
}
.charging .battery span {
  background: #ff906b;
}
.switcher {
  top: 40%;
  text-align: center;
  background: #081832ef;
  padding: 1em;
  border-radius: 9px;
  border-top: 3px solid var(--gold);
}
.switcher small {
  font-size: 1.12em;
}
.classes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5em;
  margin-top: 1em;
}
.classes button {
  padding: 0.7em;
}
@media (max-width: 980px) {
  .power {
    font-size: 12px;
  }
}
@media (pointer: coarse), (max-width: 740px) {
  .track {
    font-size: 12px;
    width: min(315px, 68vw);
  }
  .power {
    bottom: calc(2% + 42px);
    font-size: 12px;
  }
  .power button {
    min-height: 34px;
  }
}
@media (orientation: portrait) and (pointer: coarse) {
  .power {
    bottom: calc(14% + 46px);
  }
}
@media (max-width: 600px) {
  .track {
    font-size: 11px;
    width: min(300px, 89vw);
    top: 54px;
  }
  .power {
    font-size: 11px;
  }
  .switcher {
    font-size: 12px;
    padding: 0.7em;
  }
}
</style>
