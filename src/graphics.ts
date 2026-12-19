export const profiles = ['Competitive', 'Balanced', 'Ultra'] as const
export type Profile = (typeof profiles)[number]

export function graphics(profile: Profile, fast: boolean, expansive: boolean, crowded: boolean) {
  const ultra = profile === 'Ultra'
  const lean = profile === 'Competitive'
  const reduced = lean || (fast && !ultra)
  return {
    pixels: ultra
      ? 4_150_000
      : reduced
        ? crowded
          ? 820_000
          : expansive
            ? 1_080_000
            : 1_280_000
        : 2_350_000,
    ratio: ultra ? 2 : 1.5,
    reduced,
    shadowSize: crowded ? 2048 : ultra ? 2560 : lean ? 1024 : fast ? 1536 : 2048,
    reflectionWidth: ultra ? 960 : lean ? 384 : fast ? 512 : 640,
    // Leave a frame free between the shadow and reflection passes on a 120 Hz panel.
    shadowHz: lean ? 30 : ultra ? 90 : fast && expansive ? 40 : 60,
    decoration: !lean,
    detail: ultra ? 1.25 : 1,
  }
}

// Keep a pilot's silhouette stable near a boundary, including during aim transitions.
export function distant(distanceSquared: number, range: number, wasDistant: boolean) {
  return distanceSquared > (range * (wasDistant ? 0.88 : 1)) ** 2
}
