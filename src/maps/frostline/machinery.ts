import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Shapes } from '../../shapes'
import type { Block } from '../../arena'

const navy = '#1a2338',
  rim = '#8896ae',
  gold = '#dc8245',
  arc = '#87fbff'
const sides = [-1, 1]
const tiles = { hatch: [0, 1], intake: [1, 1], pipes: [0, 0], vent: [1, 0] }

// Keep the housings, the insets and their UVs on the same panel grid.
// The inset is set just ahead of the metal backing, within the bevel.
export function machinery(scene: T.Scene, s: Shapes, lights: Shapes) {
  const sheets: T.PlaneGeometry[] = []
  function sheet(
    kind: keyof typeof tiles,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    pitch = 0,
  ) {
    const g = new T.PlaneGeometry(w, h)
    const [u, v] = tiles[kind],
      uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u * 0.5 + 0.006 + uv.getX(i) * 0.488, v * 0.5 + 0.006 + uv.getY(i) * 0.488)
    }
    g.rotateX(pitch)
    g.rotateY(yaw)
    g.translate(x, y, z)
    sheets.push(g)
  }

  function panel(b: Block, side: number, j: number, count: number) {
    const { x, z, w, d, h, bottom = 0, kind } = b
    const wide = w > d
    const span = Math.max(w, d) / count
    const size = h - bottom
    if (size < 2.8 || span < 1.38 || kind === 'screen' || kind === 'station' || kind === 'tower')
      return
    const along = span * (j + 0.5 - count / 2)
    const face = side * (Math.min(w, d) / 2 + 0.076)
    const px = x + (wide ? along : face),
      pz = z + (wide ? face : along)
    const yaw = wide ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2
    const inner = wide ? side * z < 0 : side * x < 0
    const intake = kind === 'base' && d < 1 && w > 7 && j % 2 === 0
    const gallery = Math.abs(z) === 12
    const vault = inner && Math.abs(z) < 6 && Math.abs(x) < 6
    const tile = intake
      ? 'intake'
      : vault
        ? j === 1
          ? 'pipes'
          : j === 2
            ? 'vent'
            : 'hatch'
        : (j + (z < 0 ? 1 : 0)) % 3 === 1 && inner
          ? 'pipes'
          : gallery || (!inner && j % 2)
            ? 'vent'
            : 'hatch'
    const width = span - 0.29,
      height = size * 0.62 - 0.1
    const small = Math.min(width, height)
    sheet(tile, px, bottom + size * 0.46, pz, intake ? small : width, intake ? small : height, yaw)
    if (tile === 'intake') {
      // Fixed grille in front of the inlet protects the rotor.
      for (const k of sides) {
        s.box(
          px + k * 0.31 * small,
          bottom + size * 0.46,
          pz + side * 0.07,
          0.054,
          small * 0.85,
          0.066,
          navy,
        ).rotation.z = k * 0.22
      }
    }
  }

  // Recessed overhead access bays, including the offset slot above the sword.
  for (const k of sides) {
    for (let j = 0; j < 4; j++) {
      const x = -4.5 + j * 3
      sheet(j === 1 ? 'intake' : 'vent', x, 3.737, 4.1 * k, 2.77, 2.85, 0, Math.PI / 2)
      s.box(x, 3.66, 2.52 * k, 2.92, 0.17, 0.34, navy)
      lights.box(x, 3.56, 2.52 * k, 2.18, 0.042, 0.093, arc)
    }
    for (const z of [-2.4, 1.3, 4.7]) {
      sheet('vent', 17.5 * k, 3.73, k * z, 3, 2.66, 0, Math.PI / 2)
    }
    // Side beams and utility rails frame the upper tower doors.
    for (const edge of [0, 3.4]) {
      const z = (edge + (edge === 0 ? -0.2 : 0.2)) * k
      s.box(14.44 * k, 6.17, z, 1.17, 3.69, 0.39, navy)
      s.box(14.44 * k, 6.17, z, 1.23, 3.51, 0.19, gold)
      lights.box(14.44 * k, 6.17, z, 1.28, 1.64, 0.045, arc)
      s.box(
        14.44 * k,
        7.63,
        (edge + (edge === 0 ? 0.27 : -0.27)) * k,
        1.15,
        0.22,
        1.16,
        rim,
      ).rotation.x = (edge === 0 ? -1 : 1) * k * 0.79
    }
    // Cables are held against the gallery wall, outside the running lane.
    for (const y of [0.29, 0.49, 2.88]) {
      s.cylinder(-6.43 * k, y, 12 * k, 0.074, 11.86, y === 0.49 ? gold : rim, 0.074, 8).rotation.x =
        Math.PI / 2
    }
    for (const z of [7.6, 10.48, 13.32, 16.18]) {
      s.box(-6.34 * k, 0.39, z * k, 0.12, 0.58, 0.21, navy)
      s.box(-6.34 * k, 2.85, z * k, 0.13, 0.32, 0.22, navy)
    }
  }
  function finish() {
    const map = new T.TextureLoader().load('art/frostline-machinery.webp')
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const material = new T.MeshStandardMaterial({ map, metalness: 0.31, roughness: 0.52 })
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
        vec2 st=fract(vMapUv*2.);
        float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
        vec3 lamp=vec3(.07,.58,.92);
        float hall=step(6.,abs(p.z))*step(abs(p.z),18.)*step(abs(p.x+sign(p.z)*5.1),2.)*step(p.y,3.8);
        lamp=mix(lamp,vec3(1.,.33,.065),hall);
        outgoingLight*=.73+.37*smoothstep(0.,.07,edge);
        outgoingLight+=lamp*diffuseColor.rgb*(.32+1.6*pow(st.y,4.));
        if(vMapUv.x<.5 && vMapUv.y<.5)outgoingLight+=vec3(.07,.76,1.)*smoothstep(.42,.88,diffuseColor.b);
        #include <opaque_fragment>`,
      )
    }
    const mesh = new T.Mesh(mergeGeometries(sheets), material)
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { panel, finish }
}
