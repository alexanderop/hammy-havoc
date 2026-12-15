import * as T from 'three'

// Roughness and metalness travel with each part through geometry merging.
// A palette belongs to a model so the same colour can serve different roles.
const finishes = {
  paint: [0.32, 0.08],
  rubber: [0.94, 0],
  fabric: [0.86, 0],
  graphite: [0.41, 0.52],
  brushed: [0.27, 0.88],
  polished: [0.18, 0.95],
  glass: [0.13, 0],
} as const
export type Finish = keyof typeof finishes
export type Palette = Readonly<Record<string, Finish>>

export function bakeFinish(geo: T.BufferGeometry, color: T.Color, finish: Finish) {
  const [roughness, metalness] = finishes[finish]
  // The original swatches represent diffuse paint. Bare metals use their
  // lighter specular reflectance as the base colour instead.
  if (metalness > 0.8) color.setRGB(Math.sqrt(color.r), Math.sqrt(color.g), Math.sqrt(color.b))
  if (finish === 'graphite') color.multiplyScalar(1.7)
  bakeSurface(geo, roughness, metalness)
}

export function bakeSurface(geo: T.BufferGeometry, roughness: number, metalness: number) {
  const data = new Uint8Array(geo.attributes['position'].count * 2)
  for (let i = 0; i < data.length; i += 2) {
    data[i] = Math.round(roughness * 255)
    data[i + 1] = Math.round(metalness * 255)
  }
  geo.setAttribute('surface', new T.BufferAttribute(data, 2, true))
}

export function surfaceMaterial() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 surface; varying vec2 vSurface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vSurface=surface;',
      )
    shader.fragmentShader =
      'varying vec2 vSurface;\n' +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurface.x;')
        .replace(
          '#include <metalnessmap_fragment>',
          `
          float metalnessFactor=vSurface.y;
          // Keep the metal visible during sky loading and on devices without HDR.
          #ifndef USE_ENVMAP
            metalnessFactor*=.5;
          #endif
        `,
        )
  }
  return mat
}
