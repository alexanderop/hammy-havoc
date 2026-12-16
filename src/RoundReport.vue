<script setup lang="ts">
import { computed, ref } from 'vue'
import { Crown, Medal, Trophy } from '@lucide/vue'
import RangerBadge from './RangerBadge.vue'
import { accuracy, achievements, earned, medals, medalIds, ratio } from './report'
import { teamColors, teams } from './flags'
import type { Pilot } from './arena'
const props = defineProps<{ players: Pilot[]; id: number; unlocked: string[]; objective: string }>()
const selected = ref(props.id)
const pilot = computed(() => props.players.find((p) => p.id === selected.value)!)
const awards = computed(() => earned(pilot.value.report))
const mvp = computed(
  () =>
    [...props.players].sort(
      (a, b) =>
        b.score - a.score ||
        b.kos - a.kos ||
        b.report.assists - a.report.assists ||
        a.report.deaths - b.report.deaths,
    )[0],
)
const latest = computed(() => [
  ...props.unlocked
    .filter((key) => key.startsWith('style:'))
    .map((key) => 'Locker · ' + key.slice(6)),
  ...Object.entries(achievements).flatMap(([key, [name]]) =>
    props.unlocked.includes(key) ? [name] : [],
  ),
])
</script>
<template>
  <section class="report" aria-label="Match report">
    <div class="summary">
      <span>Match report</span
      ><strong v-if="mvp.score || mvp.kos"><Crown />MVP · {{ mvp.name }}</strong>
    </div>
    <div class="sheet">
      <div class="row heading">
        <span>Select player</span><span>KOs</span><span title="Deaths">D</span
        ><span title="Assists">A</span><span>K/D</span><span>Acc.</span><span>{{ objective }}</span>
      </div>
      <button
        v-for="p in players"
        :key="p.id"
        :aria-pressed="p.id === selected"
        @click="selected = p.id"
        class="row"
        :style="{ '--side': teamColors[p.team] ?? 'transparent' }"
      >
        <strong
          ><RangerBadge :skin="p.skin" labeled /><span
            ><small v-if="p.team >= 0">{{ teams[p.team] }} · </small>{{ p.name
            }}{{ p.id === id ? ' (You)' : p.bot ? ' · Bot' : '' }}</span
          ></strong
        >
        <span>{{ p.kos }}</span><span>{{ p.report.deaths }}</span
        ><span>{{ p.report.assists }}</span
        ><span>{{ ratio(p) }}</span
        ><span>{{ accuracy(p.report) }}</span
        ><span>{{
          objective === 'Medals'
            ? p.report.awards.reduce((sum, n) => sum + n, 0)
            : Math.floor(p.score)
        }}</span>
      </button>
    </div>
    <div class="detail">
      <div>
        <b>{{ Math.round(pilot.report.dealt) }}</b>Damage dealt
      </div>
      <div>
        <b>{{ Math.round(pilot.report.taken) }}</b>Damage taken
      </div>
      <div>
        <b>{{ pilot.report.best }}</b>Best streak
      </div>
      <div>
        <b>{{ pilot.report.hits }} / {{ pilot.report.shots }}</b
        >Hits / shots
      </div>
    </div>
    <div class="awards" aria-label="Combat medals">
      <span v-for="key in awards" :key="key" :title="medals[key][1]"
        ><Medal />{{ medals[key][0]
        }}<b v-if="pilot.report.awards[medalIds.indexOf(key)] > 1"
          >×{{ pilot.report.awards[medalIds.indexOf(key)] }}</b
        ></span
      >
      <small v-if="!awards.length">No medals this round</small>
    </div>
    <div class="new" v-if="latest.length"><Trophy /> Unlocked · {{ latest.join(' · ') }}</div>
  </section>
</template>
<style scoped>
.report {
  font-size: clamp(12px, min(1.55vw, 1.9dvh), 16px);
  font-variant-numeric: tabular-nums;
  color: #e3f6ff;
  text-align: left;
}
.summary,
.summary strong,
.row strong,
.awards,
.awards span,
.new {
  display: flex;
  align-items: center;
  gap: 0.45em;
}
.summary {
  justify-content: space-between;
  font: italic 800 1.35em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.045em;
  padding: 0.35em 0;
}
.summary strong,
.new,
.awards span {
  color: #ffe675;
}
.report svg {
  height: 1.15em;
  width: 1.15em;
  flex: none;
}
.sheet {
  background: #03132199;
  border-radius: 6px;
  overflow: hidden;
}
.row {
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, 7%) repeat(3, 11%);
  gap: 0;
  align-items: center;
  text-align: center;
  padding: 0.34em 0.22em;
  border-left: 3px solid var(--side, transparent);
  border-bottom: 1px solid #ffffff15;
}
.row strong,
.heading span:first-child {
  text-align: left;
  padding-left: 0.3em;
}
.row strong span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row small {
  color: var(--side);
}
.row strong svg {
  width: 1.9em;
  height: 1.7em;
}
.row:hover {
  scale: 1;
  background: #183c56;
}
.row:focus-visible {
  outline-offset: -3px;
}
.row[aria-pressed='true'] {
  color: var(--ice);
  background: linear-gradient(90deg, #0c668597, #14476585);
}
.heading,
.detail {
  font: 700 1em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #aed3eb;
}
.detail {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 1em 0;
  text-align: center;
}
.detail div + div {
  border-left: 1px solid #addcff55;
}
.detail b {
  display: block;
  color: white;
  font-size: 1.52em;
}
.awards {
  flex-wrap: wrap;
}
.awards span {
  padding: 0.32em 0.55em;
  border-radius: 5px;
  border: 1px solid #efb14d66;
  background: #39280f7a;
}
.new {
  margin-top: 0.7em;
  color: var(--ice);
}
@media (max-width: 540px) {
  .row small,
  .row strong svg {
    display: none;
  }
  .row {
    grid-template-columns: minmax(0, 1fr) repeat(3, 7%) repeat(3, 12%);
  }
  .detail {
    letter-spacing: 0;
  }
  .summary {
    font-size: 1.2em;
  }
}
</style>
