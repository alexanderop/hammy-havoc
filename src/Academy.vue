<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Flag,
  Footprints,
  Medal,
  Orbit,
  PawPrint,
  Plane,
  Play,
  Radar,
  Scan,
  Shield,
  Swords,
  Trophy,
  Truck,
  Bot,
} from '@lucide/vue'
import { earnedKey, type Mission } from './academy'
import RangerBadge from './RangerBadge.vue'
import { maps, rangerLook } from './catalog'
import { gear, weapons, type Weapon } from './equipment'
const props = defineProps<{ missions: readonly Mission[] }>()
defineEmits<{ train: [mission: Mission]; play: [] }>()
const guide = ref(false)
const icons = {
  splash: Footprints,
  duel: Shield,
  kit: Swords,
  zone: Scan,
  flags: Flag,
  buggy: Truck,
  skimmer: Radar,
  plane: Plane,
  mech: Bot,
  crab: PawPrint,
  invasion: Orbit,
  final: Trophy,
}
const earned = new Set(props.missions.filter((m) => localStorage.getItem(earnedKey(m)) === 'yes'))
const next = computed(() => props.missions.find((m) => !earned.has(m)))
const gearTips: Record<Weapon, string> = {
  arc: 'Track all three pulses. Shock enemies through nearby gear.',
  thorn: 'Lead your target and aim high at range. Follow a hit with a heavy melee.',
  striker: 'Tap once per three-round burst. Follow the helmet through the last round.',
  pulse: 'Hold fire for a steady stream. The blue bar on your rival is their shield.',
  pistol: 'One shot per tap. Give it a moment between taps.',
  shotgun: 'Get close so more of the spread connects.',
  sniper: 'Zoom to 4× or 8× and aim for the helmet.',
  rocket: 'Bursts on impact. Leave room to avoid your own splash.',
  bloom: 'Wait for orange brackets. Land eight crystals quickly for a burst.',
  flux: 'Hold until the ring fills, then release to strip shields or stall a vehicle.',
  aurora: 'Hold for faster blue pulses. Pause before the heat ring fills to avoid a long vent.',
  meteor: 'Lob green orbs over cover. They can skip once off nearby scenery before bursting.',
  dragon: 'Sweep a short plume across a doorway. The embers linger after you let go.',
  sword: 'When brackets turn orange, fire to lunge. Only hits spend a charge.',
}
</script>
<template>
  <section class="academy" aria-label="Ranger Academy">
    <div class="brief">
      <RangerBadge :skin="rangerLook(4, 5)" />
      <div>
        <span class="kicker">Coach Sunny’s tutorial</span>
        <h2>Ranger Academy</h2>
      </div>
      <button class="book" :aria-pressed="guide" @click="guide = !guide">
        <ArrowLeft v-if="guide" /><BookOpen v-else />{{ guide ? 'Missions' : 'Field guide' }}
      </button>
    </div>
    <div class="sheet panel">
      <template v-if="!guide">
        <div class="intro">
          <div>
            <strong><Medal />{{ earned.size }} / {{ missions.length }} patches</strong>
            <p>
              {{
                next
                  ? 'Pick any mission. No timer, unlimited tries. Your match stats stay put.'
                  : 'Every patch is yours, Ranger! Replay any mission or head into a match.'
              }}
            </p>
          </div>
          <button v-if="next" class="cta" @click="$emit('train', next)">
            <Play fill="currentColor" />{{ earned.size ? 'Continue' : 'Start tutorial' }}
          </button>
          <button v-else class="cta" @click="$emit('play')">Back to Play <ArrowRight /></button>
        </div>
        <div class="missions">
          <button
            v-for="(mission, i) in missions"
            :key="mission.id"
            class="mission"
            :class="{ earned: earned.has(mission), upcoming: mission === next }"
            @click="$emit('train', mission)"
          >
            <span class="patch"><component :is="icons[mission.id]" /></span>
            <span>
              <small>{{ String(i + 1).padStart(2, '0') }} · {{ maps[mission.map] }}</small>
              <b>{{ mission.title }}</b>
              <span>{{ mission.skill }}</span>
            </span>
            <Check v-if="earned.has(mission)" aria-label="Completed" /><ArrowRight v-else />
          </button>
        </div>
      </template>
      <article v-else>
        <h3>From the lobby to the arena</h3>
        <p>
          Pick your paint and helmet in Locker. Try the animations or inspect Gear. Your look stays
          on this device. Settings changes your name, sensitivity, music and announcer.
        </p>
        <p>
          On Play, choose a map and mode. More players make a larger map. Start with two players and
          Easy bots. On a room server, choose Online to create a room and share its code. Friends
          can join by code and bots fill empty slots.
        </p>
        <p>
          Click the arena to capture the mouse. Drag or use arrows if capture is unavailable. On
          touch, steer with the left stick and swipe the view. Pause with Esc or the pause icon.
          Online matches continue while paused. Hold Tab on desktop for scores.
        </p>
        <h3>Read the arena</h3>
        <p>
          The tracker faces where you look. Its white tick is north. Red dots show moving or firing
          rivals within 24 m. Arrows mark height, mint squares mark teammates, and diamonds mark
          rides or gear. Stand still on foot to disappear from enemy trackers.
        </p>
        <p>
          An orange crosshair means you’re lined up. An X confirms a hit. Watch red arcs for
          incoming hits. Chain KOs less than five seconds apart to hear the announcer build up to
          Total Havoc.
        </p>
        <h3>Gear locker</h3>
        <p v-for="kind in weapons" :key="kind">
          <strong :style="{ color: gear[kind].color }">{{ gear[kind].name }}</strong> ·
          {{ gearTips[kind] }}
        </p>
        <h3>Maps & shortcuts</h3>
        <p>
          In Hamster Heaven, climb the stairs for an express tube ride. Watch the clear tubes from
          below to intercept a rival at the exit. In Canopy, take the mushrooms to the treetops or
          slip through the waterfall. In Overdrive, drive the figure eight across the high bridge
          and back under it, or try the jump ramps in the infield.
        </p>
        <p>
          Splash Club has gold springboards and no vehicles. Take stairs for high ground in Skyfall
          Isles, Ember Canyon or Neon Heights. Cross the shallows in Tidebreak Cove. In Switchyard,
          flank through the outer lanes. Open Map workshop from the map picker to test your own
          layout.
        </p>
        <p>
          In Sunspire, take the gold launch pads or turquoise portals on foot. Use a bridge console
          to raise a temporary barrier. Stay outside pink egg rings near Major Chomp, follow supply
          drops and use Pause → Waypoint to explore. A saucer’s mint circle means drive away!
        </p>
        <h3>Mission notes</h3>
        <p v-for="mission in missions" :key="mission.id">
          <strong>{{ mission.skill }}</strong> · {{ mission.tip }}
        </p>
      </article>
    </div>
  </section>
