import * as T from 'three'
import { Shapes, ring } from '../../shapes'
import type { State } from '../../arena'
import { auraRadius, cooldowns, impactRadius, type Role } from '../../escort'
import { teamColors } from '../../flags'
import type { hamster } from '../../hamster'

export function dressClass(rig: ReturnType<typeof hamster>, role: Role | undefined) {
  const s = new Shapes(),
    dark = '#13264b',
    lime = '#b5ff18',
    blue = '#51edff',
    orange = '#ffc837'
  if (role === 'Tank') {
    for (const dir of [-1, 1]) {
      s.box(0.5 * dir, 1.52, 0, 0.49, 0.5, 0.7, dark, 0.13)
      s.box(0.53 * dir, 1.61, 0, 0.47, 0.29, 0.71, orange, 0.11)
      s.box(0.53 * dir, 1.46, 0, 0.51, 0.046, 0.73, blue, 0.02)
      for (const face of [-1, 1]) {
        s.box(dir * 0.52, 1.598, face * 0.357, 0.315, 0.16, 0.048, dark, 0.027)
        for (let i = -1; i <= 1; i++)
          s.box(
            dir * (0.52 + i * 0.084),
            1.6,
            face * 0.384,
            0.045,
            0.099,
            0.016,
            i === 0 ? blue : '#efffff',
            0.007,
          ).rotation.z = dir * 0.26
      }
      s.box(dir * 0.71, 1.59, 0, 0.137, 0.3, 0.48, dark, 0.046)
      s.cylinder(dir * 0.785, 1.58, 0, 0.12, 0.038, orange, 0.12, 8).rotation.z = Math.PI / 2
      s.cylinder(dir * 0.815, 1.58, 0, 0.075, 0.025, blue, 0.075, 8).rotation.z = Math.PI / 2
      s.box(dir * 0.23, 1.326, -0.33, 0.4, 0.19, 0.09, dark, 0.034).rotation.z = dir * 0.33
      s.box(dir * 0.214, 1.318, -0.378, 0.29, 0.045, 0.035, blue, 0.016).rotation.z = dir * 0.33
      s.box(0.32 * dir, 1.12, 0.33, 0.23, 0.73, 0.32, dark, 0.09)
      s.box(0.32 * dir, 1.11, 0.5, 0.11, 0.45, 0.04, blue)
    }
    for (const [r, z, c] of [
      [0.188, -0.37, dark],
      [0.14, -0.411, orange],
      [0.108, -0.434, '#0c526f'],
      [0.076, -0.459, blue],
    ] as const)
      s.cylinder(0, 1.28, z, r, 0.061, c, r, 6).rotation.x = Math.PI / 2
    s.finish(rig.torso, true)
    for (const arm of rig.sleeves) {
      s.cylinder(0, -0.16, 0, 0.158, 0.24, dark, 0.144, 10)
      s.cylinder(0, -0.19, 0, 0.165, 0.135, orange, 0.16, 10)
      s.cylinder(0, -0.1, 0, 0.17, 0.032, blue, 0.17, 10)
      s.finish(arm.lower, true)
    }
    for (const leg of rig.legs) {
      s.box(0, -0.27, 0, 0.31, 0.43, 0.33, dark, 0.08)
      s.box(0, -0.26, -0.14, 0.28, 0.42, 0.125, orange, 0.06)
      s.finish(leg.shin, true)
    }
  } else if (role === 'Support') {
    s.piece(new T.TorusGeometry(0.708, 0.075, 6, 24, Math.PI), 0, 0.05, 0, dark)
    for (const dir of [-1, 1]) {
      for (const [x, r, c] of [
        [0.62, 0.39, dark],
        [0.73, 0.32, lime],
        [0.79, 0.215, dark],
        [0.84, 0.12, blue],
      ] as const)
        s.cylinder(dir * x, 0.04, 0.03, r, 0.15, c).rotation.z = Math.PI / 2
    }
    s.piece(new T.TorusGeometry(0.78, 0.019, 5, 28, Math.PI), 0, 0.05, 0, lime)
    s.box(-0.553, -0.194, -0.363, 0.045, 0.061, 0.67, dark, 0.016).rotation.x = -0.25
    s.box(-0.392, -0.265, -0.661, 0.348, 0.061, 0.052, dark, 0.016)
    s.box(-0.229, -0.265, -0.68, 0.17, 0.091, 0.087, lime, 0.035)
    s.finish(rig.head, true)
    for (const arm of rig.sleeves) {
      for (const y of [-0.21, -0.255]) s.cylinder(0, y, 0, 0.138, 0.027, lime, 0.138, 12)
      s.finish(arm.lower, true)
    }
    for (const leg of rig.legs) {
      s.box(0, -0.09, -0.04, 0.3, 0.085, 0.51, lime, 0.035)
      for (const z of [-0.21, 0.105]) {
        s.cylinder(0, -0.105, z, 0.103, 0.31, dark).rotation.z = Math.PI / 2
        s.cylinder(0, -0.105, z, 0.069, 0.327, lime).rotation.z = Math.PI / 2
      }
      s.finish(leg.foot, true)
    }
    s.box(0, 1.333, -0.354, 0.515, 0.224, 0.068, dark, 0.064)
    for (let i = -4; i <= 4; i++) {
      const height = [0.146, 0.092, 0.116, 0.061, 0.105][Math.abs(i)]
      s.box(0.049 * i, 1.331, -0.393, 0.031, height, 0.016, i % 2 ? lime : blue, 0.005)
    }
    for (const dir of [-1, 1]) {
      s.box(0.29 * dir, 1.25, 0.44, 0.17, 0.57, 0.16, dark, 0.05)
      for (let j = 0; j < 4; j++) s.box(0.29 * dir, 1.08 + j * 0.112, 0.53, 0.13, 0.06, 0.02, lime)
    }
    s.finish(rig.torso)
  }
}

