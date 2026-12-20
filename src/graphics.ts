export const profiles = ['Competitive', 'Balanced', 'Ultra', 'Mobile'] as const
export type Profile = (typeof profiles)[number]

export function graphics(profile: Profile, fast: boolean, expansive: boolean, crowded: boolean) {
  const ultra = profile === 'Ultra'
  const mobile = profile === 'Mobile'
  const lean = profile === 'Competitive' || mobile
  const reduced = lean
  return {
    ultra,
    probeDensity: lean ? 0 : ultra ? 4 : 2,
    planarWater: !lean,
    pixels: mobile
      ? 960_000
      : ultra
        ? crowded
          ? 3_200_000
          : 4_150_000
        : reduced
          ? crowded
            ? 820_000
            : expansive
              ? 1_080_000
              : 1_280_000
          : fast
            ? 1_950_000
            : 2_350_000,
    ratio: ultra ? 2 : 1.5,
    reduced,
    shadowSize: lean ? 1024 : crowded ? 2048 : ultra ? 2560 : fast ? 1536 : 2048,
    reflectionWidth: mobile ? 256 : ultra ? 960 : lean ? 384 : fast ? 512 : 640,
    // Leave a frame free between the shadow and reflection passes on a 120 Hz panel.
    shadowHz: lean ? 30 : ultra ? 60 : fast && expansive ? 40 : 60,
    decoration: !lean,
    detail: ultra ? 1.25 : 1,
  }
}

// Keep a pilot's silhouette stable near a boundary, including during aim transitions.
export function distant(distanceSquared: number, range: number, wasDistant: boolean) {
  return distanceSquared > (range * (wasDistant ? 0.88 : 1)) ** 2
}
