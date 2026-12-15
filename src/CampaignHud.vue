<script setup lang="ts">
import { computed } from 'vue'
import { ChevronUp, Crosshair, Check, Orbit } from '@lucide/vue'
import { layouts, relays, breach, doorDuration } from './shipLayout'
import { rushing, strikeRadius, lockTime, sling } from './starfall'
import { missions, rescueId } from './encounters'
import { alienStats, type CampaignState } from './campaign'
import { len, sub, type State, type Pilot } from './arena'
const props = defineProps<{ state: State; run: CampaignState; me: Pilot }>()
const mission = computed(() => missions[props.run.mission])
const aboard = computed(() => props.run.mission === rescueId)
const boss = computed(() => props.state.players.find((p) => p.species === 'titan' && !p.dead))
const task = computed(() => (aboard.value ? layouts[props.run.stage] : 'clear'))
const ready = computed(() => !!props.run.openTime && !['escape', 'cross'].includes(task.value))
const objective = computed(() => {
  const { run, me } = props
  switch (task.value) {
    case 'escape': {
      return run.core ? 'Get to Engineering' : 'Choose a dash upgrade'
    }
    case 'cross': {
      if (me.p.z > breach.far) return 'Jetpack across the gap'
      return me.p.y > 3.5 ? 'Release jetpack to land' : 'Reach Security'
    }
    case 'commander': {
      if (boss.value) return 'Defeat the Titan'
      break
    }
    case 'reactor': {
      const live = run.relays.filter(Boolean).length
      if (live) return 'Shoot orange locks · ' + (2 - live) + '/2'
      break
    }
    case 'rescue': {
      if (run.pending) return 'Dropship inbound'
      if (boss.value) return 'Lure the Titan into strikes'
      if (!run.remaining) return run.rescued ? 'Nova is safe' : 'Approach Nova'
      break
    }
  }
  if (run.openTime && aboard.value)
    return run.openTime < doorDuration ? 'Opening door' : 'Door open'
  return run.remaining
    ? run.remaining + (run.remaining === 1 ? ' alien left' : ' aliens left')
    : 'Area clear'
})
const tip = computed(() => {
  const { run, me } = props
  if (!aboard.value || me.dead || run.rescued) return undefined
  if (run.reward && run.reward.until > run.elapsed) return run.reward.text
  if (task.value === 'clear' && run.remaining) return 'Dash into aliens or plasma'
  if (task.value === 'escape' && !run.core) return '← Arc     /     Guard →'
  if (task.value === 'cross' && !run.launched && me.p.z > sling.z)
    return 'Fly through the boost ring'
  if (task.value === 'commander' && boss.value) return 'Dash through the pulse to parry'
  if (run.core)
    return run.core === 'guard' ? 'Guard · Dash hits heal shields' : 'Arc · Dash hits chain'
  return undefined
})
const danger = computed(() => {
  const strike = props.run.strike
  if (!strike) return undefined
  const p = props.me.p
  return {
    inside: Math.hypot(p.x - strike.center.x, p.z - strike.center.z) <= strikeRadius,
    left: Math.max(0, strike.until - props.run.roomTime),
  }
})
const guide = computed(() => {
  const { me, state, run } = props
  const alive = state.players.filter((p) => p.species && !p.dead)
  const closest = alive.sort((a, b) => len(sub(a.p, me.p)) - len(sub(b.p, me.p)))[0]
  const lock = relays
    .filter((_, i) => run.relays[i])
    .sort((a, b) => len(sub(a, me.p)) - len(sub(b, me.p)))[0]
  const flank = task.value === 'escape' && me.p.z > 40.3
  const contact =
    task.value === 'commander'
      ? boss.value
      : task.value === 'clear' || task.value === 'rescue'
        ? closest
        : undefined
  const goal = flank
    ? { x: me.p.x < -0.5 ? -5.6 : 5.6, y: 0, z: me.p.z > 54.6 ? 54 : 39 }
    : (lock ?? contact?.p ?? run.target)
  const delta = sub(goal, me.p)
  const angle = Math.atan2(delta.x, -delta.z) - me.yaw
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
  const d = len(delta)
  const label = flank
    ? 'Passage'
    : lock
      ? 'Lock'
      : contact
        ? 'Contact'
        : task.value === 'rescue'
          ? 'Nova'
          : 'Exit'
  return {
    label,
    turn,
    d: Math.ceil(d),
    visible:
      !(flank && !run.core) &&
      !me.dead &&
      !run.rescued &&
      (contact ? Math.abs(turn) > 0.85 || d > 26 : aboard.value && !run.pending),
  }
})
</script>
<template>
  <div v-if="aboard && rushing(me)" class="rush"></div>
  <div class="ops" :class="{ secure: ready }" aria-label="Campaign objective">
    <div>
      <Orbit />{{ aboard ? 'Rescue Nova' : mission.name
      }}<i v-for="n in mission.stages.length" :key="n" :class="{ lit: n <= run.stage + 1 }"></i>
    </div>
    <strong>{{ mission.stages[run.stage].name }}</strong>
    <span><Check v-if="ready" /><Crosshair v-else />{{ objective }}</span>
    <small v-if="tip" :class="{ reward: run.reward && run.reward.until > run.elapsed }">{{
      tip
    }}</small>
  </div>
  <div class="guide" v-if="guide.visible" :class="{ secure: ready }">
    <ChevronUp :style="{ transform: 'rotate(' + guide.turn + 'rad)' }" />
    {{ guide.label }} · {{ guide.d }} m
  </div>
  <div class="titan-bar" v-if="boss">
    <span
      >Titan
      <b v-if="run.pulse && !run.pulse.passed">{{
        me.ride >= 0 ? 'Pulse incoming' : aboard ? 'Jump or parry' : 'Jump the pulse'
      }}</b><b v-else>{{ boss.life < alienStats.titan.life / 2 ? 'Enraged' : '' }}</b></span
    >
    <div><i :style="{ width: (100 * boss.life) / alienStats.titan.life + '%' }"></i></div>
    <div v-if="boss.shield">
      <i :style="{ width: (100 * boss.shield) / alienStats.titan.shield + '%' }"></i>
    </div>
    <aside v-if="danger" :class="{ danger: danger.inside }">
      {{ danger.inside ? 'Move out' : 'Clear of strike' }} · {{ danger.left.toFixed(1) }}s
      <i :style="{ width: (100 * danger.left) / lockTime + '%' }"></i>
    </aside>
  </div>
  <div v-if="!aboard && run.checkpointTime && !me.dead" class="saved" role="status">
    <Check /> Resupplied
  </div>
