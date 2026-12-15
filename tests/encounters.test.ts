import { rangerFit } from '../src/rangerFit'
import { describe, expect, it } from 'vitest'
import { add, len, pt, sub, terrain, trace, type Point } from '../src/arena'
import { floorHeight, ridgeGates } from '../src/basinLayout'
import { basin, coast } from '../src/catalog'
import { makePads } from '../src/combat'
import { missions as allMissions, rescueId } from '../src/encounters'
import { arenaDepth, arenaRadius } from '../src/roster'
import { fleet, rides } from '../src/vehicles'

const missions = allMissions.slice(0, rescueId)
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

it('introduces the titan in the basin and saves the biggest wave for the finale', () => {
  expect(missions.map((m) => m.map)).toEqual([coast, basin, 2])
  const waves = missions.flatMap((m) => m.stages.map((stage) => stage.enemies))
  expect(waves.map((w) => w.filter((e) => e.kind === 'titan').length)).toEqual([
    0, 0, 0, 0, 0, 1, 0, 0, 1,
  ])
  expect(waves.at(-1)).toHaveLength(7)
})

describe.each(missions)('$name', ({ map, start, stages }) => {
  const radius = arenaRadius(4, map)
  const depth = arenaDepth(radius, map)
  const blocks = terrain(map, radius)
  const vehicles = fleet(depth, map)
  const pads = makePads(blocks, map, radius)
  const gates = map === basin ? ridgeGates(radius) : []
  const path = [start, ...stages.map((s) => s.target)]

  it('keeps actors and encounter locations on the surface and clear of obstacles', () => {
    for (const p of [...path, ...stages.flatMap((stage) => stage.enemies.map((e) => e.p))]) {
      const label = JSON.stringify(p)
      expect(p.y, label).toBeCloseTo(floorHeight(blocks, p.x, p.z))
      expect(Math.abs(p.x), label).toBeLessThan(radius - 1.5)
      expect(Math.abs(p.z), label).toBeLessThan(depth - 1.5)
      const floor = 16 - trace(pt(p.x, 16, p.z), pt(0, -1), blocks, 18, 1.4)
      expect(floor, label).toBeCloseTo(p.y + (map === basin ? 1.4 : 0), 1)
      for (const pad of pads) expect(distance(p, pad.p), label).toBeGreaterThan(2.1)
      for (const v of vehicles)
        expect(distance(v.p, p), label).toBeGreaterThan(rides[v.kind].radius + 1)
      for (const gate of gates)
        for (const portal of [gate.entry, gate.exit])
          expect(distance(p, portal), label).toBeGreaterThan(2.1)
    }
  })
  it('provides a continuous walking route between encounter locations', () => {
    expect(stages).toHaveLength(3)
    for (const [index, { target }] of stages.entries()) {
      const from = path[index],
        delta = sub(target, from)
      expect(target.z).toBeLessThan(from.z - 10)
      const samples = Math.ceil(len(delta) / 0.25)
      let y = from.y
      for (let n = 1; n <= samples; n++) {
        const point = add(from, delta, n / samples)
        const height = floorHeight(blocks, point.x, point.z)
        const ground = 16 - trace(pt(point.x, 16, point.z), pt(0, -1), blocks, 18, 0.53)
        expect(ground).toBeCloseTo(height + (map === basin ? 0.53 : 0), 1)
        expect(Math.abs(height - y)).toBeLessThan(0.245)
        for (const v of vehicles)
          expect(distance(point, v.p)).toBeGreaterThan(rides[v.kind].radius + 0.25)
        y = height
      }
    }
  })
  it('opens each stage on a visible encounter without stacking opponents', () => {
    for (const [index, { name, enemies, target }] of stages.entries()) {
      expect(enemies.length).toBeGreaterThanOrEqual(3)
      expect(enemies.length).toBeLessThanOrEqual(7)
      const from = path[index],
        eye = add(from, pt(0, rangerFit.camera))
      let visible = 0
      for (const [i, { kind, p }] of enemies.entries()) {
        const gap = distance(from, p)
        expect(gap, name).toBeGreaterThan(7)
        expect(distance(p, target), name).toBeGreaterThan(2.5)
        for (const other of enemies.slice(i + 1))
          expect(distance(p, other.p), name).toBeGreaterThan(2.8)
        if (gap < 9 || gap > 14 || from.z <= p.z || Math.abs(p.x - from.x) > (from.z - p.z) * 0.35)
          continue
        const delta = sub(add(p, pt(0, kind === 'wraith' ? 3 : 1.1)), eye)
        const d = len(delta),
          dir = add(pt(), delta, 1 / d)
        if (trace(eye, dir, blocks, d, 0.2) < d - 0.03) continue
        const obscured = vehicles.some((v) => {
          const t = (v.p.z - eye.z) / dir.z
          if (t < 0 || t > d) return false
          const at = add(eye, dir, t)
          return Math.abs(at.x - v.p.x) < 1.7 && at.y < 2.6
        })
        if (!obscured) visible++
      }
      expect(visible, name).toBeGreaterThanOrEqual(index === 0 ? 2 : 1)
    }
  })
})
