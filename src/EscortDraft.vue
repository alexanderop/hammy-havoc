<script setup lang="ts">
import { useArenaControls } from './useArenaControls'
import { computed } from 'vue'
import { Shield, Music, Crosshair, Check, ChevronsRight, Sun, Heart, Users } from '@lucide/vue'
import type { Pilot } from './arena'
import { kit, roles, type Escort } from './escort'
import { teams } from './flags'
import { maxHealth, shieldLimit } from './vitals'
import Podium from './Podium.vue'

const { key: bind } = useArenaControls()
const roleKeys = ['tank', 'damage', 'support'] as const
const props = defineProps<{
  e: Escort
  me: Pilot
  players: Pilot[]
  target: number
  local: boolean
  touch: boolean
}>()
defineEmits<{ tap: [code: string]; deploy: [] }>()
const portraits = computed(() =>
  roles.map((role, id) => ({ ...props.me, id, name: role, kit: kit(role) })),
)
const allies = computed(() => props.players.filter((p) => p.team === props.me.team))
const icons = { Tank: Shield, Damage: Crosshair, Support: Music }
const abilities = {
  Tank: 'Sweep enemies or shield allies',
  Damage: 'Dash to flank and use Overdrive',
  Support: 'Heal allies with shots and auras',
}
const attacking = computed(() => props.me.team === props.e.attack)
const backdrop = new URL('art/bloomworks.webp', document.baseURI).href
</script>

