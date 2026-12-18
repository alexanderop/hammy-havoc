// Distances in arena units, angles in radians, time in simulation seconds.
export const skills = [
  { reaction: 0.52, tracking: 4.5, error: 0.21, strafe: 0.43 },
  { reaction: 0.29, tracking: 8, error: 0.105, strafe: 0.68 },
  { reaction: 0.13, tracking: 15, error: 0.05, strafe: 0.86 },
]
export type Skill = (typeof skills)[number]

export const awareness = {
  onFoot: 34,
  mounted: 38,
  halfView: (75 * Math.PI) / 180,
  keepTargetBonus: 3,
  sightMemory: 3,
  radarMemory: 1.5,
}

export const tactics = {
  near: 5,
  far: 11,
  travelDash: 55,
  openingSpread: 3,
  searchRadius: 1.5,
  searchSeconds: 7,
  pickupRange: 15,
  strafeMin: 0.45,
  strafeMax: 1.25,
  burstMin: 0.65,
  burstMax: 1.45,
  pause: 0.24,
  grenadeDelay: 0.65,
  grenadeCooldown: 5,
  lift: 0.32,
}
