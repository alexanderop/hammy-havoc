import type { ModelName } from '../detail'
import type { Biped } from './alien'

// Joints in arena units. They match the root pivots in art/Aliens.blend.
export type Build = {
  name: 'Squeaker' | 'Alpha' | 'Bulwark' | 'Crusher' | 'Stalker'
  gun?: ModelName
  /** Left and right. The Crusher carries a different weapon on each. */
  forearms: [ModelName, ModelName]
  /** From the gun's pivot to the middle of its grip. */
  grip: [number, number, number]
  color: string
  /** Laid over the colours of the model. */
  tint?: string
  hips: number
  /** Height and rearward offset from the hips. */
  head: [number, number]
  neck?: { length: number; model: number }
  headScale: number
  jaw: [number, number]
  /** The throat sac, on the jaw or the chest. */
  sac?: [number, number]
  shoulder: [number, number]
  arm: number
  leg: number
  /** Length the thigh and shin meshes were modelled at. */
  bone: number
  hip: number
  ankle: number
  /** A raised heel makes a third leg joint. */
  hock?: { length: number; slope: number }
  /** Half the resting width between the feet. */
  width: number
  split: number
  toes: number
  bow: number
  /** Response in Hz and damping ratio. Below one overshoots. */
  spring: [number, number]
  girth: number
  /** Shove from a footfall, and how much the body squashes under it. */
  weight: number
  squash: number
  /** Middle of the body while curled up in a roll. */
  tuck: number
  tail?: { links: number; length: number; taper: number; height: number }
}
const squeaker: Build = {
  name: 'Squeaker',
  gun: 'SqueakerPistol',
  forearms: ['SqueakerForearm', 'SqueakerForearm'],
  grip: [0, -0.09, 0.07],
  color: '#1f8f78',
  hips: 0.62,
  head: [0.68, -0.04],
  headScale: 1,
  jaw: [0.06, 0.04],
  sac: [-0.08, -0.1],
  shoulder: [0.47, 0.5],
  arm: 0.34,
  leg: 0.29,
  bone: 0.28,
  hip: 0.23,
  ankle: 0.085,
  width: 0.33,
  split: 0.5,
  toes: 0.45,
  bow: 0.75,
  spring: [3.1, 0.46],
  girth: 0.42,
  weight: 0.35,
  squash: 1,
  tuck: 0.62,
}
// The same body with the pistol gone and the back bent. The colour tells them apart.
const { gun: _, ...unarmed } = squeaker
export const anatomy: Record<Biped, Build> = {
  squeaker,
  infected: {
    ...unarmed,
    color: '#8d5c86',
    tint: '#c583b4',
    headScale: 1.06,
    spring: [2.2, 0.38],
    split: 0.9,
  },
  alpha: {
    name: 'Alpha',
    gun: 'AlphaRifle',
    forearms: ['AlphaForearm', 'AlphaForearm'],
    grip: [0, -0.15, 0.1],
    color: '#5a34b8',
    hips: 1.4,
    head: [1.02, -0.04],
    neck: { length: 0.4, model: 0.42 },
    headScale: 1.12,
    jaw: [0.03, 0],
    sac: [1.02, -0.26],
    shoulder: [0.62, 0.86],
    arm: 0.5,
    leg: 0.6,
    bone: 0.615,
    hip: 0.28,
    ankle: 0.13,
    hock: { length: 0.4, slope: 0.62 },
    width: 0.4,
    split: 0.95,
    toes: 0.2,
    bow: 0.32,
    spring: [2.7, 0.56],
    girth: 0.46,
    weight: 1,
    squash: 0.2,
    tuck: 0.82,
    tail: { links: 5, length: 0.34, taper: 0.84, height: 0.06 },
  },
  bulwark: {
    name: 'Bulwark',
    gun: 'SqueakerPistol',
    forearms: ['BulwarkForearm', 'BulwarkForearm'],
    grip: [0, -0.09, 0.07],
    color: '#b98a2c',
    hips: 1.05,
    head: [0.88, -0.26],
    headScale: 1.05,
    jaw: [0.02, 0],
    shoulder: [0.5, 0.62],
    arm: 0.42,
    leg: 0.49,
    bone: 0.47,
    hip: 0.25,
    ankle: 0.11,
    width: 0.38,
    split: 1,
    toes: 0.35,
    bow: 0.5,
    spring: [2.3, 0.7],
    girth: 0.42,
    weight: 0.9,
    squash: 0.12,
    tuck: 0.7,
  },
  crusher: {
    name: 'Crusher',
    forearms: ['CrusherClaw', 'CrusherCannon'],
    grip: [0, 0, 0],
    color: '#33475e',
    hips: 1.6,
    head: [1.02, -0.64],
    headScale: 1.2,
    jaw: [0, 0],
    shoulder: [1.08, 1.14],
    arm: 0.78,
    leg: 0.72,
    bone: 0.7,
    hip: 0.5,
    ankle: 0.2,
    width: 0.66,
    split: 0.8,
    toes: 0.3,
    bow: 0.35,
    spring: [1.8, 0.6],
    girth: 0.75,
    weight: 2,
    squash: 0.1,
    tuck: 1,
  },
  stalker: {
    name: 'Stalker',
    gun: 'StalkerRifle',
    forearms: ['StalkerForearm', 'StalkerForearm'],
    grip: [0, -0.1, 0.06],
    color: '#8b7a92',
    hips: 1.62,
    head: [1.04, -0.06],
    headScale: 1.15,
    jaw: [0.015, 0],
    shoulder: [0.33, 0.72],
    arm: 0.56,
    leg: 0.79,
    bone: 0.75,
    hip: 0.16,
    ankle: 0.12,
    width: 0.26,
    split: 0.9,
    toes: 0.2,
    bow: 0.25,
    spring: [3, 0.6],
    girth: 0.25,
    weight: 0.4,
    squash: 0.12,
    tuck: 0.8,
  },
}
