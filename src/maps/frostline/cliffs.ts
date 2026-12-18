import * as T from 'three'
import { randomSequence } from '../../surface'

// Cross sections share a fracture pattern. A different lean, width and broken
// crown on each spur lets the skyline change with the player's elevation.
export function seracs(scene: T.Scene) {
  const rand = randomSequence(931)
  const verts: number[] = [],
    indices: number[] = [],
    uv: number[] = [],
    tips: number[] = []
  function peak(
    x: number,
    z: number,
    top: number,
    radius: number,
    lean: number,
    depth: number,
    icicle = false,
  ) {
    const facets = icicle ? 5 : 9,
      stride = facets + 1
    const base = verts.length / 3,
      rotation = rand() * 6.28,
      offset = rand()
    const breakage = Array.from({ length: facets }, () => 0.65 + 0.6 * rand())
    const slope = rand() - 0.5
    const layers = icicle
      ? [
          [0, 1],
          [0.21, 0.92],
          [0.78, 0.41],
          [1, 0.02],
        ]
      : [
          [0, 1.3],
          [0.42, 0.97],
          [0.75, 0.79],
          [0.9, 0.45],
          [1, 0.035],
          [1.01, 0],
        ]
    for (const [j, [height, width]] of layers.entries()) {
      for (let i = 0; i <= facets; i++) {
        const a = i % facets,
          theta = rotation + (a * 2 * Math.PI) / facets
        const reach = radius * width * (breakage[a] + 0.11 * Math.sin(74 * a + j * 2))
        const dx = reach * Math.sin(theta),
          dz = reach * Math.cos(theta)
        const y = icicle
          ? top - depth * height
          : top - depth * (1 - height) + height * (slope * dx + dz * 0.46)
        verts.push(x + dx + height * lean, y, z + dz * 0.76)
        tips.push(icicle ? 1 - height : height)
        uv.push(offset + (i / facets) * 0.98, (icicle ? 0.32 : 1) * height)
        if (j && i) {
          const n = base + j * stride + i
          indices.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
        }
      }
    }
  }

  for (const [x, z, height, r] of [
    [-51, -22, 24, 9],
    [-36, -38, 11, 7],
    [48, -35, 26, 10],
    [38, -14, 13, 6],
    [52, 9, 24, 12],
    [39, 31, 16, 7],
    [-48, 22, 29, 11],
    [-31, 43, 12, 8],
    [24, 56, 9, 8],
  ]) {
    const lean = (rand() - 0.5) * 8
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        spread = i ? (0.48 + rand() * 0.83) * r : 0
      const top = height - (i ? rand() * height * 0.96 : 0)
      peak(
        x + spread * Math.cos(a),
        z + spread * Math.sin(a),
        top,
        r * (i ? 0.27 + 0.44 * rand() : 1),
        lean + rand() * 2,
        top + 19,
      )
    }
  }

  // Ice clings to the outside of the piers, below the lowest walkable surface.
  for (const k of [-1, 1]) {
    for (const [x, z, span, along] of [
      [17.6, 21.5, 6, 0],
      [20.6, 10, 7, 1],
      [17.5, -5.7, 6, 0],
      [10, -4.59, 6.6, 0],
      [0, 27.7, 13, 0],
      [5.7, 2.4, 5, 1],
    ]) {
      for (let j = 0; j < 13; j++) {
        const delta = span * (j / 13 - 0.5)
        peak(
          k * (x + (along ? 0 : delta)),
          k * (z + (along ? delta : 0)),
          -0.77,
          0.27 + rand() * 0.48,
          (rand() - 0.5) * 0.58,
          1.2 + rand() ** 2 * 5.4,
          true,
        )
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('crown', new T.Float32BufferAttribute(tips, 1))
  geo.setIndex(indices)
  const map = new T.TextureLoader().load('art/frostline-serac.webp')
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  const material = new T.MeshBasicMaterial({ map, side: T.DoubleSide, fog: false })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float crown; varying vec3 ice; varying vec3 glacierPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      glacierPos=position; ice=vec3(crown,position.y,length(cameraPosition-position));
    `,
      )
    shader.fragmentShader =
      'varying vec3 ice; varying vec3 glacierPos;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 face=normalize(cross(dFdx(glacierPos),dFdy(glacierPos)));
      float sun=max(0.,dot(face,normalize(vec3(-.72,.44,-.91))));
      float peak=smoothstep(.78,1.03,ice.x+diffuseColor.g*.073);
      vec3 tint=mix(vec3(.12,.25,.5),vec3(.39,.6,.87),smoothstep(.42,.93,ice.x));
      vec3 stone=diffuseColor.rgb*tint+vec3(.012,.025,.073);
      stone*=.66+.48*max(face.y,0.)+.45*sun;
      stone+=peak*vec3(.92,.44,.28)*(.12+diffuseColor.g)*(.25+sun);
      float haze=smoothstep(18.,85.,ice.z)*.26;
      outgoingLight=mix(stone,vec3(.44,.38,.63),haze);
      outgoingLight=mix(vec3(.45,.44,.73),outgoingLight,smoothstep(-14.,3.,ice.y));
      #include <opaque_fragment>`,
      )
  }
  scene.add(new T.Mesh(geo, material))
}
