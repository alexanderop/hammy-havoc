import * as T from 'three'
import type { Shapes } from './shapes'

const { sin, cos, PI } = Math
type Rib = [x: number, y: number, z: number, height: number, depth: number]

export function foil(parts: Shapes, side: number, color: string, ribs: Rib[]) {
  const pos: number[] = [],
    tri: number[] = []
  const n = 14
  for (let i = 0; i < ribs.length; i++) {
    const [x, y, z, h, d] = ribs[i]
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * PI) / n
      pos.push(side * x, y + h * cos(a) - 0.11 * h * sin(a), z + d * sin(a))
      if (i === 0) continue
      const u = (i - 1) * n + j,
        v = (i - 1) * n + ((j + 1) % n)
      if (side > 0) tri.push(u, v, u + n, v, v + n, u + n)
      else tri.push(u, u + n, v, v, u + n, v + n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  parts.piece(geo, 0, 0, 0, color)
}

export function plume(
  length: number,
  width: number,
  color: string,
  wind: { value: number },
  wake = false,
) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { wind, tint: { value: new T.Color(color) } },
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform float wind;
      uniform vec3 tint;
      void main(){
        float wave=pow(.5+.5*cos(coord.y*20.+wind*4.),6.);
        float ribs=pow(.5+.5*sin(coord.x*125.664+wind+sin(wind*2.+4.*coord.y)),9.);
        float strength=(.26+.26*wave+.39*ribs)*coord.y*coord.y;
        gl_FragColor=vec4(tint,strength);
        #include <colorspace_fragment>
      }
    `,
  })
  const g = new T.CylinderGeometry(width, wake ? 0.018 : width * 1.72, length, 32, 1, true)
  g.translate(0, -length * 0.5, 0)
  return new T.Mesh(g, material)
}
