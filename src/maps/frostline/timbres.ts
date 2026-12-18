import { randomSequence } from '../../surface'

// The highest partial is well below 12 kHz. Render once at a fixed rate so
// phone and desktop mixers have the same filter cutoffs and noise colour.
const rate = 24_000
const tau = 2 * Math.PI
const { sin, cos, exp } = Math

export function frostlineTimbres(ctx: BaseAudioContext) {
  const rand = randomSequence(517)
  function render(
    duration: number,
    sample: (t: number, bass: number, air: number, ear: number) => number,
    loop = false,
    stereo = false,
  ) {
    const length = Math.round(rate * duration)
    const buffer = ctx.createBuffer(stereo ? 2 : 1, length, rate)
    for (let ear = 0; ear < buffer.numberOfChannels; ear++) {
      const data = buffer.getChannelData(ear)
      let low = 0,
        mid = 0
      // Fold the overlap into the head so even filtered noise loops smoothly.
      const overlap = loop ? rate / 5 : 0
      for (let i = 0; i < length + overlap; i++) {
        const noise = rand() * 2 - 1
        low += (noise - low) * 0.042
        mid += (noise - mid) * 0.34
        const value = sample(i / rate, low, mid - low, ear)
        if (i >= length) {
          const j = i - length
          data[j] = value + ((data[j] - value) * j) / overlap
        } else data[i] = loop ? value : value * Math.min(1, i / 64, (length - 1 - i) / 720)
      }
    }
    return buffer
  }

  const wind = render(
    7,
    (t, bass, air, ear) => {
      const phase = (tau * t) / 7
      const gust = 0.62 + 0.24 * sin(phase * 2 + ear * 0.6) + 0.13 * cos(3 * phase - 1.6 * ear)
      // High tension lines sing as the crosswind picks up.
      const wire = sin(tau * 392 * t + 5 * sin(phase * 4) + ear) * 0.011 * gust ** 4
      return (bass * 0.68 + air * 0.12 * gust) * gust + wire
    },
    true,
    true,
  )
  const pipes = render(
    4,
    (t, bass, air) => {
      const motor = sin(tau * 73 * t) + 0.47 * sin(tau * 146.25 * t) + 0.17 * sin(tau * 366 * t)
      return 0.053 * motor + (bass * 0.46 + air * 0.08) * (0.72 + 0.24 * cos(tau * 5 * t))
    },
    true,
  )
  const coil = render(
    3,
    (t, bass) => {
      const pulse = 0.72 + 0.23 * cos((tau * 2 * t) / 3)
      return (
        0.051 *
          (sin(tau * 147 * t) + 0.66 * sin(tau * 220 * t) + 0.28 * sin(tau * 441 * t)) *
          pulse +
        bass * 0.14
      )
    },
    true,
  )
  const turbine = render(
    2,
    (t, bass, air) => {
      const blades = tau * 18 * t
      return (
        (0.53 * bass + 0.087 * air) * (0.83 + 0.17 * sin(blades)) +
        0.04 * sin(6 * blades + 0.3 * sin(blades))
      )
    },
    true,
  )

  // A breathy glide with a wavering upper partial and a softer second syllable.
  const call = render(2.85, (t, bass) => {
    const arc = sin(t * 2.15)
    const voice = tau * (185 * t - 20 * arc + 6 * sin(4 * t) + 0.09 * sin(t * 24))
    const throat = sin(voice) + 0.38 * sin(2 * voice + 0.42 * sin(t * 4)) + 0.11 * sin(3 * voice)
    const breath = exp(-3.9 * (t - 0.92) ** 2) + 0.55 * exp(-10 * (t - 1.98) ** 2)
    return (0.22 * throat + 0.18 * bass) * breath
  })
  // Ice transmits the higher frequencies of a fracture first.
  const fracture = render(1.95, (t, bass, air) => {
    const bend = tau * (54 * t + 28 * (1 - exp(-11 * t)))
    const ping = sin(bend) * 0.31 + sin(2.72 * bend) * 0.16 + sin(4.5 * bend) * 0.08
    return (
      ping * exp(-4.2 * t) +
      bass * (0.96 + 0.38 * sin(63 * t)) * exp(-1.95 * t) +
      air * 0.42 * exp(-34 * t)
    )
  })
  const shard = render(0.88, (t) => {
    const f = tau * t * 1320
    return (0.24 * sin(f) + 0.123 * sin(f * 1.52) + 0.06 * sin(f * 2.64)) * exp(-7 * t)
  })
  const tread = render(0.27, (t, bass, air) => {
    const scrape = air * (0.51 + 0.27 * cos(240 * t) + 0.19 * cos(578 * t))
    return (scrape + bass * 0.6) * exp(-23 * t) + 0.09 * sin(tau * 313 * t) * exp(-14 * t)
  })
  const launch = render(1.14, (t, bass, air) => {
    const phase = tau * (72 * t + 211 * t * t)
    const rush = (bass * 1.3 + air * 0.29) * exp(-3 * t)
    return (rush + 0.2 * (sin(phase) + sin(phase * 1.51)) * exp(-3.7 * t)) * Math.min(1, 38 * t)
  })
  const discharge = render(1.45, (t, bass) => {
    const phase = tau * (68 * t + 40 * (1 - exp(-6 * t)))
    return (0.34 * sin(phase) + 0.17 * sin(phase * 2.01) + 0.51 * bass) * exp(-3.9 * t)
  })
  return { wind, pipes, coil, turbine, call, fracture, shard, tread, launch, discharge }
}
