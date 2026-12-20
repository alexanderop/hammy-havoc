import * as T from 'three'
import { expect, it } from 'vitest'
import type { Block } from '../src/arena'
import { grenadeTracerWarmup, grenadeView } from '../src/grenadeView'
import { ImpactMarks } from '../src/impacts'
import { dispose } from '../src/sculpt'

// Optics compiles the scene once before the match clock starts. The first wall
// scar and the first grenade trail must reuse those programs, or the link lands
// mid-combat as a 30-60 ms hitch.
it('links wall scars and grenade trails before the first hit', () => {
  const renderer = new T.WebGLRenderer()
  renderer.setSize(64, 64)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 50)
  camera.position.set(0, 1, 5)
  const wall: Block = { x: 0, z: 0, w: 2, d: 2, h: 2, breakable: 'wood' }
  const marks = new ImpactMarks(scene, [wall])
  scene.add(grenadeTracerWarmup())
  renderer.compile(scene, camera)
  renderer.render(scene, camera)
  const warmed = renderer.info.programs?.length ?? 0

  marks.strike(wall, { x: 1, y: 1, z: 0 })
  // Sticky trails reuse the programs warmed with a Pop tracer.
  const live = grenadeView('jelly')
  const [, ribbon, halo] = live.group.children
  if (!ribbon || !halo) throw new TypeError('missing grenade tracer')
  scene.add(ribbon, halo)
  renderer.render(scene, camera)

  expect(renderer.info.programs?.length).toBe(warmed)
  marks.dispose()
  dispose(live.group)
  dispose(scene)
  renderer.dispose()
})
