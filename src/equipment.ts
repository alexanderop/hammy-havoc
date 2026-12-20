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
    delay: 0.295, // 18 ticks at 60 Hz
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
    delay: 0.88,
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
  aurora: {
    name: 'Aurora Blaster',
    color: '#58aaff',
    size: 40,
    reserve: 80,
    delay: 0.095,
    reload: 1.48,
    zoom: 1.45,
  },
  meteor: {
    name: 'Meteor Lobber',
    color: '#ccf644',
    size: 6,
    reserve: 12,
    delay: 0.48,
    reload: 2,
    zoom: 1.5,
  },
  dragon: {
    name: 'Dragonfruit',
    color: '#ff6850',
    size: 64,
    reserve: 128,
    delay: 0.065,
    reload: 2.2,
    zoom: 1.2,
  },
  arc: {
    name: 'Arc Rifle',
    color: '#94adff',
    size: 12,
    reserve: 36,
    delay: 0.91,
    reload: 1.88,
    zoom: 2.6,
  },
  thorn: {
    name: 'Thorn Pistol',
    color: '#ff916a',
    size: 7,
    reserve: 28,
    delay: 0.51,
    reload: 1.6,
    zoom: 1.55,
  },
  striker: {
    name: 'Striker Burst Rifle',
    color: '#ffc45c',
    size: 27,
    reserve: 81,
    delay: 0.34,
    reload: 1.55,
    zoom: 2,
  },
}
export type Weapon = keyof typeof gear

const pairable = new Set<Weapon>(['pulse', 'pistol', 'flux', 'bloom', 'aurora'])
export function canPair(a: Weapon, b: Weapon) {
  return pairable.has(a) && pairable.has(b)
}

// Keep the damage and crystal thresholds of each individual shot. Two
// equally fast hands together deliver about 1.48 times the solo fire rate.
export const dualDelay = 1.35
export const readyHand = () => ({ cool: 0, reload: 0, triggerDown: false, bufferedFire: 0 })

export const directDamage = {
  arc: { pilot: 26, hull: 21, saucer: 21 },
  striker: { pilot: 18, shield: 12, hull: 13, saucer: 16 },
  pulse: { pilot: 14, shield: 9, hull: 12, saucer: 14 },
  pistol: { pilot: 23, shield: 15, hull: 19, saucer: 20 },
  shotgun: { pilot: 19, hull: 12, saucer: 20 },
  sniper: { pilot: 105, hull: 83, saucer: 70 },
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
  'tank',
  'damage',
  'support',
  'ability',
  'ultimate',
  'ping',
  'dance',
  'fireTap',
  'altTap',
  'dual',
  'repulse',
  'wall',
  'drop',
  'grapple',
  'jump',
  'swap',
  'slot1',
  'slot2',
  'reload',
  'take',
  'grenade',
  'melee',
  'changeBomb',
  'rocket',
] as const
export const commands = () => ({
  tank: false,
  damage: false,
  support: false,
  ability: false,
  ultimate: false,
  ping: false,
  dance: false,
  fireTap: false,
  altTap: false,
  dual: false,
  repulse: false,
  wall: false,
  drop: false,
  grapple: false,
  jump: false,
  swap: false,
  slot1: false,
  slot2: false,
  reload: false,
  take: false,
  grenade: false,
  melee: false,
  changeBomb: false,
  rocket: false,
})
export const thorn = { speed: 45, flight: 1.65, gravity: 14, impact: 54 }
export const flux = {
  tapShieldDamage: 24,
  chargeTime: 0.85,
  cost: 4,
  ventTime: 1.25,
  cooling: 0.28,
  disableTime: 1.8,
  speed: 38,
  chargedSpeed: 24,
  range: 24,
  flight: 1.28,
} as const
export const coolFlux = () => ({ charge: 0, heat: 0, vent: 0 })
export type FluxState = ReturnType<typeof coolFlux>
export const aurora = {
  speed: 43,
  flight: 1.1,
  ventTime: 2.8,
  heat: 0.061,
  cooling: 0.24,
  shield: 18,
  health: 8,
  impact: 11,
} as const
export const meteor = {
  speed: 28,
  flight: 2.3,
  ventTime: 3.8,
  heat: 0.31,
  cooling: 0.22,
  gravity: 13,
  skipTime: 0.34,
  radius: 4.8,
} as const
export const dragon = {
  speed: 19,
  flight: 0.41,
  ventTime: 1.5,
  heat: 0.033,
  cooling: 0.22,
  impact: 10,
  scorch: 0.8,
  tick: 0.2,
  burn: 4,
} as const
export const heated = { aurora, meteor, dragon }
export type Heated = keyof typeof heated
export const heatsUp = (kind: Weapon): kind is Heated => Object.hasOwn(heated, kind)
export const bloom = {
  range: 26,
  speed: 30,
  flight: 1.35,
  fuse: 1.15,
  threshold: 8,
  impact: 7,
  bonus: 110,
} as const
export type Bomb = 'pop' | 'jelly'
export const bombNames = { pop: 'Bounce', jelly: 'Sticky' } as const
export const otherBomb = (kind: Bomb): Bomb => (kind === 'pop' ? 'jelly' : 'pop')
export const grenade = { duration: 1.05, recovery: 0.4, fuse: 1.55 } as const
