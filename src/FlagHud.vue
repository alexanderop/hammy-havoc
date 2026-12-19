<script setup lang="ts">
import { computed } from 'vue'
import { Flag, Swords } from '@lucide/vue'
import { teamColors, teams, type FlagMatch } from './flags'
import type { Pilot } from './arena'

const props = defineProps<{
  ball?: number | undefined
  ctf?: FlagMatch | undefined
  scores: number[]
  me: Pilot
  clock: string
  target: number
}>()
const objective = computed(() => {
  const { ctf, me } = props
  if (props.ball !== undefined)
    return (
      'Oddball · ' +
      (props.ball < 0
        ? 'Grab the ball'
        : props.ball === me.id
          ? 'You hold it · Melee or pass'
          : props.ball % 2 === me.team
            ? 'Protect carrier'
            : 'Stop carrier') +
      ' · ' +
      props.target +
      's'
    )
  if (!ctf) return 'Team Deathmatch · First to ' + props.target
  const home = ctf.flags[me.team],
    enemy = ctf.flags[1 - me.team]
  if (ctf.notice > 0) return ctf.message
  if (enemy.carrier === me.id)
    return home.carrier >= 0 || home.dropped
      ? 'Carrying · Recover your flag to score'
      : 'Carrying · Return to base'
  if (home.dropped) return 'Return your flag · ' + Math.ceil(home.dropped) + 's'
  if (home.carrier >= 0) return 'Flag stolen · Intercept carrier'
  if (enemy.carrier >= 0) return 'Escort your carrier'
  if (enemy.dropped) return 'Pick up their flag · ' + Math.ceil(enemy.dropped) + 's'
  return 'Steal the ' + teams[1 - me.team] + ' flag · First to ' + props.target
})
</script>
<template>
  <div
    class="flag-hud"
    :aria-label="ball !== undefined ? 'Oddball' : ctf ? 'Capture the Flag' : 'Team Deathmatch'"
  >
    <div class="scoreline">
      <div
        v-for="(team, n) in teams"
        :key="team"
        :style="{ '--side': teamColors[n] }"
        :class="{ mine: n === me.team }"
      >
        <Swords v-if="!ctf" /><Flag
          v-else
          :fill="ctf.flags[n].carrier < 0 && !ctf.flags[n].dropped ? 'currentColor' : 'none'"
        />
        <span>{{ team }}{{ n === me.team ? ' · You' : '' }}</span>
        <b>{{ scores[n] }}</b>
      </div>
      <time>{{ ctf?.overtime ? 'OT ' : '' }}{{ clock }}</time>
    </div>
    <div class="task" :class="{ alert: ctf && ctf.notice > 0 }" role="status">{{ objective }}</div>
  </div>
</template>
<style scoped>
.flag-hud {
  position: absolute;
  bottom: 4%;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  white-space: nowrap;
  line-height: 1;
  font: 700 clamp(12px, 1.08vw, 17px) var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.065em;
  filter: drop-shadow(0 1px 3px #010811ab);
  color: white;
}
.scoreline,
.scoreline div {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}
.scoreline div {
  width: clamp(97px, 10.2vw, 143px);
  background: linear-gradient(90deg, color-mix(in srgb, var(--side) 48%, #071229cc), #071229df);
  border-bottom: 2px solid var(--side);
  padding: 3px 8px;
  gap: 6px;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 8% 100%);
}
.scoreline div:nth-child(2) {
  order: 3;
  flex-direction: row-reverse;
  background: linear-gradient(-90deg, color-mix(in srgb, var(--side) 48%, #071229cc), #071229df);
  clip-path: polygon(0 0, 100% 0, 92% 100%, 0 100%);
}
.scoreline b {
  font-size: 1.28em;
}
.scoreline svg {
  width: 1em;
  height: 1em;
  color: var(--side);
}
.scoreline time {
  background: #051322e3;
  padding: 0.32em 0.66em;
  letter-spacing: 0.085em;
  font-variant-numeric: tabular-nums;
}
.task {
  display: inline-block;
  background: linear-gradient(90deg, transparent, #061327c4 15% 85%, transparent);
  padding: 0.26em 2em;
  text-shadow: 0 1px 2px #071622;
}
.alert {
  color: #ffdc87;
}
@media (max-width: 740px), (pointer: coarse) {
  .flag-hud {
    top: calc(3% + 24px);
    bottom: auto;
    font-size: 11px;
  }
  .scoreline div {
    width: 82px;
    padding: 2px 6px;
    gap: 4px;
  }
}
</style>