<template>
  <div class="draft" :style="{ '--scene': 'url(' + backdrop + ')' }">
    <section>
      <div class="mission">
        <div class="location"><Sun /> Bloomworks <i /> Round {{ e.attack + 1 }} of 2</div>
        <h2>{{ attacking ? 'Escort' : 'Stop' }} the <span>Sunseed</span></h2>
        <p>
          {{
            attacking ? 'Stay in the ring to move the cart.' : 'Enter the ring to stop the cart.'
          }}
          <template v-if="e.attack">
            {{ attacking ? 'Beat Red’s' : 'Defend your' }}
            {{ e.first === target ? e.firstTime.toFixed(1) + 's' : e.first.toFixed(1) + ' m' }}.
          </template>
          <template v-else>Switch sides after this run.</template>
        </p>
        <div class="timer">
          <span>Deploying in</span>
          <b :style="{ '--time': (e.setup / (e.attack ? 10 : 12)) * 360 + 'deg' }">{{
            Math.ceil(e.setup)
          }}</b>
        </div>
      </div>
      <div class="choices" role="group" aria-label="Choose class">
        <button
          v-for="(role, i) in roles"
          :key="role"
          :class="role"
          :aria-pressed="me.kit?.role === role"
          @click="$emit('tap', 'Digit' + (i + 1))"
        >
          <component :is="icons[role]" class="watermark" />
          <kbd v-if="!touch">{{ bind(roleKeys[i]) }}</kbd>
          <span v-if="me.kit?.role === role" class="selected"><Check /></span>
          <span class="caption">
            <span class="heading"
              ><component :is="icons[role]" /> {{ role }}
              <small
                ><Heart fill="currentColor" /> {{ maxHealth + shieldLimit(portraits[i]) }} HP</small
              >
            </span>
            <span class="detail">{{ abilities[role] }}</span>
          </span>
        </button>
        <Podium class="portraits-stage" :winners="portraits" selection />
      </div>
      <div class="bottom">
        <div class="squad">
          <b :class="{ blue: me.team === 1 }"><Users /> {{ teams[me.team] }} team</b>
          <span v-for="p in allies" :key="p.id" :class="p.kit!.role" :title="p.kit!.role">
            <component :is="icons[p.kit!.role]" />
            <strong>{{ p.id === me.id ? 'You' : p.name }}</strong>
          </span>
        </div>
        <div class="actions">
          <slot />
          <button v-if="local" class="deploy" @click="$emit('deploy')">
            Deploy <ChevronsRight />
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
<style scoped>
.draft {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: grid;
  place-items: center;
  pointer-events: auto;
  color: white;
  background: #06142a;
  font:
    800 clamp(13px, 1.3vw, 20px)/1.3 'Nunito Sans',
    sans-serif;
  text-shadow: none;
  --gold: #ffda4c;
}
.draft::before {
  content: '';
  position: absolute;
  inset: -5px;
  background:
    linear-gradient(90deg, #03152cef, #0822415c 80%),
    linear-gradient(0deg, #051329 1%, #0b213f44 70%, #07234296),
    var(--scene) center / cover;
  filter: blur(3px);
}
section {
  position: relative;
  width: min(88vw, 145dvh, 1360px);
}
.mission {
  position: relative;
}
.location,
.timer,
.heading,
small,
.bottom,
.squad,
.squad span,
.squad b,
.actions {
  display: flex;
  align-items: center;
}
.location,
.timer,
.squad b {
  font: 700 1em var(--bold);
  text-transform: uppercase;
  gap: 0.72em;
  letter-spacing: 0.12em;
}
.location svg {
  color: var(--gold);
  width: 1.55em;
  height: 1.55em;
}
i {
  height: 0.85em;
  width: 2px;
  transform: skewX(-18deg);
  background: #8eccdc;
}
h2 {
  font: italic 900 min(6.6vw, 10dvh, 100px)/1 var(--bold);
  text-transform: uppercase;
  letter-spacing: -0.018em;
  margin: 0.08em 0 0.11em;
  text-shadow: 0 0.06em #011329;
}
h2 span {
  color: var(--gold);
}
p {
  margin: 0;
  color: #e1f3ff;
}
.timer {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}
.timer b {
  display: grid;
  place-items: center;
  font: italic 900 2.15em var(--bold);
  letter-spacing: 0;
  width: 2.08em;
  aspect-ratio: 1;
  background:
    radial-gradient(closest-side, #0c1e39 88%, transparent 90%),
    conic-gradient(var(--gold) var(--time), #2c4664 var(--time));
  border-radius: 50%;
}
.choices {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 4.7dvh -0.75% 3.8dvh;
  --caption: clamp(74px, min(9.4vw, 14dvh), 134px);
  height: calc(min(27vw, 36dvh, 410px) + var(--caption));
}
.Tank {
  --accent: #70efff;
  --deep: #086598;
}
.Damage {
  --accent: #ff9667;
  --deep: #c13728;
}
.Support {
  --accent: #7cffb6;
  --deep: #02876f;
}
.choices button {
  position: relative;
  margin: 0 2.25%;
  border-radius: 12px;
  overflow: hidden;
  color: white;
  background: radial-gradient(ellipse at 50% 56%, var(--accent), var(--deep) 61%, #0e203b 112%);
  border: 2px solid #b6e0ff7a;
  box-shadow: 0 12px 26px #00132c77;
  transition: border-color 0.15s;
}
.choices button::before,
.choices button::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    118deg,
    transparent 0 15%,
    #ffffff12 15% 23%,
    transparent 23% 28%
  );
}
.choices button::after {
  background: radial-gradient(#07102e66 1.1px, transparent 1.4px) 0 0/6px 6px;
  mask: linear-gradient(25deg, black, transparent 66%);
}
.choices button:hover,
.choices button:active {
  scale: none;
  border-color: white;
  filter: none;
}
.choices button[aria-pressed='true'] {
  border-color: var(--gold);
  box-shadow:
    0 0 0 2px var(--gold),
    0 0 28px #ffcd402e,
    0 12px 24px #00132ca6;
}
.watermark {
  width: 83%;
  height: 83%;
  position: absolute;
  left: 15%;
  top: -8%;
  opacity: 0.14;
  transform: rotate(12deg);
  stroke-width: 1.25;
}
.portraits-stage {
  position: absolute;
  inset: 0 0 var(--caption);
  height: auto;
  background: none;
  border: none;
  pointer-events: none;
}
.portraits-stage :deep(canvas) {
  pointer-events: none;
}
kbd,
.selected {
  position: absolute;
  top: 3%;
  left: 3%;
  z-index: 2;
  display: grid;
  place-items: center;
  min-width: 0;
  padding: 0;
  width: 1.85em;
  height: 1.85em;
  background: #06172fbd;
  border: 1px solid #ffffff85;
  border-radius: 5px;
  font: 700 1em var(--bold);
}
.selected {
  left: auto;
  right: 3%;
  background: var(--gold);
  color: #0a1c37;
  border: none;
  border-radius: 50%;
}
.selected svg {
  stroke-width: 4;
}
.caption {
  position: absolute;
  inset: auto 0 0;
  padding: 0 6%;
  display: grid;
  align-content: center;
  gap: 0.45em;
  text-align: left;
  height: var(--caption);
  background: #081c36;
  z-index: 1;
  box-shadow: 0 -4px 20px #06183252;
}
[aria-pressed='true'] .caption {
  background: linear-gradient(110deg, #ffec86, var(--gold));
  color: #081c36;
}
.heading {
  text-transform: uppercase;
  font: italic 900 min(3.2vw, 5.3dvh, 53px)/1 var(--bold);
  gap: 0.3em;
}
.heading > svg {
  width: 0.82em;
  height: 0.82em;
}
[aria-pressed='false'] .heading > svg,
.squad span svg {
  color: var(--accent);
}
small {
  font: 700 0.5em var(--bold);
  gap: 0.22em;
  margin-left: auto;
}
small svg {
  width: 0.9em;
  height: 0.9em;
}
.detail {
  font-size: 0.91em;
  letter-spacing: -0.015em;
}
[aria-pressed='false'] .detail {
  color: #bcd3ec;
}
.bottom {
  justify-content: space-between;
}
.squad {
  gap: 1.2em;
  min-width: 0;
}
.squad span {
  gap: 0.4em;
  min-width: 0;
}
.squad strong {
  max-width: 7vw;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
  font-size: 0.95em;
}
.squad b {
  white-space: nowrap;
  color: #ff948b;
  gap: 0.45em;
  border-right: 1px solid #accaff63;
  padding-right: 1.2em;
}
.squad b.blue {
  color: #78dbff;
}
.deploy {
  flex: none;
  margin-left: 0.15em;
  border-radius: 7px;
  background: linear-gradient(115deg, #ffe76a 55%, #ffd248 55% 61%, #ffc544 61%);
  color: #081c36;
  box-shadow:
    0 4px #b26015,
    inset 0 2px #fff3a7;
  font: italic 900 min(3vw, 4.6dvh, 45px)/1 var(--bold);
  text-transform: uppercase;
  height: 2em;
  min-width: 7.8em;
}
.actions {
  gap: 0.8em;
}
.deploy svg {
  width: 1em;
  height: 1em;
  stroke-width: 3;
}
@media (max-height: 550px) and (orientation: landscape) {
  section {
    width: min(92vw, 182dvh);
  }
  .choices {
    --caption: 16dvh;
    margin-top: 3dvh;
    margin-bottom: 3dvh;
  }
  .draft {
    font-size: clamp(11px, 3.2dvh, 15px);
  }
  .detail {
    font-size: min(1.61vw, 3dvh);
  }
  .heading {
    font-size: 6.2dvh;
  }
  .squad {
    gap: 0.7em;
  }
}
@media (max-aspect-ratio: 1/1) and (min-width: 641px) {
  .choices {
    height: calc(35vw + var(--caption));
    margin: 4vw -0.75%;
  }
  .squad {
    gap: 0.6em;
  }
  .heading {
    font-size: 3.6vw;
  }
}
@media (max-width: 860px) {
  .squad {
    gap: 0.65em;
  }
  .squad b {
    padding-right: 0.65em;
  }
  .detail {
    font-size: min(1.61vw, 3.1dvh);
  }
  .timer span {
    display: none;
  }
}
@media (max-aspect-ratio: 4/5) and (max-width: 640px) {
  section {
    width: 93vw;
  }
  .choices {
    --caption: 26vw;
    height: calc(44vw + var(--caption));
  }
  .heading {
    font-size: 4.7vw;
    flex-wrap: wrap;
    justify-content: center;
  }
  .heading small {
    width: 100%;
    margin: 0;
    justify-content: center;
    font-size: 0.74em;
  }
  .caption {
    padding: 0 2%;
    text-align: center;
    gap: 1vw;
  }
  .detail {
    font-size: 2.75vw;
  }
  h2 {
    font-size: 8vw;
  }
  .timer {
    top: 0;
    transform: none;
    font-size: 2.5vw;
  }
  .timer span {
    display: none;
  }
  .actions {
    width: 100%;
    justify-content: center;
  }
  .location {
    font-size: 3vw;
  }
  p {
    font-size: 3.2vw;
    margin-top: 0.7em;
  }
  .bottom {
    flex-direction: column;
    gap: 4dvh;
  }
  .squad {
    font-size: 3vw;
  }
  .squad b svg {
    display: none;
  }
  .deploy {
    font-size: 6vw;
    margin: 0;
    width: 60%;
  }
  .squad strong {
    max-width: 10vw;
  }
  .selected,
  kbd {
    font-size: 2.6vw;
  }
}
</style>