</template>
<style scoped>
.rush {
  pointer-events: none;
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 58%, #5aefff41 85%, #b4ffffaa);
  mask-image: repeating-conic-gradient(#0007 0deg, #000 0.55deg, #0003 1.2deg, #0009 3.2deg);
}
.ops small {
  display: block;
  color: #c0e8ff;
  font-size: 0.88em;
  letter-spacing: 0.055em;
  margin-top: 0.36em;
  white-space: pre;
}
.ops .reward {
  color: #65ffdc;
}
.titan-bar aside {
  position: relative;
  margin-top: 0.6em;
  text-align: center;
  padding: 0.36em;
  background: #042733de;
  color: #7effeb;
}
.titan-bar aside.danger {
  color: #fff9dd;
  background: #ba3011ed;
}
.titan-bar aside i {
  position: absolute;
  bottom: 0;
  height: 2px;
  left: 0;
  background: currentColor;
}

.ops,
.guide,
.titan-bar,
.saved {
  position: absolute;
  text-shadow: 0 1px 3px #031320;
  font: 700 clamp(13px, 1.3vw, 20px)/1.18 var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.074em;
  --signal: #ffc571;
}
.secure {
  --signal: #75ffbf;
}
.ops {
  top: 4%;
  left: 2.5%;
  background: linear-gradient(100deg, #021624df, #00152e98 69%, transparent);
  padding: 0.55em 2em 0.65em 0.92em;
  border-left: 2px solid var(--signal);
}
.ops div,
.ops span,
.guide,
.saved {
  display: flex;
  align-items: center;
  gap: 0.45em;
}
.ops div {
  font-size: 0.84em;
  color: #a6f5ff;
  letter-spacing: 0.13em;
}
.ops strong {
  display: block;
  font: italic 900 1.65em/1.26 var(--bold);
  letter-spacing: 0.01em;
}
.ops span {
  color: var(--signal);
}
.ops i {
  width: 1em;
  height: 0.36em;
  transform: skewX(-20deg);
  background: #6f889a;
}
.ops i:first-of-type {
  margin-left: 0.5em;
}
.ops i.lit {
  background: #a6f5ff;
  box-shadow: 0 0 7px #3cdced;
}
.ops b {
  position: absolute;
  height: 3px;
  bottom: 0;
  left: 0;
  background: var(--signal);
}
.guide,
.saved,
.titan-bar {
  left: 50%;
  translate: -50% 0;
  background: #05182ccf;
  padding: 0.33em 0.73em;
  color: var(--signal);
  border-radius: 3px;
}
.guide {
  bottom: 14%;
}
.guide svg {
  stroke-width: 4;
}
.saved {
  bottom: 21%;
  color: #85ffcc;
}
.titan-bar {
  top: 10%;
  width: clamp(170px, 24vw, 380px);
  color: white;
}
.titan-bar span {
  display: flex;
  justify-content: space-between;
}
.titan-bar b {
  color: #ff9941;
}
.titan-bar div {
  background: #100927;
  height: 0.39em;
  margin: 0.2em 0;
  transform: skewX(-26deg);
}
.titan-bar i {
  display: block;
  height: 100%;
  background: #ff743e;
}
.titan-bar div + div i {
  background: #78deff;
}
@media (pointer: fine) and (min-width: 741px) {
  .ops {
    left: calc(2% + 51px);
    top: 3%;
  }
}
@media (max-width: 700px), (max-height: 480px) {
  .ops {
    font-size: 11px;
    padding: 0.42em 0.76em;
    left: 1.5%;
  }
  .ops i {
    display: none;
  }
  .ops strong {
    font-size: 1.33em;
  }
  .guide,
  .saved {
    font-size: 12px;
  }
  .guide {
    bottom: 25%;
  }
  .saved {
    bottom: 32%;
  }
  .titan-bar {
    top: 15%;
  }
}
@media (max-aspect-ratio: 9/10) {
  .ops {
    top: 10%;
  }
  .titan-bar {
    top: 21%;
  }
}
</style>
