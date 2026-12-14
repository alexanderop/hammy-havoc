import * as T from 'three'
import { sound, tone } from './audio'
import type { CampaignState } from './campaign'
import { ring, Shapes } from './shapes'
import { gates, lockTime, sling, strikeRadius } from './starfall'
import { paint, texture } from './surface'

export function halo(radius: number, color: string) {
  const rim = new T.Group()
  const luminous = new Shapes(),
    metal = new Shapes()
  for (let n = 0; n < 12; n++) {
    const a = (n * Math.PI) / 6
    const span = Math.PI / 6 - 0.084
    for (const [offset, width, hue] of [
      [0, 0.11, '#17243b'],
      [-0.09, 0.046, color],
      [0.085, 0.025, '#edfaff'],
    ] as const) {
      const shape = offset ? luminous : metal
      shape.piece(
        new T.TorusGeometry(radius + offset, width, 6, 9, span),
        0,
        0,
        0,
        hue,
      ).rotation.z = a
    }
    for (let i = 0; i < 4; i++) {
      const b = a + i * 0.117
      luminous.box(
        (radius - 0.23) * Math.cos(b),
        (radius - 0.23) * Math.sin(b),
        0,
        i ? 0.065 : 0.21,
        0.025,
        0.04,
        color,
      ).rotation.z = b
    }
  }
  metal.finish(rim, true)
  luminous.lights(rim)
  const c = paint(256)
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0.58, color + '00')
  g.addColorStop(0.82, color + '30')
  g.addColorStop(0.91, color + '94')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  rim.add(
    new T.Mesh(
      new T.PlaneGeometry(radius * 2.15, radius * 2.15),
      new T.MeshBasicMaterial({
        map: texture(c),
        side: T.DoubleSide,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  )
  return rim
}
function sign(title: string, effect: string, color: string) {
  const c = paint(768, 220)
  c.fillStyle = '#061320ee'
  c.fillRect(0, 0, 768, 220)
  c.fillStyle = color
  c.fillRect(0, 0, 768, 8)
  c.fillRect(0, 212, 768, 8)
  c.textAlign = 'center'
  c.font = 'italic 900 117px sans-serif'
  c.fillText(title, 384, 126)
  c.fillStyle = '#edffff'
  c.font = '800 52px sans-serif'
  c.fillText(effect, 384, 189, 720)
  return new T.Mesh(
    new T.PlaneGeometry(3.84, 1.1),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true }),
  )
}
function marker() {
  const group = new T.Group()
  const red = '#ff3e21'
  ring(group, strikeRadius, 0.14, 0.08, red)
  const countdown = ring(group, strikeRadius, 0.06, 0.11, '#ffe79d')
  const s = new Shapes()
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    s.box(
      4.22 * Math.cos(a),
      0.07,
      4.22 * Math.sin(a),
      i % 3 ? 0.28 : 0.84,
      0.09,
      0.11,
      red,
    ).rotation.y = -a
  }
  s.lights(group)
  const column = new T.Mesh(
    new T.CylinderGeometry(strikeRadius, strikeRadius, 15, 48, 1, true),
    new T.MeshBasicMaterial({
      color: red,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.1,
      blending: T.AdditiveBlending,
    }),
  )
  column.position.y = 7.5
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.09, 0.04, 15, 12),
    new T.MeshBasicMaterial({ color: '#ffac6a' }),
  )
  beam.position.y = 7.5
  group.add(column, beam)
  let last = 0
  return {
    group,
    update(c: CampaignState) {
      const target = c.strike
      group.visible = !!target
      if (!target) {
        last = 0
        return
      }
      const left = Math.max(0, target.until - c.roomTime)
      const ticks = Math.ceil(left * 3)
      if (ticks !== last) tone(520 + (5 - ticks) * 95, 0.16, 420, 0.052, 'triangle')
      last = ticks
      group.position.copy(target.center)
      countdown.scale.setScalar(left / lockTime)
      column.material.opacity =
        0.07 + (1 - left / lockTime) * 0.18 + 0.045 * Math.sin(c.elapsed * 20)
      beam.scale.x = beam.scale.z = 1 + 6 * Math.pow(1 - left / lockTime, 6)
    },
  }
}
export function starfallView(scene: T.Scene) {
  const paths = gates.map((g) => {
    const gate = new T.Group()
    const rim = halo(1.86, g.color)
    const board = sign(
      g.core.toUpperCase(),
      g.core === 'arc' ? 'CHAIN LIGHTNING' : 'SHIELD ON HIT',
      g.color,
    )
    board.position.y = 2.48
    gate.add(rim, board)
    gate.position.copy(g)
    scene.add(gate)
    return { gate, rim }
  })
  const boost = halo(3.15, '#72ffed')
  boost.position.copy(sling)
  const strike = marker()
  scene.add(boost, strike.group)
  let previous: CampaignState['reward']
  return (c: CampaignState) => {
    for (const { gate, rim } of paths) {
      gate.visible = ((c.stage === 0 && !!c.openTime) || c.stage === 1) && !c.core
      rim.rotation.z = c.elapsed * 0.52
    }
    boost.visible = c.stage === 3 && !c.launched
    boost.rotation.z = -c.elapsed * 0.78
    strike.update(c)
    if (c.reward && c.reward !== previous) {
      sound('boost', 0.31, 0, 1.65)
      tone(490, 0.32, 990, 0.045)
    }
    previous = c.reward
  }
}
