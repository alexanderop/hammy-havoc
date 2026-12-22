import * as T from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { teamColors } from '../src/flags'
import { mapLook, mapLooks } from '../src/mapLook'
import { optics } from '../src/optics'
import type { Look } from '../src/rendering/grade'

const size = 96
let cleanup: (() => void) | undefined
afterEach(() => cleanup?.())

it.each([...mapLooks].map(([name, { grade }]) => [name, grade] as const))(
  'grades %s in the composite pass and keeps both teams apart',
  (_, look) => {
    const errors = vi.spyOn(console, 'error')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const renderer = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true })
    renderer.setSize(size, size, false)
    const scene = new T.Scene()
    scene.background = new T.Color(look.haze.color)
    scene.add(new T.HemisphereLight(look.sky, look.ground, 1.1 * look.light[1]))
    const sun = new T.DirectionalLight(look.sun, 2.2 * look.light[0])
    sun.position.set(-3, 6, 4)
    scene.add(sun)
    const floor = new T.Mesh(
      new T.PlaneGeometry(20, 20),
      new T.MeshStandardMaterial({ color: 0x8a8a8a }),
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)
    const players = teamColors.map((color, i) => {
      const body = new T.Mesh(
        new T.BoxGeometry(1, 2, 1),
        new T.MeshStandardMaterial({ color, roughness: 0.6 }),
      )
      body.position.set(i ? 0.9 : -0.9, 1, 0)
      scene.add(body)
      return body
    })
    const lens = new T.PerspectiveCamera(50, 1, 0.1, 200)
    lens.position.set(0, 1.2, 5)
    lens.lookAt(0, 1, 0)
    const neutral: Look = {
      ...look,
      split: [0, 0],
      contrast: 0,
      vibrance: 0,
      haze: { ...look.haze, amount: 0 },
      contact: { strength: 0.145, tint: [1, 1, 1] },
    }
    const gl = renderer.getContext()
    const sample = (x: number, y: number) => {
      const p = new Uint8Array(4)
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p)
      return new T.Color(p[0] / 255, p[1] / 255, p[2] / 255).getHSL({ h: 0, s: 0, l: 0 })
    }
    const project = (body: T.Mesh) => {
      const at = body.position.clone().project(lens)
      return [Math.round((at.x * 0.5 + 0.5) * size), Math.round((at.y * 0.5 + 0.5) * size)] as const
    }
    const shoot = (grade: Look) => {
      const pass = optics(renderer, new T.Vector3(...look.balance), grade)
      pass.render(scene, lens, 1, false)
      const teams = players.map((body) => sample(...project(body)))
      pass.dispose()
      return teams
    }
    cleanup = () => {
      for (const body of players) body.geometry.dispose()
      floor.geometry.dispose()
      renderer.dispose()
      errors.mockRestore()
    }
    const before = shoot(neutral)
    const after = shoot(look)
    expect(errors).not.toHaveBeenCalled()
    const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b)) * 360
    after.forEach((team, i) => {
      expect(hueGap(team.h, before[i].h)).toBeLessThan(5)
      expect(team.s).toBeGreaterThan(before[i].s * 0.9)
      expect(Math.abs(team.l - before[i].l)).toBeLessThan(0.08)
    })
    // Night lights already pull the teams closer; the grade must not pull further.
    const gap = hueGap(after[0].h, after[1].h)
    expect(gap).toBeGreaterThan(hueGap(before[0].h, before[1].h) - 3)
    expect(gap).toBeGreaterThan(120)
  },
)

it('blurs only the backdrop behind the finale subject and stays sharp elsewhere', () => {
  const errors = vi.spyOn(console, 'error')
  // Large enough that the blur radius, which scales with height, spans pixels.
  const size = 384
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const renderer = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true })
  renderer.setSize(size, size, false)
  const scene = new T.Scene()
  scene.add(new T.AmbientLight(0xffffff, 3))
  const stripes = new T.DataTexture(
    new Uint8Array(
      Array.from({ length: 128 }, (_, i) =>
        (i >> 1) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255],
      ).flat(),
    ),
    128,
    1,
  )
  stripes.needsUpdate = true
  const wall = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshBasicMaterial({ map: stripes, color: 0x808080 }),
  )
  wall.position.z = -30
  const subject = new T.Mesh(
    new T.BoxGeometry(1, 2, 1),
    new T.MeshBasicMaterial({ color: 0xc03020 }),
  )
  scene.add(wall, subject)
  const lens = new T.PerspectiveCamera(50, 1, 0.1, 200)
  lens.position.set(0, 0, 4)
  lens.lookAt(0, 0, 0)
  lens.updateMatrixWorld()
  const gl = renderer.getContext()
  const pass = optics(renderer, new T.Vector3(1, 1, 1), mapLook({ look: 'skyfall' }).grade)
  const shoot = (reduced: boolean, focus = 0, blend = 0) => {
    pass.render(scene, lens, 1, reduced, 0, focus, blend)
    const pixels = new Uint8Array(size * size * 4)
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return pixels
  }
  // Mean absolute change per channel over a pixel rectangle.
  const change = (a: Uint8Array, b: Uint8Array, x0: number, x1: number, y0: number, y1: number) => {
    let total = 0
    let count = 0
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        for (let c = 0; c < 3; c++, count++)
          total += Math.abs(a[(y * size + x) * 4 + c] - b[(y * size + x) * 4 + c])
    return total / count
  }
  cleanup = () => {
    pass.dispose()
    stripes.dispose()
    wall.geometry.dispose()
    subject.geometry.dispose()
    renderer.dispose()
    errors.mockRestore()
  }
  const sharp = shoot(false)
  const finale = shoot(false, 3.5, 1)
  expect(errors).not.toHaveBeenCalled()
  // Gameplay passes no focus, and reduced profiles ignore it.
  expect(change(shoot(false, 0, 1), sharp, 0, size, 0, size)).toBe(0)
  expect(change(shoot(true, 3.5, 1), shoot(true), 0, size, 0, size)).toBe(0)
  // The striped backdrop softens while the subject's centre and edges stay put.
  expect(change(finale, sharp, 0, 80, 0, size)).toBeGreaterThan(8)
  expect(change(finale, sharp, 176, 208, 120, 264)).toBe(0)
  const edge = Math.round(size / 2 - (0.5 / (3.5 * Math.tan((25 * Math.PI) / 180))) * (size / 2))
  expect(change(finale, sharp, edge + 2, edge + 6, 120, 264)).toBe(0)
  // No red halo: the neutral backdrop beside the subject stays neutral.
  let tint = 0
  for (let y = 120; y < 264; y++)
    for (let x = edge - 3; x < edge; x++)
      tint = Math.max(tint, finale[(y * size + x) * 4] - finale[(y * size + x) * 4 + 1])
  expect(tint).toBeLessThan(12)
})
