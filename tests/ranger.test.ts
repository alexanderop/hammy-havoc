import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pilot } from '../src/game'
import {
  armorColor,
  helmets,
  lookCount,
  paints,
  rangerLook,
  trackerLook,
  lookName,
} from '../src/catalog'
import { Box3, Matrix4, Vector3 } from 'three'
import { isMesh } from '../src/mesh'
import { raceCar } from '../src/race/garage'
import { driver } from '../src/race/simulation'
import { rangerFit } from '../src/rangerFit'
import { duck } from '../src/arena'
import { distantPilot, hamster, showDistantPilot } from '../src/hamster'
import { animate, Motion } from '../src/motion'
import { dispose } from '../src/sculpt'

describe('Reef Ranger', () => {
  it('keeps individual bot looks through respawns and respects a guest’s choice', () => {
    const game = new Game({
      players: 8,
      name: 'Hammy',
      map: 3,
      mode: 0,
      level: 1,
      skin: rangerLook(7, 5),
      room: '',
      online: true,
    })
    const skins = game.state.players.map((p) => p.skin)
    expect(skins[0]).toBe(57)
    expect(new Set(skins).size).toBe(8)
    expect(skins.slice(1)).toEqual(game.botSkins.slice(1))
    game.state.players[2].dead = 0.01
    game.step(1 / 60)
    expect(game.state.players[2]).toMatchObject({ dead: 0, skin: skins[2], bot: true })
    const guest = rangerLook(4, 2)
    joinPlayer(game.state, 1, guest, 'Guest')
    expect(game.state.players[1].skin).toBe(guest)
    expect(game.state.players[0].skin).toBe(57)
    game.state.players[1].dead = 0.01
    game.step(1 / 60)
    expect(game.state.players[1].dead).toBe(0)
    expect(game.state.players[1].skin).toBe(guest)
    for (const bad of [-1, lookCount, 1.5, Number.NaN]) {
      joinPlayer(game.state, 1, bad, 'Guest')
      expect(game.state.players[1].skin).toBe(0)
    }
  })
  it('keeps the Ranger rig for each helmet and applies the team paint only in team games', () => {
    for (const [index, helmet] of helmets.entries()) {
      const look = rangerLook(7, index)
      expect(armorColor(look)).toBe(paints[7].hex)
      expect(armorColor(look, 0)).toBe(paints[1].hex)
      expect(armorColor(look, 1)).toBe(paints[2].hex)
      const rig = hamster(look, 0.39, 1)
      expect(rig.topper?.design ?? 'Classic').toBe(helmet)
      expect(rig.head.getWorldPosition(new Vector3()).y).toBeCloseTo(rangerFit.helmet)
      expect(rig.body.position.y / rangerFit.height).toBeCloseTo(0.5, 2)
      for (const { shoulder } of rig.sleeves) {
        expect(shoulder.getWorldPosition(new Vector3()).y).toBeCloseTo(rangerFit.shoulders)
      }
      expect(rig.sleeves).toHaveLength(2)
      const sealed = helmet === 'Classic'
      expect(rig.claws).toHaveLength(sealed ? 0 : 2)
      expect(rig.ears).toHaveLength(sealed ? 0 : 2)
      expect(rig.head.getObjectByName(sealed ? 'Sentinel' : 'Helmet')).toBeDefined()
      dispose(rig.group)
    }
  })
  it('appends Tracker colors without moving any saved Ranger looks', () => {
    expect(rangerLook(9, 5)).toBe(59)
    for (const [i, paint] of paints.entries()) {
      const skin = trackerLook(i)
      expect(skin).toBe(60 + i)
      expect(lookName(skin)).toBe('Dusk Tracker · ' + paint.name)
      expect(armorColor(skin)).toBe(paint.hex)
      expect(armorColor(skin, 0)).toBe(paints[1].hex)
      expect(armorColor(skin, 1)).toBe(paints[2].hex)
      expect(pilot(0, skin, 'Tracker', false).skin).toBe(skin)
    }
  })

  it('pins the Tracker cape to the collar, lifts it in flight and hides it in vehicles', () => {
    const skin = trackerLook(9)
    const rig = hamster(skin, 0.39)
    const far = distantPilot(skin, -1)
    const p = pilot(0, skin, 'Tracker', false)
    const motion = new Motion()
    expect(rig.head.getObjectByName('Tracker mask')).toBeDefined()
    expect(rig.head.getWorldPosition(new Vector3()).y).toBeCloseTo(rangerFit.helmet)
    const cape = rig.torso.getObjectByName('Tracker cape')
    if (!isMesh(cape)) throw new TypeError('Missing cape')
    const cloth = cape.geometry.getAttribute('position')
    const pinned = new Vector3().fromBufferAttribute(cloth, 0)
    const hem = cloth.getZ(cloth.count - 1)
    p.jet = true
    p.v.y = 8
    for (let i = 0; i < 30; i++) animate(rig, motion, p, 1 / 60, i / 60)
    expect(new Vector3().fromBufferAttribute(cloth, 0)).toEqual(pinned)
    expect(cloth.getZ(cloth.count - 1)).toBeGreaterThan(hem + 0.5)
    far.pose(rig)
    expect(far.instanceMatrix.array.every(Number.isFinite)).toBe(true)
    const standing = far.count
    p.ride = 0
    animate(rig, motion, p, 1 / 60, 1)
    expect(cape.visible).toBe(false)
    far.pose(rig)
    expect(far.count).toBe(standing - 1)
    p.ride = -1
    animate(rig, motion, p, 1 / 60, 2)
    expect(cape.visible).toBe(true)
    far.pose(rig)
    expect(far.count).toBe(standing)
    dispose(far)
    dispose(rig.group)
  })

  it('wears the mask without trailing a cape through the Slipstream cockpit', () => {
    const car = raceCar(
      driver(0, { name: 'Tracker', character: 'ranger', skin: trackerLook(3), car: 'interceptor' }),
    )
    expect(car.root.getObjectByName('Tracker mask')?.visible).toBe(true)
    expect(car.root.getObjectByName('Tracker cape')?.visible).toBe(false)
    dispose(car.root)
  })

  it('keeps a shield break visible across detail changes, but never through an obscured body', () => {
    const rig = hamster(0, 0.39),
      far = distantPilot(0, 1)
    const p = pilot(1, 0, 'Scout', true)
    p.immune = 0
    p.shield = 0
    p.broken = 0.5
    animate(rig, new Motion(), p, 1 / 60, 1)
    for (const [distant, visible] of [
      [false, true],
      [true, true],
      [true, false],
      [false, true],
    ] as const) {
      rig.group.visible = visible
      showDistantPilot(rig, far, distant, 'pulse')
      let shields = 0
      for (const root of [far, rig.group])
        root.traverseVisible((node) => {
          if (node === rig.bubble) shields++
        })
      expect(shields).toBe(visible ? 1 : 0)
      expect(rig.bubbleUniforms.fracture.value).toBeGreaterThan(0)
    }
    dispose(rig.group)
    dispose(far)
  })

  it('keeps the same standing height when the distant model takes over', () => {
    const far = distantPilot(0, -1)
    const bounds = new Box3().setFromObject(far, true)
    expect(bounds.min.y).toBeCloseTo(0)
    expect(bounds.max.y).toBeCloseTo(rangerFit.height, 1)
    dispose(far)
  })
  it('plants both boots, tucks them in flight, and returns to a grounded stance', () => {
    const rig = hamster(0, 0.4)
    const p = pilot(0, 0, 'Scout', false)
    const m = new Motion()
    let time = 0
    function step(n: number) {
      for (let frame = 0; frame < n; frame++) {
        time += 1 / 60
        animate(rig, m, p, 1 / 60, time)
      }
    }
    step(30)
    for (const { foot } of rig.legs) expect(foot.position.y).toBeCloseTo(0.165)
    p.v.z = -8
    step(15)
    expect(rig.legs.some((l) => l.foot.position.y > 0.22)).toBe(true)
    p.jet = true
    p.v.y = 8
    step(25)
    expect(rig.jets.every((jet) => jet.visible)).toBe(true)
    expect(rig.legs.every((l) => l.foot.position.y > 0.21)).toBe(true)
    p.jet = false
    p.v.y = -12
    step(8)
    p.v.y = p.v.z = 0
    step(60)
    for (const { foot } of rig.legs) expect(foot.position.y).toBeCloseTo(0.165)
    expect(rig.jets.every((jet) => !jet.visible)).toBe(true)
    p.v.x = 8
    for (let i = 0; i < 60; i++) {
      step(1)
      expect(rig.legs[1].foot.position.x - rig.legs[0].foot.position.x).toBeGreaterThan(0.34)
    }
    p.slot = 1
    step(1)
    expect(m.twoHanded).toBeGreaterThan(0.5)
    step(24)
    expect(m.twoHanded).toBeLessThan(0.01)
    rig.group.updateMatrixWorld()
    rig.group.traverse((obj) => expect(obj.matrixWorld.elements.every(Number.isFinite)).toBe(true))
    dispose(rig.group)
  })
})

