import * as T from 'three'
import { afterEach, expect, it } from 'vitest'
import { mapLook } from '../src/mapLook'
import { Game } from '../src/game'
import { graphics } from '../src/graphics'
import { compileArena } from '../src/maps/compiler'
import { arenas, layouts } from '../src/maps/registry'
import { world } from '../src/world'

const renderer = new T.WebGLRenderer()
renderer.setSize(160, 120)
const errors: string[] = []
renderer.debug.onShaderError = (gl, program) =>
  errors.push(gl.getProgramInfoLog(program) ?? 'shader error')
afterEach(() => {
  errors.length = 0
})

function open(map: number) {
  const selection = [...layouts()].find((l) => l.map === map)!
  const layout = compileArena(selection)
  const game = new Game({
    ...selection,
    online: false,
    room: '',
    skin: 0,
    level: 1,
    name: 'Pip',
  })
  const scene = new T.Scene()
  const arena = world(scene, layout)
  const camera = new T.PerspectiveCamera(70, 4 / 3, 0.1, 400)
  return { scene, arena, camera, state: game.state }
}

const living = arenas.flatMap((a, map) => (mapLook(a).climate ? [[a.name, map] as const] : []))

it.each(living)('%s compiles and draws the living layer across profiles', (_, map) => {
  const { scene, arena, camera, state } = open(map)
  camera.position.set(0, 1.6, 4)
  camera.lookAt(0, 1, 0)
  for (const profile of ['Balanced', 'Mobile'] as const) {
    arena.setQuality(graphics(profile, false, false, false))
    for (let t = 0; t < 0.1; t += 1 / 30) {
      arena.update(t, camera, renderer, false, state)
      renderer.render(scene, camera)
    }
  }
  expect(errors).toEqual([])
  expect(scene.getObjectByName('ambient')).toBeDefined()
  arena.dispose()
  expect(scene.getObjectByName('ambient')).toBeUndefined()
})

it('shades the Skyfall floor softly without blacking out a pilot', () => {
  const map = arenas.findIndex((a) => a.look === 'skyfall')
  const { scene, arena, camera, state } = open(map)
  camera.position.set(0, 26, 0.01)
  camera.lookAt(0, 0, 0)
  arena.update(0, camera, renderer, false, state)
  const shade = scene.getObjectByName('ambient-shade')!
  const target = new T.WebGLRenderTarget(160, 120)
  function capture() {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    const pixels = new Uint8Array(160 * 120 * 4)
    renderer.readRenderTargetPixels(target, 0, 0, 160, 120, pixels)
    return pixels
  }
  shade.visible = false
  const clear = capture()
  shade.visible = true
  const shaded = capture()
  let darker = 0,
    deepest = 1
  for (let i = 0; i < clear.length; i += 4) {
    const before = clear[i] + clear[i + 1] + clear[i + 2]
    const after = shaded[i] + shaded[i + 1] + shaded[i + 2]
    if (before < 60) continue
    if (after < before - 6) darker++
    deepest = Math.min(deepest, after / before)
  }
  // Clouds cover part of the court, never all of it, and stay a soft shadow.
  expect(darker).toBeGreaterThan(160 * 120 * 0.05)
  expect(darker).toBeLessThan(160 * 120 * 0.85)
  expect(deepest).toBeGreaterThan(0.6)
  expect(errors).toEqual([])
  target.dispose()
  arena.dispose()
})
