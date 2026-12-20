import { bakeGround } from '../../rendering/ground'
import * as T from 'three'
import type { Block } from '../../arena'
import { paint, randomSequence, texture } from '../../surface'
import { pool } from './definition'

export const coral = '#fb443d',
  blue = '#1564cc',
  marine = '#103660',
  gold = '#ffb411',
  ivory = '#fff6db',
  skyBlue = '#34cbdb'
export const both = [-1, 1]
export const team = (z: number) => (z > 0 ? coral : blue)

export function deck(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const c = paint(2048),
    rand = randomSequence(974)
  c.translate(1024, 1024)
  c.scale(1024 / r, 1024 / d)
  c.fillStyle = '#74879a'
  c.fillRect(-r, -d, 2 * r, 2 * d)
  for (let x = -r; x < r; x++)
    for (let z = -d; z < d; z++) {
      const end = Math.abs(z + 0.5) > d - 8.5
      c.fillStyle = end ? (z > 0 ? '#ec8268' : '#5a9cdf') : '#f3e8d1'
      c.fillRect(x + 0.013, z + 0.013, 0.974, 0.974)
      c.fillStyle = 'rgba(56,74,93,' + rand() * 0.1 + ')'
      c.fillRect(x + 0.013, z + 0.013, 0.974, 0.974)
    }
  // Recessed gutter and a contrasting ceramic lip around the water.
  for (const [inset, color] of [
    [0.85, marine],
    [0.77, '#8eabb3'],
    [0.47, ivory],
    [0.12, blue],
  ] as const) {
    c.fillStyle = color
    c.fillRect(-pool.x - inset, -pool.z - inset, 2 * (pool.x + inset), 2 * (pool.z + inset))
  }
  c.fillStyle = marine
  for (const sign of both) {
    for (let i = -pool.x - 0.7; i < pool.x + 0.7; i += 0.14)
      c.fillRect(i, sign * (pool.z + 0.49), 0.054, sign * 0.27)
    for (let i = -pool.z - 0.7; i < pool.z + 0.7; i += 0.14)
      c.fillRect(sign * (pool.x + 0.49), i, sign * 0.27, 0.054)
    c.save()
    if (sign < 0) c.rotate(Math.PI)
    for (let i = -1; i <= 1; i++) {
      c.fillStyle = team(sign)
      c.fillRect(i * 4 - 1.6, pool.z + 0.93, 3.2, 0.92)
      c.fillStyle = 'white'
      c.textAlign = 'center'
      c.font = '900 .69px sans-serif'
      c.fillText('0' + (i + 2), i * 4, pool.z + 1.63)
    }
    c.restore()
  }
  for (const sign of both) {
    c.save()
    c.rotate((sign * Math.PI) / 2)
    c.textAlign = 'center'
    c.fillStyle = marine
    c.font = '900 .42px sans-serif'
    for (const z of [-8, 0, 8]) c.fillText('1.0 m   •   NO DIVING', z, pool.x + 1.44)
    c.restore()
  }
  const geometry = new T.PlaneGeometry(r * 2, d * 2, 3, 3)
  const xs = [-r, -pool.x, pool.x, r],
    zs = [-d, -pool.z, pool.z, d]
  for (let i = 0; i < 16; i++) {
    const x = xs[i % 4],
      z = zs[Math.floor(i / 4)]
    geometry.attributes['position'].setXYZ(i, x, -z, 0)
    geometry.attributes['uv'].setXY(i, 0.5 + x / (2 * r), 0.5 - z / (2 * d))
  }
  const indices = Array.from(geometry.getIndex()!.array)
  // Omit both triangles of the centre cell of the 3 × 3 deck.
  indices.splice(4 * 6, 6)
  geometry.setIndex(indices)
  const floor = new T.Mesh(
    geometry,
    new T.MeshPhysicalMaterial({
      map: texture(c),
      roughness: 0.71,
      clearcoat: 0.22,
      clearcoatRoughness: 0.29,
    }),
  )
  bakeGround(floor.material, blocks, r, d, { ...pool, color: 'rgba(0,120,160,.021)' })
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  return floor.material
}

// Project ceramic grout in world space so the seams line up on adjoining walls.
export function tileMaterial(m: T.MeshPhongMaterial) {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 tilePosition; varying vec3 tileAxis;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n tilePosition=position; tileAxis=abs(normal);',
      )
    shader.fragmentShader =
      'varying vec3 tilePosition; varying vec3 tileAxis;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 tile = (tileAxis.x>.5 ? tilePosition.zy : tileAxis.y>.5 ? tilePosition.xz : tilePosition.xy)*2.;
      vec2 grad = max(fwidth(tile),vec2(.0001));
      vec2 dist = abs(fract(tile+.5)-.5);
      vec2 line = 1.-smoothstep(vec2(.0),grad+.019,dist);
      float grout = max(line.x,line.y)*(1.-smoothstep(.22,.75,max(grad.x,grad.y)));
      float fleck = fract(sin(dot(floor(tile),vec2(12.45,87.36)))*581.26);
      diffuseColor.rgb *= (1.-.33*grout)*(.94+.06*fleck);
    `,
      )
  }
}
