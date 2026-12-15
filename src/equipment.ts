export const gear = {
  pulse: {
    name: 'Pulse Carbine',
    color: '#46ebff',
    size: 24,
    reserve: 96,
    delay: 0.14,
    reload: 1.28,
    zoom: 1.5,
  },
  pistol: {
    name: 'Pip Pistol',
    color: '#ffdf4f',
    size: 10,
    reserve: 50,
    delay: 0.195,
    reload: 1.28,
    zoom: 1.9,
  },
  shotgun: {
    name: 'Popcorn Shotgun',
    color: '#ff974d',
    size: 5,
    reserve: 15,
    delay: 0.86,
    reload: 1.75,
    zoom: 1.3,
  },
  sniper: {
    name: 'Comet Sniper',
    color: '#8fffc0',
    size: 4,
    reserve: 8,
    delay: 1.12,
    reload: 1.9,
    zoom: 4,
  },
  rocket: {
    name: 'Firefly Launcher',
    color: '#ff8055',
    size: 2,
    reserve: 4,
    delay: 0.98,
    reload: 2.1,
    zoom: 1.55,
  },
  bloom: {
    name: 'Starbloom',
    color: '#ff61ce',
    size: 21,
    reserve: 63,
    delay: 0.095,
    reload: 1.42,
    zoom: 1.4,
  },
  flux: {
    name: 'Flux Pistol',
    color: '#87ff54',
    size: 20,
    reserve: 40,
    delay: 0.16,
    reload: 1.26,
    zoom: 1.45,
  },
  sword: {
    name: 'Nova Sword',
    color: '#93ddff',
    size: 6,
    reserve: 0,
    delay: 0.88,
    reload: 0,
    zoom: 1,
  },
}
export type Weapon = keyof typeof gear

// Only the starting pair has a separate damage value against Ranger shields.
export const directDamage = {
  pulse: { pilot: 14, shield: 11, hull: 12, saucer: 14, relay: 14 },
  pistol: { pilot: 23, shield: 18, hull: 19, saucer: 20, relay: 20 },
  shotgun: { pilot: 19, hull: 12, saucer: 20, relay: 20 },
  sniper: { pilot: 105, hull: 83, saucer: 70, relay: 105 },
} as const

// SAFETY: gear is a fresh object literal with only string keys. Capture its keys before consumers can mutate it.
export const weapons = Object.keys(gear) as readonly Weapon[]
export function equip(kind: Weapon) {
  const { size, reserve } = gear[kind]
  return { kind, ammo: size, reserve }
}
export type Slot = ReturnType<typeof equip>
// Seconds from the initial press. Contact is resolved on the simulation tick
// that crosses this point, even when the renderer skips the wind-up.
export const bash = { duration: 0.82, contact: 0.15, recover: 0.5 } as const
export const actions = [
  'dance',
  'fireTap',
  'jump',
  'swap',
  'reload',
  'take',
  'grenade',
  'melee',
  'changeBomb',
  'rocket',
] as const
export const commands = () => ({
  dance: false,
  fireTap: false,
  jump: false,
  swap: false,
  reload: false,
  take: false,
  grenade: false,
  melee: false,
  changeBomb: false,
  rocket: false,
})
export const flux = {
  chargeTime: 0.85,
  cost: 4,
  ventTime: 1.25,
  disableTime: 1.8,
  speed: 38,
  chargedSpeed: 24,
  range: 24,
  flight: 1.28,
} as const
export const coolFlux = () => ({ charge: 0, heat: 0, vent: 0 })
export type FluxState = ReturnType<typeof coolFlux>
export const bloom = {
  range: 26,
  speed: 30,
  flight: 1.35,
  fuse: 1.15,
  threshold: 7,
  impact: 7,
  bonus: 110,
} as const
export type Bomb = 'pop' | 'jelly'
