<script setup lang="ts">
import { gear, type Weapon } from './equipment'

defineProps<{
  kind: Weapon
  amount: number
  ammo: number
  onTarget: boolean
  kick: number
}>()

const outside = 'M-3000 -3000h6000v6000h-6000Z'
const launcher = 'M-176 -170H176L248 -98V98L176 170H-176L-248 98V-98Z'
</script>

<template>
  <div
    class="optic"
    role="img"
    :aria-label="gear[kind].name + ' scope'"
    :style="{ opacity: amount, color: gear[kind].color }"
  >
    <svg viewBox="-300 -300 600 600" aria-hidden="true">
      <defs>
        <radialGradient id="glass">
          <stop offset="60%" stop-color="#08172c" stop-opacity="0" />
          <stop offset="95%" stop-color="#071527" stop-opacity=".24" />
          <stop offset="100%" stop-color="currentColor" stop-opacity=".21" />
        </radialGradient>
      </defs>

      <!-- The outer assembly settles independently of the center point. -->
      <g
        v-if="kind === 'pistol' || kind === 'sniper'"
        :transform="'scale(' + (1 + (1 - amount) * (kind === 'pistol' ? 0.42 : 0.75)) + ')'"
      >
        <g :transform="kind === 'pistol' ? 'scale(.84)' : 'scale(.88)'">
          <path
            :d="outside + 'M0 -240a240 240 0 1 1 0 480a240 240 0 1 1 0 -480Z'"
            fill-rule="evenodd"
            fill="#020b18"
            :opacity="kind === 'pistol' ? 0.36 : 0.9"
          />
          <circle r="240" fill="url(#glass)" />
          <circle r="244" stroke="#031225" stroke-width="8" />
          <circle r="240" stroke-width="1.5" />
          <circle r="250" opacity=".42" />
          <circle r="245" stroke-width="3" stroke-dasharray="65 319.845" transform="rotate(-7.6)" />
          <g v-if="kind === 'pistol'" :transform="'rotate(' + (1 - amount) * 55 + ')'">
            <g v-for="i in 4" :key="i" :transform="'rotate(' + (45 + i * 90) + ')'">
              <path d="M-50 -255 A260 260 0 0 1 50 -255" stroke-width="3" />
              <path d="M-43 -250 A254 254 0 0 1 43 -250" stroke-dasharray="2 4" stroke-width="5" />
              <path d="M-5 -234H5L0 -227Z" fill="currentColor" />
            </g>
          </g>
          <g v-else>
            <circle r="233" stroke-dasharray="1 9.167" stroke-width="5" opacity=".68" />
            <circle r="230" stroke-dasharray="1.5 38.643" stroke-width="12" />
            <g v-for="i in 4" :key="i" :transform="'rotate(' + i * 90 + ')'">
              <path d="M-9 -258H9L4 -249H-4Z" fill="currentColor" />
              <path d="M-3 -239V-170L0 -148L3 -170V-239" fill="#061827" />
            </g>
          </g>
        </g>
      </g>

      <g v-else-if="kind === 'rocket'" :transform="'scale(' + (1.45 - amount * 0.45) + ')'">
        <path :d="outside + launcher" fill-rule="evenodd" fill="#0b101e" opacity=".65" />
        <path :d="launcher" fill="url(#glass)" stroke-width="2" />
        <path :d="launcher" transform="scale(1.038)" opacity=".55" />
        <g v-for="side in [-1, 1]" :key="side" :transform="'scale(' + side + ' 1)'">
          <path d="M154 -182H180L260 -102V-73M154 182H180L260 102V73" stroke-width="5" />
          <path d="M266 -60V60" stroke-dasharray="2 4" stroke-width="8" />
          <path d="M248 0H120M112 0H106" stroke-dasharray="18 3" />
          <path d="M238 -12L223 0L238 12" stroke-width="3" />
        </g>
      </g>

      <g v-else class="etched">
        <g
          v-for="side in [-1, 1]"
          :key="side"
          :transform="'scale(' + side + ' 1) translate(' + (1 - amount) * 100 + ' 0)'"
        >
          <template v-if="kind === 'pulse'">
            <path d="M45 -124H146L193 -77V47L149 91H121" opacity=".6" />
            <path d="M111 -129H148L198 -79V-47M198 25V49L158 89" stroke-width="3" />
            <path d="M188 -29V27" stroke-width="5" stroke-dasharray="1 6" />
            <path d="M184 0H152L146 -4H120" />
            <path d="M155 -101L172 -84" stroke-width="5" stroke-dasharray="3 3" />
          </template>
          <template v-else-if="kind === 'aurora'">
            <path d="M75 -109 Q175 -94 188 0 Q175 94 75 109" opacity=".58" />
            <path d="M151 -78 Q181 -56 190 -16 M190 16 Q181 56 151 78" stroke-width="3" />
            <path d="M184 -26 Q168 0 184 26 M166 0H120" stroke-width="2" />
            <path d="M167 -39 Q179 0 167 39" stroke-width="5" stroke-dasharray="2 6" />
          </template>
          <template v-else-if="kind === 'meteor'">
            <path d="M64 -112 H158 L208 -62 V62 L158 112 H64" opacity=".6" />
            <path d="M138 -117 H160 L213 -64 V-34 M213 34 V64 L160 117 H138" stroke-width="4" />
            <path d="M205 0H132 M177 -26V26 M182 13H172 M182 -13H172" stroke-width="1.5" />
            <path d="M176 40L153 63H140 M176 60L153 83H140" stroke-width="3" />
          </template>
          <template v-else-if="kind === 'dragon'">
            <path d="M105 -107 Q200 -96 244 0 Q200 96 105 107" opacity=".65" />
            <path d="M198 -54L232 0 198 54 M190 -40L215 0 190 40" stroke-width="3" />
            <path d="M209 0 H134 M194 -7V7 M174 -5V5 M154 -3V3" />
          </template>
          <template v-else>
            <path d="M108 -106 Q231 -93 254 -22M254 22Q231 93 108 106" opacity=".66" />
            <path d="M205 -76Q247 -54 259 -19M259 19Q247 54 205 76" stroke-width="4" />
            <path d="M249 0H168M224 -5V5M205 -5V5M186 -5V5" />
          </template>
        </g>
      </g>

      <g
        class="etched"
        :class="{ tracked: onTarget }"
        :transform="kind === 'sniper' ? 'scale(.88)' : undefined"
      >
        <g v-if="kind === 'sniper'">
          <path d="M-201 0H-10M10 0H201M0 -201V-10M0 10V201" />
          <g v-for="i in 4" :key="i" :transform="'rotate(' + i * 90 + ')'">
            <path d="M-3 20H3M-6 40H6M-3 60H3M-8 80H8M-3 100H3M-10 120H10" />
            <path d="M0 13V6" stroke-width="1.8" />
          </g>
          <path d="M-24 40H-18M18 40H24M-40 80H-34M34 80H40M-56 120H-50M50 120H56" />
        </g>
        <g v-else-if="kind === 'pistol'">
          <g v-for="i in 4" :key="i" :transform="'rotate(' + 90 * i + ')'">
            <path d="M0 -202V-147M0 -138V-130M0 -123V-120M0 -37V-9" />
            <path d="M-4 -189L0 -178L4 -189Z" fill="currentColor" />
            <path
              d="M-8 -14A16 16 0 0 1 8 -14"
              stroke-width="2"
              :transform="'scale(' + (1 + kick * 0.35) + ')'"
            />
          </g>
        </g>
        <g v-else-if="kind === 'pulse'" :transform="'scale(' + (1 + kick * 0.28) + ')'">
          <path d="M-9 -15H-15L-20 -10V10L-15 15H-9M9 -15H15L20 -10V10L15 15H9" stroke-width="2" />
          <path d="M-33 0H-12M12 0H33M-5 9L0 5L5 9" />
        </g>
        <g v-else-if="kind === 'shotgun'" :transform="'scale(' + (1 + kick * 0.5) + ')'">
          <path d="M-25 -26A36 36 0 0 0 -25 26M25 -26A36 36 0 0 1 25 26" stroke-width="3" />
          <path d="M-17 -24A29 29 0 0 0 -17 24M17 -24A29 29 0 0 1 17 24M-48 0H-22M22 0H48" />
          <circle r="13" stroke-dasharray="2 8.21" stroke-width="2" />
        </g>
        <g v-else-if="kind === 'rocket'">
          <g v-for="i in 4" :key="i" :transform="'rotate(' + i * 90 + ')'">
            <path
              d="M21 -44H44V-21"
              stroke-width="3"
              :transform="'scale(' + (1 + kick * 0.48 + (1 - amount) * 1.8) + ')'"
            />
            <path d="M-7 -20L0 -13L7 -20" stroke-width="2" />
          </g>
        </g>
        <circle :r="kind === 'sniper' ? 1.4 : 2" fill="currentColor" />
      </g>

      <g
        :transform="
          'translate(0 ' +
          (kind === 'sniper' ? -140 : kind === 'pistol' ? -136 : kind === 'rocket' ? -128 : -82) +
          ')'
        "
      >
        <path
          d="M-114 -10H-69L-61 0L-69 10H-114Z M114 -10H69L61 0L69 10H114Z"
          fill="#031526"
          fill-opacity=".85"
          stroke-width=".8"
        />
        <text x="-89" y="5" fill="currentColor">{{ gear[kind].zoom }}×</text>
        <text x="89" y="5" :fill="ammo ? 'currentColor' : '#ff674b'">
          {{ String(ammo).padStart(2, '0') }}
        </text>
        <path
          v-for="i in gear[kind].size"
          :key="i"
          :d="
            'M' +
            (69 + ((i - 1) * 45) / gear[kind].size) +
            ' 14h' +
            (45 / gear[kind].size - Math.min(0.9, 9 / gear[kind].size))
          "
          stroke-width="3"
          :opacity="i <= ammo ? 1 : 0.2"
        />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.optic {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  will-change: opacity;
  background: radial-gradient(ellipse, transparent 39%, #02142745 70%, #010715ab);
}
.optic svg {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  width: min(100dvh, 105vw);
  height: auto;
  overflow: visible;
  fill: none;
  stroke: currentColor;
}
.etched {
  filter: drop-shadow(0 1px 1px #021023);
}
.tracked {
  color: #ff613e;
}
text {
  text-anchor: middle;
  stroke: none;
  font:
    bold 14px ui-monospace,
    monospace;
  letter-spacing: 0.5px;
}
</style>
