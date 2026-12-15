// The same sixteen counts drive the steps and this original electro loop.
export const beat = 60 / 128
export const phrase = 16 * beat

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

export function heartbeatTrack(rate: number) {
  const pcm = new Float32Array(Math.round(phrase * rate))
  const { sin, exp, PI } = Math
  const roots = [41, 37, 44, 39]
  const lead = [
    72, 0, 0, 68, 0, 72, 75, 0, 73, 0, 0, 68, 0, 65, 68, 0, 72, 0, 0, 75, 0, 80, 79, 0, 75, 0, 70,
    0, 67, 68, 70, 0,
  ]
  let seed = 155
  for (let step = 0; step < 32; step++) {
    const start = Math.round((step * rate * beat) / 2)
    const end = Math.round(((step + 1) * rate * beat) / 2)
    const bass = hz(roots[Math.floor(step / 8)] + (step % 8 === 6 ? 12 : 0))
    const melody = hz(lead[step])
    let previous = 0
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate
      const angle = 2 * PI * t
      seed = (seed * 16_807) % 2_147_483_647
      const noise = seed / 1_073_741_824 - 1
      const hat = (noise - previous) * exp(-t * (step % 2 ? 31 : 95)) * 0.081
      previous = noise
      const kick = step % 2 ? 0 : 0.6 * exp(-18 * t) * sin(angle * 51 + 10 * (1 - exp(-65 * t)))
      const clap = step % 4 === 2 ? 0.23 * noise * exp(-24 * t) * (1 + 0.5 * sin(440 * t)) : 0
      const low =
        (step % 2 ? 0.31 : 0.17) * exp(-6 * t) * (sin(angle * bass) + 0.32 * sin(angle * bass * 2))
      const high = lead[step]
        ? 0.17 * exp(-10 * t) * sin(angle * melody + 1.4 * exp(-23 * t) * sin(angle * melody * 2))
        : 0
      const fade = Math.min(1, t * 800, ((end - i) / rate) * 100)
      pcm[i] = Math.tanh((kick + clap + low + high + hat) * fade)
    }
  }
  return pcm
}
