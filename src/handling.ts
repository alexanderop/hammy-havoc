import type { Group } from 'three'
import {
  carbineRack,
  bloomMotion,
  cometMotion,
  drawMotion,
  popcornMotion,
  stroke,
} from './gearMotion'
import type { Slot, Weapon } from './equipment'

const drawRoll: Record<Weapon, number> = {
  pistol: 0,
  pulse: 0.54,
  arc: 0.73,
  thorn: -0.42,
  striker: 0.39,
  sniper: -0.68,
  shotgun: 0.91,
  rocket: -0.5,
  sword: -1.45,
  flux: 0.94,
  bloom: -0.89,
  meteor: 0.48,
  dragon: -0.62,
  aurora: 0.7,
}

export function handleWeapon(
  fp: Group,
  support: Group,
  grip: Group,
  { kind, ammo, reserve }: Slot,
  age: number,
  reload: number,
  swap: number,
  zoom: number,
) {
  const draw = drawMotion(swap)
  fp.rotation.z += draw * drawRoll[kind]
  fp.rotation.y += draw * (kind === 'sword' ? 0.64 : 0.19)
  fp.position.x -= draw * (kind === 'sword' ? 0.19 : 0.038)
  if (kind === 'flux' || kind === 'dragon' || kind === 'aurora' || kind === 'meteor') {
    const twist = stroke(reload, 0, 0.235, 0.56)
    const reset = stroke(reload, 0.405, 0.69, 0.943)
    const lock = stroke(reload, 0.65, 0.722, 0.81)
    const heavy = kind === 'meteor'
    const side = kind === 'aurora' || kind === 'flux' ? -1 : 1
    fp.rotation.z += side * 0.32 * twist - 0.46 * reset
    fp.rotation.x += (heavy ? 0.34 : 0.61) * twist + 0.38 * reset - 0.12 * lock
    fp.rotation.y += 0.19 * twist - 0.14 * reset
    fp.position.y += 0.083 * twist + 0.032 * reset + 0.012 * lock
    fp.position.z -= 0.097 * twist + 0.028 * lock
    support.position.y -= 0.26 * twist
    support.position.z -= 0.46 * reset
    support.rotation.z -= 0.75 * twist
  }
  if (kind === 'shotgun') {
    const { pump, present, feed, lock, rounds } = popcornMotion(age, reload, ammo, reserve)
    const cycle = pump * (1 - 0.77 * zoom)
    const blast = stroke(age, 0, 0.076, 0.27)
    fp.rotation.x += 0.12 * blast + 0.125 * cycle - 0.067 * lock + 0.21 * present + 0.042 * feed
    fp.rotation.z += 0.14 * blast + 0.41 * cycle + 1.03 * present
    fp.rotation.y += 0.127 * cycle + 0.33 * present
    fp.position.y += 0.022 * blast + 0.048 * present - 0.019 * feed
    fp.position.x += 0.047 * present - 0.015 * cycle
    fp.position.z += 0.036 * cycle - 0.022 * lock - 0.058 * present
    support.position.set(
      -0.216 - 0.43 * present + 0.414 * feed,
      -0.158 + 0.65 * present - 0.28 * feed,
      -0.628 + 0.292 * pump + present * (0.47 + 0.073 * rounds),
    )
    support.rotation.set(
      -0.3 - 0.71 * present,
      0.16 - 0.3 * present,
      -0.55 - 0.78 * present + 0.38 * feed,
    )
  }
  if (kind === 'sniper') {
    const { present, reach, pull, seat, rack, slide, x, y, z, latch } = cometMotion(age, reload)
    const kick = stroke(age, 0, 0.085, 0.38)
    fp.rotation.x += 0.08 * kick + 0.57 * present - 0.13 * seat - 0.19 * rack + 0.068 * latch
    fp.rotation.y += 0.43 * present - 0.24 * rack
    fp.rotation.z += -0.12 * kick - 0.56 * present + 0.67 * rack + 0.11 * pull
    fp.position.x += 0.036 * present - 0.02 * rack
    fp.position.y += 0.061 * present - 0.038 * pull + 0.015 * seat - 0.024 * rack
    fp.position.z += -0.058 * present + 0.028 * slide - 0.026 * latch
    support.position.x += x - 0.039 * reach - 0.188 * rack
    support.position.y += y - 0.168 * reach + 0.255 * rack
    support.position.z += z + 0.304 * reach + rack * (0.394 + 0.213 * slide)
    support.rotation.set(
      -0.29 - 0.64 * reach - 0.055 * rack,
      0.16 - 0.55 * rack,
      -0.55 + 0.31 * reach - 0.3 * rack,
    )
  }
  if (kind === 'pulse' || kind === 'striker') {
    const rack = carbineRack(reload)
    const reach = stroke(reload, 0.686, 0.798, 0.977) + 0.25 * rack
    const press = stroke(reload, 0.36, 0.54, 0.72)
    fp.rotation.x += 0.044 * stroke(age, 0, 0.046, 0.135) - 0.25 * reach
    fp.rotation.z += 0.63 * reach - 0.24 * press
    fp.rotation.y += 0.18 * press - 0.21 * reach
    fp.position.y += 0.049 * press + 0.021 * reach
    fp.position.z += 0.032 * rack
    support.position.x -= 0.136 * reach
    support.position.y += 0.378 * reach
    support.position.z += 0.213 * rack + 0.06 * reach
    support.rotation.z -= 0.66 * reach
  }
  if (kind === 'pistol') {
    const flick = stroke(reload, 0.13, 0.31, 0.53)
    const returnGrip = stroke(reload, 0.735, 0.824, 0.964)
    fp.position.x += 0.045 * flick - 0.026 * returnGrip
    fp.position.z += 0.052 * flick
    fp.rotation.x += 0.37 * flick - 0.17 * returnGrip
    fp.rotation.z += 0.24 * flick - 0.27 * returnGrip + 0.135 * stroke(age, 0, 0.051, 0.172)
    fp.rotation.y += 0.25 * flick
  }
  if (kind === 'rocket') {
    const swing = stroke(reload, 0.07, 0.357, 0.69)
    const brace = stroke(reload, 0.68, 0.806, 1)
    fp.position.x += 0.061 * swing
    fp.position.y += 0.03 * swing - 0.02 * brace
    fp.position.z -= 0.157 * swing
    fp.rotation.x += 0.83 * swing + 0.146 * stroke(age, 0, 0.09, 0.29)
    fp.rotation.y += 0.53 * swing
    fp.rotation.z += 0.16 * brace - 0.27 * swing
  }
  if (kind === 'bloom') {
    const { fold, flick, catchGrip, open } = bloomMotion(reload)
    const snap = stroke(age, 0, 0.033, 0.095)
    fp.position.x += 0.046 * open - 0.044 * flick
    fp.position.y += -0.048 * fold + 0.078 * flick - 0.019 * catchGrip
    fp.position.z += -0.041 * fold - 0.093 * flick
    fp.rotation.x += -0.26 * fold + 0.58 * flick - 0.11 * catchGrip + 0.056 * snap
    fp.rotation.y += 0.39 * open
    fp.rotation.z += -0.46 * fold + 0.57 * flick + 0.16 * open + (ammo % 2 ? 1 : -1) * 0.065 * snap
    support.position.x -= 0.56 * open
    support.position.y += 0.13 * flick - 0.32 * open
    support.position.z += 0.39 * open
    grip.rotation.z -= 0.51 * flick
    support.rotation.z += 0.39 * fold - 0.69 * flick
    support.rotation.x += 0.35 * fold
  }
}