describe('third-person footwork', () => {
  it('plants both soles for small changes of aim and steps through a larger pivot', () => {
    const rig = hamster(0, 0.39)
    const p = pilot(1, 0, 'Guest', false)
    const m = new Motion()
    let time = 0
    function step(yaw: number) {
      time += 1 / 60
      animate(rig, m, p, 1 / 60, time, yaw)
      return rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
    }
    const initial = step(0)
    for (let i = 0; i < 15; i++) {
      const boots = step(0.28)
      for (const [j, boot] of boots.entries())
        expect(boot.distanceTo(initial[j])).toBeLessThan(0.001)
    }
    const lifted = new Set<number>()
    for (let i = 0; i < 60; i++) {
      const boots = step(1.45)
      expect(Math.min(boots[0].y, boots[1].y)).toBeCloseTo(rangerFit.ankle)
      for (const [j, boot] of boots.entries()) if (boot.y > rangerFit.ankle + 0.06) lifted.add(j)
    }
    expect(lifted.size).toBe(2)
    dispose(rig.group)
  })

  it.each([-8.7, 8.7])(
    'keeps the support boot still during a run at %i units per second',
    (velocity) => {
      const rig = hamster(2, 0.39)
      const p = pilot(1, 2, 'Scout', false)
      const motion = new Motion()
      p.v.z = velocity
      let contacts = 0
      let previous: Vector3[] = []
      for (let frame = 0; frame < 180; frame++) {
        rig.group.position.z = p.p.z = (frame * velocity) / 120
        animate(rig, motion, p, 1 / 120, frame / 120, 0)
        const boots = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
        for (const [j, boot] of boots.entries()) {
          if (frame > 90 && boot.y === rangerFit.ankle && previous[j].y === rangerFit.ankle) {
            expect(boot.distanceTo(previous[j])).toBeLessThan(0.003)
            contacts++
          }
        }
        previous = boots
      }
      expect(contacts).toBeGreaterThan(24)
      dispose(rig.group)
    },
  )
})

