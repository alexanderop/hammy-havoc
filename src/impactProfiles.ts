import type { Shot } from './arena'

export type SurfaceKind = 'metal' | 'wood' | 'glass' | 'stone' | 'sand'

// Presentation only. Surfaces come from the delivered endpoint, never from a
// displayed pose, so every client shows the same material for the same shot.
export type ImpactProfile = {
  tint: number
  chip: number
  dust: number
  dustSize: number
  // Share of the burst drawn as hot sparks. The rest are lit chips.
  sparks: number
  count: number
  speed: number
  lift: number
  spread: number
  glint: boolean
  glow: number
  // Ground decal tint. Glass never reaches the ground classification.
  mark: number
  pitch: number
  stretch: number
}

export const impactProfiles: Readonly<Record<SurfaceKind, Readonly<ImpactProfile>>> = {
  metal: {
    tint: 0xffbf57,
    chip: 0x9ea3ad,
    dust: 0,
    dustSize: 0,
    sparks: 0.85,
    count: 1.35,
    speed: 1.4,
    lift: 0.6,
    spread: 1,
    glint: true,
    glow: 0.8,
    mark: 0x34303a,
    pitch: 1.26,
    stretch: 1,
  },
  wood: {
    tint: 0xffcd79,
    chip: 0xc98a4a,
    dust: 0xc07639,
    dustSize: 0.72,
    sparks: 0.12,
    count: 1,
    speed: 0.72,
    lift: 1.5,
    spread: 1,
    glint: false,
    glow: 0.55,
    mark: 0x5a3820,
    pitch: 0.8,
    stretch: 2.4,
  },
  glass: {
    tint: 0xaafaff,
    chip: 0xd4fbff,
    dust: 0x9eefff,
    dustSize: 0.5,
    sparks: 0.35,
    count: 1.25,
    speed: 0.95,
    lift: 1.1,
    spread: 1.2,
    glint: true,
    glow: 0.9,
    mark: 0x9eefff,
    pitch: 1.52,
    stretch: 1.7,
  },
  stone: {
    tint: 0xd4d7e1,
    chip: 0xa9a7b0,
    dust: 0xa6a5ab,
    dustSize: 0.72,
    sparks: 0.3,
    count: 1,
    speed: 0.78,
    lift: 1.2,
    spread: 1,
    glint: false,
    glow: 0.7,
    mark: 0x45434c,
    pitch: 0.94,
    stretch: 1,
  },
  sand: {
    tint: 0xffd18d,
    chip: 0xe3b170,
    dust: 0xeeba76,
    dustSize: 1.25,
    sparks: 0.06,
    count: 1.15,
    speed: 0.58,
    lift: 2.6,
    spread: 0.5,
    glint: false,
    glow: 0.45,
    mark: 0xa47a4c,
    pitch: 0.7,
    stretch: 0.7,
  },
}

export type MuzzleProfile = {
  flare: number
  life: number
  smoke: number
  ring: boolean
}

const plainMuzzle: MuzzleProfile = { flare: 1, life: 1, smoke: 0, ring: false }
const muzzles: Partial<Record<Shot['kind'], MuzzleProfile>> = {
  sniper: { flare: 1.35, life: 1.3, smoke: 0.34, ring: true },
  shotgun: { flare: 1.5, life: 1.1, smoke: 0.28, ring: true },
  rocket: { flare: 1.2, life: 1.2, smoke: 0.5, ring: true },
  pistol: { flare: 0.8, life: 0.9, smoke: 0, ring: false },
  striker: { flare: 0.95, life: 1, smoke: 0.12, ring: false },
}
export const muzzleProfile = (kind: Shot['kind']) => muzzles[kind] ?? plainMuzzle

// First-person smoke starts half a metre from the eye. Keep it thin enough
// that the reticle and target stay readable during sustained fire.
export const viewSmoke = 0.34
