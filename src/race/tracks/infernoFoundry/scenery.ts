import * as T from 'three'
import { Shapes } from '../../../shapes'
import { mount, scatter, section } from '../../trackKit/props'
import type { Course } from '../compiler'

export function forge(scene: T.Scene, track: Course) {
  const tower = new Shapes()
  tower.cylinder(0, -9, 0, 6, 93, '#39243e', 10, 8)
  for (let j = 0; j < 5; j++) tower.cylinder(0, j * 7, 0, 8.5, 2, '#ff7b13', 8.5, 8)
  tower.cylinder(0, 37, 0, 9, 5, '#201e34', 9, 8)
  tower.cylinder(0, 45, 0, 0, 16, '#ffbf35', 6, 7)
  const chimneys: number[][] = []
  for (let d = 90; d < track.length - 80; d += 37) {
    const k = d % 74 === 16 ? -1 : 1
    if (Math.abs(track.gap(d, section(track, 'Crater'))) < 115) continue
    chimneys.push([d, k * 35, -3, 1 + 0.32 * Math.sin(d), 0])
  }
  scatter(scene, track, tower, chimneys)
  const crater = mount(scene, track, section(track, 'Crater') + 82, 72, -6)
  const cone = new Shapes()
  cone.cylinder(0, 10, 0, 23, 101, '#492439', 48, 10)
  cone.cylinder(0, 62, 0, 24, 5, '#ff5317', 26, 10)
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6
    cone.cylinder(16 * Math.sin(a), 70, 16 * Math.cos(a), 1, 19 + 9 * Math.sin(j), '#ffb81b', 5, 7)
  }
  cone.finish(crater)
  const furnace = section(track, 'Furnace')
  const sleeves: number[][] = []
  for (let d = furnace; d < furnace + 181; d += 8) sleeves.push([d, 0, 0, 1, 0])
  const duct = new Shapes()
  const shell = duct.piece(new T.CylinderGeometry(18, 18, 10, 16, 1, true), 0, 1, 0, '#8b3422')
  shell.rotation.x = Math.PI / 2
  // Bake inward-facing triangles before instancing the tunnel.
  shell.scale.x = -1
  scatter(scene, track, duct, sleeves)
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(0.66),
    new T.MeshBasicMaterial({ color: '#ffd73a' }),
    216,
  )
  crater.add(sparks)
  const matrix = new T.Matrix4()
  sparks.frustumCulled = false
  return (time: number) => {
    for (let i = 0; i < sparks.count; i++) {
      const t = (time * 0.46 + i * 0.217) % 1
      sparks.setMatrixAt(
        i,
        matrix.makeTranslation(
          Math.sin(i) * t * 54,
          64 + 210 * t * (1 - t) - 50 * t,
          Math.cos(i) * t * 54,
        ),
      )
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}
