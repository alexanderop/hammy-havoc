// Standing dimensions in arena units, measured from the boot soles. Ears,
// antennae and Locker decorations never change the playing volume.
export const rangerFit = {
  height: 2.74,
  hips: 1.36,
  shoulders: 2.05,
  helmet: 2.49,
  helmetScale: 0.51,
  // Keep the neutral sightline on a level opponent's upper chest.
  camera: 2.04,
  collar: 2.27,
  ankle: 0.165,
  legLink: 0.617,
  armLink: 0.411,
} as const

// The armor is built in torso space. Lean around the hips and solve boots
// independently in world-aligned character space.
export const hipSocket = 0.822
export const torsoBase = rangerFit.hips - hipSocket