describe('weight transfer', () => {
  it('drops onto one knee with the front boot planted and the shield centered', () => {
    const rig = hamster(0, 0.39)
    const p = pilot(0, 0, 'Scout', false)
    const m = new Motion()
    const height = () => rig.head.getWorldPosition(new Vector3()).y
    animate(rig, m, p, 1 / 60, 0)
    const standing = height()
    const [front, rear] = rig.legs
    const planted = front.foot.position.clone()
    p.crouched = true
    animate(rig, m, p, 1 / 60, 1 / 60)
    expect(height()).toBeLessThan(standing)
    expect(height()).toBeGreaterThan(standing - duck / 2)
    for (let frame = 2; frame <= 12; frame++) {
      animate(rig, m, p, 1 / 60, frame / 60)
      expect(front.foot.position).toEqual(planted)
    }
    expect(rear.shin.position.y).toBeGreaterThan(0.13)
    expect(rear.shin.position.y).toBeLessThan(0.3)
    expect(rear.foot.position.z).toBeGreaterThan(rear.shin.position.z)
    expect(
      rear.foot.localToWorld(new Vector3(0, -rangerFit.ankle, -0.249 / rear.foot.scale.z)).y,
    ).toBeCloseTo(0)
    expect(height()).toBeCloseTo(rangerFit.helmet - duck, 1)
    expect(rig.bubble.position.y).toBeCloseTo((rangerFit.height - duck) / 2)
    p.crouched = false
    for (let frame = 13; frame <= 24; frame++) animate(rig, m, p, 1 / 60, frame / 60)
    expect(height()).toBeCloseTo(standing, 1)
    expect(rear.foot.position.y).toBeCloseTo(rangerFit.ankle)
    dispose(rig.group)
  })

  it('steps low with bent knees above the floor when ducking in any direction', () => {
    const rig = hamster(0, 0.39)
    for (const [x, z] of [
      [0, -4.35],
      [0, 4.35],
      [4.35, 0],
      [0, -2.9],
    ]) {
      const p = pilot(1, 0, 'Scout', false)
      const m = new Motion()
      p.crouched = true
      p.v.x = x
      p.v.z = z
      for (let n = 0; n < 120; n++) {
        p.p.x += x / 60
        p.p.z += z / 60
        animate(rig, m, p, 1 / 60, n / 60, 0)
        if (n < 30) continue
        let sole = Infinity
        for (const { thigh, shin, foot } of rig.legs) {
          expect(shin.position.y).toBeGreaterThan(foot.position.y)
          expect(thigh.position.distanceTo(foot.position)).toBeLessThan(2 * rangerFit.legLink)
          for (const edge of [0.151, -0.249])
            sole = Math.min(
              sole,
              foot.localToWorld(new Vector3(0, -rangerFit.ankle, edge / foot.scale.z)).y,
            )
        }
        expect(sole).toBeCloseTo(0, 4)
      }
    }
    dispose(rig.group)
  })

  it('holds a lead heel out through a slide without cycling the running legs', () => {
    const rig = hamster(0, 0.39)
    const p = pilot(0, 0, 'Scout', false)
    const m = new Motion()
    p.v.z = -16
    animate(rig, m, p, 1 / 60, 0, 0)
    p.crouched = true
    p.slideTime = 0.5
    for (let n = 1; n <= 10; n++) animate(rig, m, p, 1 / 60, n / 60, 0)
    const boots = rig.legs.map(({ foot }) => foot.position.clone())
    expect(Math.min(...boots.map((v) => v.z))).toBeLessThan(-0.9)
    for (let n = 11; n <= 26; n++) {
      p.p.z += p.v.z / 60
      p.slideTime -= 1 / 60
      animate(rig, m, p, 1 / 60, n / 60, 0)
      for (const [i, { foot }] of rig.legs.entries())
        expect(foot.position.distanceTo(boots[i])).toBeLessThan(0.001)
    }
    dispose(rig.group)
  })

  it('walks heel to toe without floating or dragging the contact edge', () => {
    const rig = hamster(2, 0.39)
    const p = pilot(1, 2, 'Guest', false)
    const motion = new Motion()
    p.v.z = -2.5
    let doubleSupport = 0,
      heel = 0,
      toe = 0
    const contacts = new Map<number, Vector3>()
    for (let frame = 0; frame < 360; frame++) {
      rig.group.position.z = p.p.z = (frame * p.v.z) / 120
      animate(rig, motion, p, 1 / 120, frame / 120, 0)
      if (frame < 120) continue
      let support = 0
      for (const [i, { foot }] of rig.legs.entries()) {
        for (const [end, z] of [0.151, -0.249].entries()) {
          const key = i * 2 + end
          const edge = foot.localToWorld(new Vector3(0, -rangerFit.ankle, z / foot.scale.z))
          expect(edge.y).toBeGreaterThan(-0.0001)
          if (edge.y > 1e-7) {
            contacts.delete(key)
            continue
          }
          if (end === 0 && foot.rotation.x > 0.08) heel++
          if (end === 1 && foot.rotation.x < -0.16) toe++
          support |= 1 << i
          const last = contacts.get(key)
          if (last) expect(edge.distanceTo(last)).toBeLessThan(0.001)
          contacts.set(key, edge)
        }
      }
      expect(support).toBeGreaterThan(0)
      if (support === 3) doubleSupport++
    }
    expect(doubleSupport).toBeGreaterThan(5)
    expect(heel).toBeGreaterThan(8)
    expect(toe).toBeGreaterThan(8)
    dispose(rig.group)
  })

  it('keeps knees flexed through foot recovery and allows flight at running speed', () => {
    const rig = hamster(1, 0.39)
    const p = pilot(2, 1, 'Runner', false)
    for (const speed of [-11.6, -8.7, -5.8, 8.7]) {
      const motion = new Motion()
      p.v.z = speed
      p.sprint = speed === -11.6
      let flight = 0
      for (let n = 0; n < 180; n++) {
        p.p.z += speed / 120
        animate(rig, motion, p, 1 / 120, n / 120, 0)
        if (n < 80) continue
        for (const { thigh, foot } of rig.legs)
          expect(thigh.position.distanceTo(foot.position)).toBeLessThan(2 * rangerFit.legLink)
        if (rig.legs.every(({ foot }) => foot.position.y > rangerFit.ankle + 0.07)) flight++
      }
      expect(flight).toBeGreaterThan(0)
    }
    dispose(rig.group)
  })

  it('varies stride timing across the squad and counter-rotates shoulders against hips', () => {
    const rig = hamster(1, 0.39)
    const phases = [1, 2, 3].map((id) => {
      const p = pilot(id, 1, 'Runner', true)
      const motion = new Motion()
      p.v.z = -2.5
      let left = 0,
        right = 0
      for (let n = 0; n < 150; n++) {
        p.p.z += p.v.z / 60
        animate(rig, motion, p, 1 / 60, n / 60, 0)
        if (n < 50) continue
        if (rig.pelvis.rotation.y > 0.1 && rig.body.rotation.y < -0.53) left++
        if (rig.pelvis.rotation.y < -0.1 && rig.body.rotation.y > -0.47) right++
      }
      expect(Math.min(left, right)).toBeGreaterThan(10)
      return motion.phase
    })
    expect(Math.max(...phases) - Math.min(...phases)).toBeGreaterThan(1)
    dispose(rig.group)
  })

  it('transfers support during a lateral cut and plants both feet after braking', () => {
    const rig = hamster(1, 0.39)
    const p = pilot(1, 1, 'Runner', false)
    const motion = new Motion()
    let last = rig.legs.map(({ foot }) => foot.position.clone())
    for (let frame = 0; frame < 360; frame++) {
      const target = frame < 120 ? 2.5 : frame < 240 ? -2.5 : 0
      p.v.x += (target - p.v.x) * (29 / 120)
      p.p.x += p.v.x / 120
      animate(rig, motion, p, 1 / 120, frame / 120, 0)
      const boots = rig.legs.map(({ foot }) => foot.position.clone())
      if (frame > 60) {
        expect(boots[1].x - boots[0].x).toBeGreaterThan(0.26)
        for (const [i, boot] of boots.entries()) expect(boot.distanceTo(last[i])).toBeLessThan(0.12)
      }
      if (frame === 110 || frame === 230 || frame > 315)
        expect(Math.min(boots[0].y, boots[1].y)).toBeCloseTo(rangerFit.ankle)
      last = boots
    }
    for (const boot of last) expect(boot.y).toBeCloseTo(rangerFit.ankle)
    dispose(rig.group)
  })

  it('retains the moving boot positions when switching to the distant silhouette', () => {
    const rig = hamster(0, 0.39)
    const far = distantPilot(0, -1)
    const p = pilot(2, 0, 'Scout', true)
    const motion = new Motion()
    p.v.z = -5.8
    for (let n = 0; n < 75; n++) {
      p.p.z += p.v.z / 60
      animate(rig, motion, p, 1 / 60, n / 60, 0)
      far.pose(rig)
      const centers = Array.from({ length: far.count }, (_, i) => {
        const matrix = new Matrix4()
        far.getMatrixAt(i, matrix)
        return new Vector3().setFromMatrixPosition(matrix)
      })
      for (const { foot } of rig.legs) {
        const center = foot.localToWorld(new Vector3(0, 0.104 - rangerFit.ankle, -0.05))
        expect(centers.some((v) => v.distanceTo(center) < 0.001)).toBe(true)
      }
    }
    dispose(far)
    dispose(rig.group)
  })
})
