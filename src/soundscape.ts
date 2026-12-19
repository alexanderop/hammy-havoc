// Attack, body, ringing partial and diffuse tail. Samples are rendered once and
// replayed at slightly different rates to keep automatic bursts from phasing.
const profiles = {
  rocket: [68, 420, 0.32, 0.79, 1],
  mech: [59, 485, 0.22, 0.72, 0.68],
  buggy: [110, 703, 0.074, 0.31, 0.83],
  plane: [165, 1160, 0.115, 0.38, 0.32],
  skimmer: [183, 1320, 0.12, 0.38, 0.32],
  arc: [325, 2250, 0.083, 0.45, 0.28],
  thorn: [86, 740, 0.16, 0.55, 0.93],
  striker: [109, 1530, 0.064, 0.31, 0.84],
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
  aurora: [244, 896, 0.115, 0.28, 0.085],
  meteor: [72, 383, 0.255, 0.58, 0.38],
  rebound: [341, 1240, 0.083, 0.26, 0.16],
  meteorBurst: [48, 710, 0.31, 1.08, 0.86],
  dragon: [84, 0, 0.165, 0.24, 1],
  vent: [124, 545, 0.27, 0.91, 0.64],
  discharge: [99, 625, 0.19, 0.58, 0.39],
  sword: [198, 764, 0.16, 0.43, 0.22],
  shield: [294, 2190, 0.078, 0.38, 0.68],
  hit: [440, 1270, 0.025, 0.098, 0.52],
  crack: [214, 2650, 0.124, 0.47, 0.77],
  latch: [310, 1880, 0.028, 0.14, 0.9],
  flyby: [390, 3100, 0.036, 0.14, 1],
  stone: [116, 512, 0.043, 0.23, 0.86],
  metal: [147, 895, 0.049, 0.28, 0.63],
  sand: [81, 0, 0.062, 0.23, 1.26],
  grass: [73, 0, 0.091, 0.26, 0.87],
  armor: [305, 2350, 0.035, 0.16, 0.79],
  bolt: [205, 1780, 0.052, 0.21, 0.95],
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
    cue === 'mech' || cue === 'rocket' || cue === 'discharge' || cue === 'sword' || cue === 'boost'
  const glass =
    cue === 'bloom' || cue === 'blossom' || cue === 'crack' || cue === 'shield' || cue === 'jelly'
  const hollow = cue === 'splash' || cue === 'step' || cue === 'boost'
  // The return stroke belongs to the sample, so a busy burst doesn't need
  // extra audio nodes or a timer for every bolt closing.
  const cycle =
    cue === 'pulse' || cue === 'striker'
      ? 0.054
      : cue === 'pistol'
        ? 0.078
        : cue === 'shotgun'
          ? 0.182
          : cue === 'sniper'
            ? 0.238
            : 0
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
    let value =
      (body * 0.52 + whine * (sweep ? 0.32 : 0.17) + air * grit * 1.4) * snap +
      (gritTail * grit + shards * Math.exp((-t * 6) / duration)) * (sweep ? 1 : 0.47)
    if (cue === 'flyby') {
      value =
        (Math.sin(rad * (2200 * t - 5800 * t * t)) * 0.28 + 0.9 * mid + 0.13 * noise) *
        Math.exp(-((t - 0.032) ** 2) / 0.00057)
    } else if (cue === 'sand' || cue === 'grass') {
      const grit = cue === 'sand' ? mid - low : noise - mid
      value =
        body * 0.37 * snap + (0.5 + 0.45 * Math.sin(t * 143)) * grit * Math.exp(-t * 18) * 0.63
    } else if (cue === 'metal' || cue === 'armor' || cue === 'bolt') {
      const clack = Math.max(0, t - 0.052)
      value += Math.sin(rad * ring * 0.72 * clack) * Math.exp(-clack * 39) * 0.22
    }
    if (cycle) {
      const bass = Math.sin(rad * base * (0.46 * t + 0.007 * (1 - Math.exp(-t * 94))))
      const pressure =
        (bass * 0.34 + low * 1.1) * Math.min(1, t * 155) * Math.exp((-1.85 * t) / decay)
      const close = Math.max(0, t - cycle)
      const click = Math.min(1, close * 1800) * Math.exp(-close * 96)
      value += pressure + click * ((noise - mid) * 0.29 + Math.sin(rad * close * base * 5.2) * 0.21)
    } else if (cue === 'aurora' || cue === 'meteor' || cue === 'rebound') {
      // The blue pulse chirps down, while the much heavier pod rings upward.
      const pitch =
        cue === 'meteor' ? 0.4 * t + 0.87 * t * t : 0.48 * t + 0.02 * (1 - Math.exp(-74 * t))
      const cavity = Math.sin(rad * pitch * ring + 1.5 * body)
      value += 0.42 * cavity * Math.exp((-t * 1.8) / decay)
    } else if (cue === 'pop' || cue === 'jelly') {
      // The pressure wave follows the crack. A few chips ring through the falling rumble.
      const thump = Math.max(0, t - 0.017)
      const wave = Math.sin(rad * base * (0.84 * thump + 0.035 * (1 - Math.exp(-32 * thump))))
      const rumble = (wave * 0.45 + low * 3.2) * Math.min(1, thump * 85) * Math.exp(-thump * 5.9)
      const scatter = Math.max(0, Math.sin(123 * t) * Math.sin(181 * t) - 0.64)
      const tail = (noise - mid) * scatter * Math.exp(-t * 3.7)
      value += rumble + tail * 0.9
      if (cue === 'jelly') {
        const arc = Math.sin(rad * ring * (0.28 * t + 0.13 * (1 - Math.exp(-7 * t))) + 2 * whine)
        value += arc * t * 2.8 * Math.exp(-t * 6.4)
      }
    } else if (cue === 'meteorBurst') {
      value += (low * 2.8 + mid * 0.22) * Math.exp(-t * 4.7) + whine * Math.exp(-t * 15) * 0.16
    } else if (cue === 'dragon') {
      // Successive plumes overlap. Give them a soft attack so they blend into one roar.
      const breath = Math.min(1, t / 0.031) * Math.exp(-t * 9)
      value = (low * 3.9 + mid * 0.37 + body * 0.14) * breath
    } else if (cue === 'vent') {
      const pressure = Math.exp(-t * 4.3)
      const valve = Math.sin(rad * ring * (0.32 * t + 0.073 * (1 - Math.exp(-12 * t))))
      value = ((noise - low) * 0.56 + valve * 0.16 + mid * 0.38) * pressure
    }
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
