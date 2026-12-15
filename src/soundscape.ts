// Attack, body, ringing partial and diffuse tail. Samples are rendered once and
// replayed at slightly different rates to keep automatic bursts from phasing.
const profiles = {
  skitter: [315, 1780, 0.093, 0.36, 0.19],
  wraith: [224, 920, 0.19, 0.56, 0.11],
  titan: [73, 490, 0.32, 0.88, 0.52],
  rocket: [68, 420, 0.32, 0.79, 1],
  buggy: [110, 703, 0.074, 0.31, 0.83],
  plane: [165, 1160, 0.115, 0.38, 0.32],
  skimmer: [183, 1320, 0.12, 0.38, 0.32],
  pulse: [142, 980, 0.085, 0.34, 0.58],
  pistol: [195, 1640, 0.068, 0.29, 0.42],
  shotgun: [88, 350, 0.155, 0.65, 0.88],
  sniper: [106, 2150, 0.18, 0.86, 0.73],
  pop: [54, 158, 0.32, 1.15, 0.95],
  jelly: [72, 742, 0.29, 1.05, 0.72],
  melee: [104, 0, 0.082, 0.32, 0.48],
  bloom: [385, 1830, 0.054, 0.21, 0.14],
  blossom: [84, 1050, 0.28, 0.91, 0.68],
  flux: [285, 1330, 0.07, 0.31, 0.17],
  discharge: [99, 625, 0.19, 0.58, 0.39],
  sword: [198, 764, 0.16, 0.43, 0.22],
  shield: [294, 2190, 0.078, 0.38, 0.68],
  hit: [440, 1270, 0.025, 0.098, 0.52],
  crack: [214, 2650, 0.124, 0.47, 0.77],
  latch: [310, 1880, 0.028, 0.14, 0.9],
  step: [93, 0, 0.035, 0.22, 0.82],
  splash: [119, 0, 0.074, 0.36, 1],
  boost: [78, 290, 0.21, 0.5, 0.76],
  impact: [175, 740, 0.05, 0.26, 0.79],
} as const
export type Cue = keyof typeof profiles
// SAFETY: profiles is a private literal whose own enumerable keys are exactly the cue names.
export const cues = Object.keys(profiles) as readonly Cue[]

export function renderCue(cue: Cue, rate: number) {
  const [base, ring, decay, duration, grit] = profiles[cue]
  const out = new Float32Array(Math.ceil(rate * duration))
  const sweep =
    cue === 'skitter' ||
    cue === 'wraith' ||
    cue === 'titan' ||
    cue === 'rocket' ||
    cue === 'discharge' ||
    cue === 'sword' ||
    cue === 'boost'
  const glass =
    cue === 'bloom' || cue === 'blossom' || cue === 'crack' || cue === 'shield' || cue === 'jelly'
  const hollow = cue === 'splash' || cue === 'step' || cue === 'boost'
  let seed = 381,
    low = 0,
    mid = 0,
    previous = 0
  const rad = 2 * Math.PI
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    const noise = seed / 2_147_483_648 - 1
    low += 0.032 * (noise - low)
    mid += 0.36 * (noise - mid)
    const attack = Math.min(1, t / (sweep ? 0.043 : 0.0012))
    const body = Math.sin(rad * base * (0.68 * t + 0.033 * (1 - Math.exp(-t * 82))))
    const whine = ring
      ? Math.sin(
          rad *
            ring *
            ((sweep ? 0.48 : 1) * t + (sweep ? 1.5 * t * t : 0.009 * (1 - Math.exp(-t * 111)))),
        )
      : 0
    const pop = (noise - previous) * Math.exp(-t * 119)
    const air = hollow ? mid * 0.51 : (mid - low) * 0.86 + pop * 0.52
    const gritTail = (low * 3 + mid * 0.28) * Math.exp((-t * 4.9) / duration)
    const shards = glass ? Math.sin(rad * ring * t * 1.41 + 4 * mid) * Math.cos(311 * t) * 0.35 : 0
    const snap = Math.exp((-t * 2.7) / decay)
    const value =
      (body * 0.52 + whine * (sweep ? 0.32 : 0.17) + air * grit * 1.4) * snap +
      (gritTail * grit + shards * Math.exp((-t * 6) / duration)) * (sweep ? 1 : 0.47)
    out[i] = Math.tanh(1.68 * value) * attack * Math.min(1, (out.length - i) / (rate * 0.012))
    previous = noise
  }
  return out
}

export function spatialMix(dx: number, dz: number, yaw: number, threat: boolean) {
  const distance = Math.hypot(dx, dz)
  const pan = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(1, distance)
  const gain = 1 / (1 + (distance / 15) ** 2)
  return { pan: pan * 0.88, volume: threat ? 0.31 + gain * 0.22 : gain * 0.32 }
}
