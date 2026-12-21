// Lightning follows the drawing clock, so light, bolt and thunder stay together.
const spacing = 14
const noise = (n: number) => {
  const v = Math.sin(n * 91.7) * 4375.5
  return v - Math.floor(v)
}
export const thunderDelay = 1.1

export function strike(time: number) {
  const slot = Math.floor(time / spacing)
  const age = time - slot * spacing - 3 - noise(slot) * 7
  return { age, bolt: Math.floor(noise(slot + 40) * 3) }
}

/** One soft swell and a single weaker return. Never a strobe. */
export function flash(age: number) {
  if (age < 0 || age > 1.4) return 0
  const rise = Math.min(1, age / 0.07)
  return rise * (Math.exp(-age * 5) + 0.4 * Math.exp(-(((age - 0.42) / 0.16) ** 2)))
}
