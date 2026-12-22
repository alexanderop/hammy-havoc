import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { teamColors } from '../src/flags'
import { colorTable, gradeColor, tableSize, type Look } from '../src/rendering/grade'
import { mapLook, mapLooks } from '../src/mapLook'

type RGB = readonly [number, number, number]
// Mission looks may borrow the grade of an arena. Check each grade once.
const entries = [...new Map([...mapLooks].map(([name, { grade }]) => [grade, name] as const))].map(
  ([grade, name]) => [name, grade] as const,
)
const pool = mapLook({ look: 'splash' }).grade

function lit(look: Look, rgb: RGB, light: number): RGB {
  const [r, g, b] = look.balance
  return [rgb[0] * light * r, rgb[1] * light * g, rgb[2] * light * b]
}
const render = (look: Look, rgb: RGB, light: number) => gradeColor(look, lit(look, rgb, light))
function hsl(rgb: RGB) {
  return new T.Color()
    .setRGB(...rgb, T.LinearSRGBColorSpace)
    .getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace)
}
function linear(css: string): RGB {
  const c = new T.Color(css)
  return [c.r, c.g, c.b]
}
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b)) * 360

describe.each(entries)('the %s grade', (_, look) => {
  it('keeps both team colours on hue and saturated in sun and shade', () => {
    for (const light of [0.9, 0.3]) {
      const [red, blue] = teamColors.map((css) => {
        const before = hsl(lit(look, linear(css), light))
        const after = hsl(render(look, linear(css), light))
        expect(hueGap(before.h, after.h)).toBeLessThan(6)
        expect(after.s).toBeGreaterThan(before.s * 0.9)
        return after
      })
      expect(hueGap(red.h, blue.h)).toBeGreaterThan(150)
    }
  })

  it('keeps a neutral ramp ordered and close to its exposure', () => {
    let previous = -1
    for (let v = 0; v <= 1; v += 1 / 32) {
      const [r, g, b] = gradeColor(look, [v, v, v])
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
      expect(y).toBeGreaterThanOrEqual(previous - 1e-6)
      previous = y
    }
    const [r, g, b] = gradeColor(look, [0.18, 0.18, 0.18])
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(0.18, 1)
  })

  it('stays inside safe light scaling and haze limits', () => {
    for (const scale of look.light) expect(Math.abs(scale - 1)).toBeLessThanOrEqual(0.1)
    expect(look.haze.amount).toBeLessThanOrEqual(0.25)
    expect(look.haze.start).toBeGreaterThanOrEqual(18)
    expect(look.contact.strength).toBeLessThanOrEqual(0.2)
  })
})

it('gives every theme a distinct look on shared probe colours', () => {
  const probes: RGB[] = [
    [0.18, 0.18, 0.18],
    [0.05, 0.05, 0.05],
    [0.6, 0.6, 0.6],
    [0.12, 0.3, 0.08],
    [0.45, 0.3, 0.16],
  ]
  const signature = (look: Look) =>
    probes.flatMap((p) => render(look, p, 1).map((v) => Math.sqrt(v)))
  const all = entries.map(([, look]) => signature(look))
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const gap = Math.max(...all[i].map((v, k) => Math.abs(v - all[j][k])))
      expect(gap, `${entries[i][0]} vs ${entries[j][0]}`).toBeGreaterThan(0.012)
    }
})

it('bakes the table in square-root space for the composite pass to square back', () => {
  const lut = colorTable(pool)
  const n = tableSize
  expect(lut.image.width).toBe(n)
  const bytes = lut.image.data
  if (!(bytes instanceof Uint8Array)) throw new TypeError('expected 8-bit table data')
  const at = (r: number, g: number, b: number) => 4 * (r + n * (g + n * b))
  for (const [r, g, b] of [
    [3, 3, 3],
    [n - 1, 4, 9],
    [6, 12, 2],
  ]) {
    const v = (i: number) => (i / (n - 1)) ** 2
    const expected = gradeColor(pool, [v(r), v(g), v(b)])
    const i = at(r, g, b)
    for (let c = 0; c < 3; c++) expect((bytes[i + c] / 255) ** 2).toBeCloseTo(expected[c], 2)
  }
  lut.dispose()
})