export function fields(scene: T.Scene) {
  function build(team: number) {
    const wall = new T.Group(),
      color = teamColors[team]
    const pane = new T.Mesh(
      new T.PlaneGeometry(5.6, 3.4),
      new T.MeshBasicMaterial({
        color,
        opacity: 0.23,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    wall.add(pane)
    const s = new Shapes()
    for (const side of [-1, 1]) {
      s.box(side * 2.78, 0, 0, 0.06, 3.4, 0.05, color)
      s.box(0, side * 1.68, 0, 5.6, 0.06, 0.05, color)
      for (const end of [-1, 1]) {
        s.box(side * 2.7, end * 1.35, 0, 0.065, 0.51, 0.04, '#fffada')
        s.box(side * 2.4, end * 1.59, 0, 0.65, 0.065, 0.04, '#fffada')
        for (let i = 0; i < 5; i++)
          s.box(side * 2.67, end * (0.91 - i * 0.153), 0, 0.055, 0.094, 0.035, color).rotation.z =
            side * end * 0.47
        s.box(side * 2.53, end * 1.43, 0, 0.45, 0.048, 0.045, color).rotation.z = side * end * -0.77
      }
    }
    s.lights(wall)
    const waves = new T.Group()
    const pulse = ring(waves, auraRadius, 0.08, 0.094, '#72ff8d')
    const core = ring(waves, 1.11, 0.1, 0.1, '#72ff8d')
    const surge = ring(scene, 1, 0.075, 0, '#ffdc54')
    const glow = ring(scene, 1.28, 0.16, 0, '#fff3b5')
    scene.add(wall, waves)
    return { wall, pane, waves, pulse, core, surge, glow }
  }
  const slots: ReturnType<typeof build>[] = []
  return (time: number, state: State) => {
    for (const p of state.players) {
      const k = p.kit!
      const { wall, pane, waves, pulse, core, surge, glow } = (slots[p.id] ??= build(p.team))
      const slam = k.role === 'Tank'
      const age = (slam ? cooldowns.Tank : cooldowns.Support) - k.cooldown
      surge.visible = !p.dead && age < 0.48
      if (surge.visible) {
        surge.position.copy(p.p)
        surge.position.y += 0.18
        surge.material.color.set(slam ? '#fff292' : k.active ? '#ffb227' : '#69ffbc')
        surge.scale.setScalar((slam ? impactRadius : auraRadius) * Math.sqrt(age / 0.48))
      }
      glow.visible = !p.dead && !!k.ultimate
      if (glow.visible) {
        glow.position.copy(p.p)
        glow.position.y += 0.2 + 0.22 * (1 + Math.sin(time * 8))
        glow.material.color.set(slam ? '#87faff' : k.role === 'Support' ? '#83ffab' : '#ffba3a')
      }
      wall.visible = !p.dead && k.role === 'Tank' && k.active
      waves.visible = !p.dead && k.role === 'Support'
      if (wall.visible) {
        wall.rotation.y = -p.yaw
        wall.position.copy(p.p)
        wall.position.y += 1.7
        wall.translateZ(-1.25)
        pane.material.color.set(k.ultimate ? '#59ffe4' : teamColors[p.team])
        pane.material.opacity = k.energy < 25 ? 0.17 + 0.1 * Math.sin(time * 23) : 0.15
      }
      if (waves.visible) {
        waves.position.copy(p.p)
        pulse.material.color.set(k.ultimate ? '#c5ffff' : k.active ? '#ffe351' : '#57ff96')
        core.material.color.copy(pulse.material.color)
        pulse.scale.setScalar(0.91 + 0.09 * Math.sin(time * (k.active ? 7 : 4)))
        core.scale.setScalar((k.amplified ? 1.55 : 1) + 0.15 * Math.sin(time * 9))
      }
    }
  }
}
