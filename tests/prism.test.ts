import { expect, it } from 'vitest'
import { equipmentModel } from '../src/arsenal'
import { nearestPad } from '../src/combat'
import { gear, heated, heatsUp, type Heated } from '../src/equipment'
import { pilot } from '../src/arena'
import { compileArena } from '../src/maps/compiler'
import { layouts } from '../src/maps/registry'
import { prismPreview, ventPose } from '../src/prism'
import { dispose } from '../src/sculpt'

const pairs = new Map<string, Heated[]>([
  ['skyfall-isles', ['aurora']],
  ['neon-heights', ['aurora']],
  ['ember-canyon', ['dragon']],
  ['splash-club', ['dragon']],
  ['hamster-heaven', ['meteor']],
  ['canopy', ['aurora']],
  ['frostline', ['aurora']],
  ['stormhold', ['aurora']],
  ['bloomworks', []],
  ['overdrive', ['meteor']],
  ['tidebreak-cove', ['meteor']],
  ['switchyard', ['dragon']],
  ['sunspire-basin', ['aurora', 'meteor', 'dragon']],
])

it('keeps mirrored pickups individually selectable on every layout', () => {
  const player = pilot(0, 0, 'Pip', false)
  for (const selection of layouts()) {
    const { pads, identity } = compileArena(selection)
    const additions = pads.filter((pad) => pad.kind !== 'refill' && heatsUp(pad.kind))
    const expected = pairs.get(identity.id)!
    expect(additions).toHaveLength(2 * expected.length)
    for (const kind of expected) {
      const pair = additions.filter((pad) => pad.kind === kind)
      expect(pair).toHaveLength(2)
      const [a, b] = pair
      expect(a.p.x).toBe(-b.p.x)
      expect(a.p.z).toBe(-b.p.z)
      expect(a.p.y).toBeCloseTo(b.p.y)
      for (const pad of pair) {
        player.p = { ...pad.p }
        expect(nearestPad(player, pads)).toBe(pad)
      }
    }
  }
})

it.each([
  ['aurora', 'AuroraJaw', 28],
  ['meteor', 'MeteorWheel', 5],
  ['dragon', 'DragonDrum', 54],
] as const)(
  'animates %s through firing, vent, reload and reset in the Locker',
  (kind, part, shots) => {
    const { model, update } = equipmentModel(kind)
    const rig = model.getObjectByName(part)!.parent!
    const sample = (t: number) => {
      const frame = prismPreview(kind, t)
      update(frame.ammo, t, 0, frame.reload, frame.age, 0, frame.cell)
      return frame
    }
    sample(0)
    const idle = rig.position.clone()
    sample(0.91)
    expect(rig.position.z).toBeGreaterThan(idle.z)
    const vent = sample(0.9 + (kind === 'dragon' ? 4 : kind === 'meteor' ? 3 : 3.5))
    expect(vent.ammo).toBe(gear[kind].size - shots)
    expect(ventPose(kind, vent.cell.vent)).toBe(1)
    expect(ventPose(kind, heated[kind].ventTime)).toBe(0)
    expect(ventPose(kind, 0)).toBe(0)
    expect(sample(7.1).reload).toBeGreaterThan(0)
    expect(sample(9).ammo).toBe(gear[kind].size)
    expect(rig.position.distanceTo(idle)).toBeCloseTo(0)
    expect(rig.rotation.x).toBe(0)
    expect(rig.rotation.z).toBe(0)
    dispose(model)
  },
)