</template>
<style scoped>
.academy {
  position: absolute;
  inset: max(14dvh, 155rem) 0 0;
  overflow: auto;
  padding: 8px max(5%, (100% - 1120px)/2) 32px;
  background: linear-gradient(transparent, #022139a8 40%, #041529ed);
  font:
    800 clamp(13px, 1.05vw, 17px)/1.35 'Nunito Sans',
    sans-serif;
}
.brief,
.intro,
.mission,
.intro strong {
  display: flex;
  align-items: center;
  gap: 0.8em;
}
.brief {
  margin: 0 0 1em;
  text-shadow: 0 3px 4px #06213a;
}
.brief .ranger-badge {
  width: 5.7em;
  height: auto;
  transform: rotate(-9deg);
  filter: drop-shadow(0 5px 0 #03153180);
}
.kicker,
.mission small {
  display: block;
  font: 700 1em var(--bold);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ice);
}
.kicker {
  color: #ffea71;
  font-size: 1.15em;
}
.brief h2 {
  font: italic 900 clamp(32px, 4vw, 62px)/1 var(--bold);
  text-transform: uppercase;
  margin: 0;
  color: white;
}
.book {
  margin-left: auto;
  background: #03162ce6;
  border: 1px solid #96e5ff78;
  padding: 0.7em 1em;
  border-radius: 8px;
  white-space: nowrap;
}
.book svg {
  color: var(--ice);
}
.sheet {
  padding: clamp(14px, 2vw, 28px);
}
.intro {
  justify-content: space-between;
  margin-bottom: 1.3em;
}
.intro strong {
  font: 700 1.55em var(--bold);
  color: #ffe369;
  gap: 0.3em;
  text-transform: uppercase;
}
.intro p {
  margin: 0.3em 0 0;
  color: #d5e6f4;
}
.intro .cta {
  width: auto;
  padding: 0 1em;
  height: 2.1em;
  font-size: 1.65em;
  white-space: nowrap;
}
.missions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.8em;
}
.mission {
  background: linear-gradient(115deg, #124462, #0c283f);
  border: 1px solid #84dafa45;
  box-shadow:
    inset 0 2px #ffffff12,
    0 3px #011321;
  padding: clamp(10px, min(2.2dvh, 1.45vw), 22px) 1em;
  border-radius: 9px;
  justify-content: start;
  text-align: left;
  color: #c7e2f5;
}
.mission b {
  display: block;
  color: white;
  font: 700 1.5em/1.1 var(--bold);
  margin: 0.1em 0;
}
.mission small {
  font-size: 0.88em;
}
.mission > svg {
  margin-left: auto;
  width: 1em;
}
.mission:hover,
.mission.upcoming {
  border-color: #ffdc56;
  background: linear-gradient(110deg, #275975, #0c324a);
}
.patch {
  display: grid;
  place-items: center;
  flex: none;
  width: 3.3em;
  aspect-ratio: 1;
  clip-path: polygon(50% 0, 95% 22%, 95% 75%, 50% 100%, 5% 75%, 5% 22%);
  background: linear-gradient(#87faff, #1caacf);
  color: #092643;
}
.mission:nth-child(n + 4) .patch {
  background: linear-gradient(#ffbd9b, #ff7c68);
}
.mission:nth-child(n + 7) .patch {
  background: linear-gradient(#e4cbff, #a282ff);
}
.mission:nth-child(n + 10) .patch {
  background: linear-gradient(#a8ffcb, #35dcaf);
}
.patch svg {
  width: 1.75em;
  height: 1.75em;
}
.missions .mission.earned .patch,
.missions .mission.upcoming .patch {
  background: linear-gradient(#fff793, #f5ab26);
}
.earned > svg {
  color: #81ffd1;
}
article {
  max-width: 76ch;
  margin: auto;
  font-size: 1.08em;
  line-height: 1.55;
  color: #e4edff;
}
article h3 {
  font: 700 1.5em var(--bold);
  color: var(--yellow);
  margin: 1em 0 0.4em;
}
article h3:first-child {
  margin-top: 0;
}
article strong {
  color: var(--ice);
}
article p {
  margin: 0.55em 0;
}
@media (max-width: 980px) {
  .missions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .academy {
    inset: max(10dvh, 110rem) 0 0;
    padding-inline: 4%;
  }
  .brief {
    gap: 0.6em;
  }
  .brief .ranger-badge {
    width: 3.4em;
  }
  .brief h2 {
    font-size: clamp(21px, 6.6vw, 32px);
  }
  .kicker {
    font-size: 0.92em;
  }
  .book {
    padding: 0.6em;
  }
  .book svg {
    display: none;
  }
  .missions {
    grid-template-columns: 1fr;
  }
  .intro {
    align-items: stretch;
    flex-direction: column;
  }
  .mission {
    padding: 1em;
  }
}
</style>
