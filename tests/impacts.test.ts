import { expect, it } from 'vitest'
import { impactSurface } from '../src/impacts'
import { mapLook } from '../src/mapLook'
import { basinDepth, type Terrain } from '../src/basinLayout'

it('chooses impact debris at the delivered hit and ignores shots ending in open air', () => {
  const block = { x: 0, z: 0, w: 4, d: 4, h: 3 }
  const p = { x: 2.01, y: 1.4, z: 0 }
  expect(impactSurface([{ ...block, kind: 'rock' }], mapLook({ look: 'tidebreak' }), p)).toEqual({
    kind: 'stone',
    ground: false,
  })
  expect(impactSurface([{ ...block, kind: 'cargo' }], mapLook({ look: 'neon' }), p)).toEqual({
    kind: 'metal',
    ground: false,
  })
  expect(impactSurface([{ ...block, bottom: 2 }], mapLook({ look: 'neon' }), p)).toBeUndefined()
  expect(impactSurface([], mapLook({ look: 'tidebreak' }), p)).toBeUndefined()
  expect(impactSurface([], mapLook({ look: 'tidebreak' }), { ...p, y: 0 })).toEqual({
    kind: 'sand',
    ground: true,
  })
})

it('only places ground impacts on the raised terrain in Sunspire', () => {
  const terrain: Terrain = []
  terrain.basinRadius = 100
  const p = { x: 0, y: 2.3, z: basinDepth(100) * 0.36 }
  expect(impactSurface(terrain, mapLook({ look: 'sunspire' }), p)).toEqual({
    kind: 'sand',
    ground: true,
  })
  expect(impactSurface(terrain, mapLook({ look: 'sunspire' }), { ...p, y: 0 })).toBeUndefined()
})
