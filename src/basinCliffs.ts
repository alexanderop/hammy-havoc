import { basinDepth } from './basinLayout.ts'
import * as T from 'three'
import { type Block } from './arena'
import { floorHeight } from './basinLayout'
import { tileDetail, tileSize } from './terrainTiles'
import { randomSequence } from './surface'

const { abs, sin, cos, PI, min, max } = Math
const tau = PI * 2

// One continuous field of sediment, even where individual rock meshes overlap.
// Blend projections at the shoulders of the rock, so a walkable cap has the
// same texel density as a vertical face. Vertex colours carry baked occlusion.
export function sandstone() {
  const stone = new T.TextureLoader().load('art/limestone.webp')
  stone.wrapS = stone.wrapT = T.MirroredRepeatWrapping
  stone.colorSpace = T.SRGBColorSpace
  // Three blended projections already suppress grazing angles.
  stone.anisotropy = 2
  const material = new T.MeshPhongMaterial({
    map: stone,
    bumpMap: stone,
    bumpScale: 0.098,
    vertexColors: true,
    specular: 0x171010,
    shininess: 12,
  })
  material.onBeforeCompile = (shader) => {
    const vars = 'varying vec3 cliffPos; varying vec3 cliffNormal;\n'
    shader.vertexShader =
      vars +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       cliffPos=position; cliffNormal=normal;`,
      )
    shader.fragmentShader =
      vars +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec3 p=cliffPos;
      vec3 n=normalize(cliffNormal);
      vec3 w=n*n;
      w*=w*abs(n);
      w/=dot(w,vec3(1.));
      vec3 st=p*vec3(.195,.285,.195);
      st.xz+=.075*sin(st.zx*2.7+st.y);
      st.y+=.11*sin(st.x*1.6+st.z*.9);
      vec3 rock=texture2D(map,st.zy).rgb*w.x+
                texture2D(map,st.xz).rgb*w.y+
                texture2D(map,st.xy).rgb*w.z;
      float grain=dot(rock,vec3(.32,.54,.14));
      float wash=texture2D(map,vec2(p.x+p.z*.51,p.y+p.z*.23)*.038).g;
      float y=p.y+.54*sin(p.x*.095+p.z*.096)+.2*sin(p.z*.29-p.x*.21)+.16*wash+.07*grain;
      float chalk=smoothstep(.57,.74,sin(y*1.83+.8*sin(y*.66)));
      float rust=smoothstep(-.3,.8,sin(.75*y+1.6*wash));
      float vein=smoothstep(.84,.99,sin(y*8.15+sin(y*3.2)));
      vec3 clay=mix(vec3(.58,.184,.087),vec3(.48,.108,.056),rust);
      clay=mix(clay,vec3(.83,.379,.155),.52*chalk);
      clay=mix(clay,vec3(.84,.457,.246),.58*smoothstep(.5,.91,n.y));
      float seams=1.-.20*vein+.058*sin(y*13.8);
      float patina=.79+.35*min(wash,.7)+.09*sin(p.x*.43+p.z*.36+p.y*.19);
      diffuseColor.rgb*=clay*seams*patina*(.43+2.55*grain+rock*.27);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      float relief=(grain-.047*vein+.042*chalk)*bumpScale;
      normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief)),faceDirection);
      `,
        )
  }
  return material
}

// Indexed grids let the surface turn smoothly from sunlit flutes into shadow.
// Duplicate a cap's rim to retain a crisp break at the top of each ledge.
class StoneBatch {
  xyz: number[] = []
  rgb: number[] = []
  indices: number[] = []
  gravel: number[] = []
  vertex(x: number, y: number, z: number, shade: number) {
    this.xyz.push(x, y, z)
    this.rgb.push(shade, shade, shade)
  }
  strip(start: number, cols: number, rows: number, closed = true) {
    for (let i = 0; i < rows - 1; i++) {
      const row = start + i * cols
      for (let j = 0; j < (closed ? cols : cols - 1); j++) {
        const a = row + j,
          b = row + ((j + 1) % cols)
        this.indices.push(a, a + cols, b, b, a + cols, b + cols)
      }
    }
  }
  cap(x: number, y: number, z: number, n: number, shade: number) {
    const c = this.xyz.length / 3
    this.vertex(x, y, z, shade)
    for (let i = 0; i < n; i++) {
      const k = 3 * (c - n + i)
      this.vertex(this.xyz[k], this.xyz[k + 1], this.xyz[k + 2], shade)
      this.indices.push(c, c + 1 + ((i + 1) % n), c + 1 + i)
    }
  }
  place(scene: T.Scene, material: T.MeshPhongMaterial, cast: boolean) {
    if (this.indices.length === 0) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.indices.concat(this.gravel))
    g.computeVertexNormals()
    const m = new T.Mesh(g, material)
    m.castShadow = cast
    m.receiveShadow = cast
    scene.add(m)
    if (this.gravel.length > 0)
      return tileDetail(g, this.indices.length + this.gravel.length, 0, this.indices.length)
    return undefined
  }
}

// Each row defines height, width and the occlusion under the projecting shelf.
const mesa = [
  [0, 1.08, 0.54],
  [0.19, 0.97, 0.87],
  [0.26, 0.84, 0.83],
  [0.33, 0.81, 0.56],
  [0.36, 0.86, 0.92],
  [0.55, 0.79, 0.92],
  [0.61, 0.71, 0.76],
  [0.65, 0.68, 0.62],
  [0.68, 0.74, 1],
  [0.9, 0.67, 0.91],
  [0.925, 0.66, 0.65],
  [0.947, 0.71, 1],
  [0.985, 0.69, 1.08],
  [1, 0.62, 1.03],
]
const ledge = [
  [0, 1.01, 0.4],
  [0.16, 1, 0.76],
  [0.28, 0.955, 0.92],
  [0.325, 0.911, 0.58],
  [0.354, 0.967, 0.94],
  [0.58, 0.963, 1],
  [0.66, 0.92, 0.72],
  [0.686, 0.89, 0.54],
  [0.716, 0.972, 0.96],
  [0.855, 0.965, 0.92],
  [0.955, 0.94, 1.03],
  [1, 0.856, 1.04],
]
const rib = [
  [0, 1, 0.41],
  [0.38, 0.94, 0.8],
  [0.55, 0.8, 0.64],
  [0.62, 0.89, 0.9],
  [0.92, 0.74, 0.96],
  [1, 0.54, 1.05],
]
const rubble = [
  [0, 1, 0.52],
  [0.45, 1, 0.87],
  [0.82, 0.73, 1],
  [1, 0.43, 1.05],
]

export function basinCliffs(
  scene: T.Scene,
  blocks: Block[],
  radius: number,
  material = sandstone(),
) {
  const rand = randomSequence(11_957)
  const scale = radius / 64,
    stretch = basinDepth(radius) / radius
  // Sky-facing formations never enter the shadow pass. Keep them partitioned
  // by wall, so looking down a canyon does not submit the whole ring.
  let batch = new StoneBatch()
  function crag(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    profile: number[][],
    base = -0.32,
  ) {
    const cover = profile === ledge,
      small = profile === rubble
    const n = small ? 7 : cover ? 36 : profile === rib ? 10 : 15
    const start = batch.xyz.length / 3
    const phase = rand() * tau
    const grade = 0.85 + rand() * 0.21
    const rotation = cover ? 0 : phase
    const drift = cover ? 0 : rand() * 0.27 - 0.135
    const power = cover ? 3.66 + 1.48 * rand() : small ? 2.4 : 3.2
    const relief = min(1, 7 / max(w, d))
    for (const [t, r, ao] of profile) {
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n
        const flank =
          0.53 * cos(5 * a + phase) +
          0.32 * sin(8 * a + phase + 1.2 * t) +
          0.21 * cos(14 * a - phase)
        const scallop =
          0.49 * sin(2.8 * a + t * 7 + phase) +
          0.31 * cos(12 * a + t * 4) +
          0.2 * sin(7 * a - 19 * t)
        // Deep vertical flutes pinch through softer beds. The extent of a
        // fracture is capped in metres to keep wide outcrops aligned with cover.
        const joint = cover ? max(0, sin(6 * a + phase + 0.7 * t)) ** 7 : 0
        const erosion =
          (flank + 0.46 * scallop) * (cover ? 0.112 * relief : small ? 0.24 : 0.18) -
          joint * 0.084 * relief
        // Radial superellipse keeps the longest faces evenly tessellated.
        const edge = cover
          ? min(1 + 0.36 / max(w, d), r + erosion + (1 - relief) * (0.98 - r))
          : r + erosion
        const size = edge / (abs(cos(a)) ** power + abs(sin(a)) ** power) ** (1 / power)
        const u = (cos(a) * size + drift * t) * w * 0.5
        const v = sin(a) * size * d * 0.5
        const warp =
          (0.64 * cos(a * 3 + phase) + 0.33 * sin(a * 7 + t) + 0.24 * sin(4 * a + t * 7)) *
          (cover ? 0.025 : 0.043)
        const tilt = cover ? sin(a + phase) * 0.078 + sin(4 * a + phase) * 0.064 + flank * 0.079 : 0
        // Bend the beds together; expose a chipped shoulder below the flat,
        // walkable center without introducing vertical splits in the lip.
        const lift = cover
          ? tilt * sin(PI * t) - t ** 5 * (0.044 + joint * 0.091 + 0.033 * cos(3 * a + phase))
          : 0
        const y = base + (h - base) * (t + (cover && t === 1 ? 0 : warp + lift))
        batch.vertex(
          x + u * cos(rotation) - v * sin(rotation),
          y,
          z + v * cos(rotation) + u * sin(rotation),
          grade * ao * (0.956 + flank * 0.135 + scallop * 0.046 - 0.22 * joint),
        )
      }
    }
    batch.strip(start, n, profile.length)
    batch.cap(x, h, z, n, grade)
  }

  // Swept stone bridge with an eroded underside and unequal abutments.
  // Local coordinates run along a canyon wall and then away from the arena.
  for (let side = 0; side < 4; side++) {
    const a = (side * PI) / 2,
      c = cos(a),
      s = sin(a)
    const worldX = (x: number, z: number) => x * c + z * s
    const worldZ = (x: number, z: number) => (x * s - z * c) * stretch
    const arch = side === 0 || side === 3
    const opening = side === 0 ? 0.23 : -0.38
    const wallHeight = (u: number) => {
      const gap = arch ? T.MathUtils.smoothstep(abs(u - opening), 0.16, 0.41) : 1
      return (
        (6.2 + gap * (9 + 3.1 * cos(u * 12 + a) + 3.6 * sin(u * 6 + a) + 1.4 * cos(u * 26))) * scale
      )
    }
    const strata = [
      [-0.14, 0.3, 0.56],
      [0.08, 1.5, 0.76],
      [0.22, 6, 0.94],
      [0.43, 7.3, 0.85],
      [0.46, 7.65, 0.59],
      [0.48, 6.8, 0.89],
      [0.72, 7.6, 0.96],
      [0.85, 9, 0.83],
      [0.9, 9.3, 0.58],
      [0.93, 8.5, 0.91],
      [1, 9.4, 1.06],
      [1.04, 15, 1],
    ]
    const count = 178
    for (const [t, depth, ao] of strata) {
      for (let i = 0; i < count; i++) {
        const u = 1.28 * (1 - (2 * i) / (count - 1))
        const x = u * radius
        const split =
          sin(u * 36 + a + 0.4 * t) + 0.38 * cos(u * 76 - 1.6 * t) + 0.31 * sin(u * 106 + t)
        const height = wallHeight(u)
        const z = radius + max(0.24, (depth + split * 1.15 + sin(7 * u + t)) * scale)
        batch.vertex(
          worldX(x, z),
          t * height + 0.35 * split,
          worldZ(x, z),
          ao * (0.78 - 0.12 * split),
        )
      }
    }
    batch.strip(0, count, strata.length, false)
    function stack(x: number, offset: number, w: number, d: number, h: number) {
      const z = radius + offset * scale
      crag(worldX(x * scale, z), worldZ(x * scale, z), w * scale, d * scale, h * scale, mesa)
    }
    for (let j = 0; j < 23; j++) {
      const x = -76 + j * 7 + rand() * 2.2
      if (arch && abs(x - opening * 64) < 20) continue
      const m = 0.5 + 0.5 * cos(0.133 * x + side)
      const h = 14 + 14 * m + rand() * 9
      stack(x, 16 + rand() * 4, 13 + rand() * 9, 12 + rand() * 6, h)
      stack(
        x + rand() * 4,
        10 + rand() * 2,
        6 + rand() * 4,
        6 + rand() * 5,
        h * (0.42 + 0.41 * rand()),
      )
      if (j % 3 === 0) stack(x - 4, 38, 27 + rand() * 12, 24, 29 + 21 * rand())
      if (j % 5 === 1) stack(x + 5, 23, 5 + rand() * 3, 6, h + 9 + rand() * 6)
    }
    if (arch) {
      const offset = opening * 64
      const height = side === 0 ? 36 : 29
      for (const k of [-1, 1]) {
        stack(offset + k * 20, 20, 19, 19, height * (k === 1 ? 0.92 : 0.84))
        stack(offset + k * 16, 17, 9, 10, 19)
        stack(offset + k * 25, 23, 9, 10, height * (k === 1 ? 1.19 : 0.64))
      }
      const n = 18,
        span = 40,
        start = batch.xyz.length / 3
      for (let i = 0; i <= span; i++) {
        const u = (2 * i) / span - 1
        const y = height - 12.5 * u * u + 1.65 * u + 0.5 * cos(6 * u)
        for (let j = 0; j < n; j++) {
          const a = (tau * j) / n
          const thickness =
            1 + 0.088 * sin(5 * a + 7 * u) + 0.07 * cos(9 * a - 10 * u) + 0.05 * cos(22 * u + 3 * a)
          const x = (offset + 19 * u) * scale
          const z = radius + (20 + 5.25 * sin(a) * thickness + 1.6 * sin(3.1 * u)) * scale
          const v = y - cos(a) * (3.1 + 2.7 * u * u) * thickness
          batch.vertex(worldX(x, z), v * scale, worldZ(x, z), 0.89 - 0.22 * cos(a))
        }
      }
      // The Z axis of the wall frame points outwards, so reverse the winding.
      for (let i = 0; i < span; i++) {
        for (let j = 0; j < n; j++) {
          const a = start + i * n + j,
            b = start + i * n + ((j + 1) % n)
          batch.indices.push(a, b, a + n, b, b + n, a + n)
        }
      }
    }
    for (let j = 0; j < 90; j++) {
      const x = (2 * rand() - 1) * radius
      const d = rand() ** 2 * 4.5 + 0.32
      const z = radius + d * 0.65 + rand() * 5
      crag(worldX(x, z), worldZ(x, z), d, d * 0.86, d * (0.63 + 0.42 * rand()), rubble)
    }
    batch.place(scene, material, false)
    batch = new StoneBatch()
  }

  // Keep each outcrop intact. Preserve generation order so splitting the mesh
  // never changes the random sequence, cliff outline or collision envelope.
  const tiles = new Map<string, StoneBatch>()
  for (const b of blocks) {
    if (b.kind !== 'rock') continue
    const key = Math.floor(b.x / tileSize) + ',' + Math.floor(b.z / tileSize)
    batch = tiles.get(key) ?? new StoneBatch()
    tiles.set(key, batch)
    crag(b.x, b.z, b.w, b.d, b.h, ledge)
    // Weathered ribs are buried in the sides of each main outcrop.
    // Fan out the talus in small clusters rather than a uniform gravel skirt.
    const phase = rand() * tau
    const count = Math.ceil((b.w + b.d) * 0.43)
    for (let i = 0; i < count; i++) {
      const a = phase + (tau * (i + rand() * 0.47)) / count
      const u = cos(a),
        v = sin(a)
      const reach = 0.5 / max(abs(u), abs(v))
      const half = min(b.w, b.d) * (0.084 + 0.085 * rand())
      const x = b.x + (b.w - half * 1.65) * reach * u
      const z = b.z + (b.d - half * 1.65) * reach * v
      const floor = floorHeight(blocks, x, z)
      const top = floor + (b.h - floor) * (0.41 + 0.55 * rand())
      if (top > floor + 0.26) {
        crag(x, z, 2.1 * half, 2 * half, top, rib, floor - 0.6)
      }
      const footX = b.x + (b.w - 0.34) * reach * u
      const footZ = b.z + (b.d - 0.34) * reach * v
      const gravelStart = batch.indices.length
      for (let j = 0; j < 4; j++) {
        const span = 1 - j * 0.235
        const r = min(1.09, b.h * 0.4) * (0.64 + 0.36 * rand()) * span
        const offset = (rand() - 0.5) * 1.48
        const px = footX - v * offset + u * (0.42 - span * 0.52)
        const pz = footZ + u * offset + v * (0.42 - span * 0.52)
        const bottom = floorHeight(blocks, px, pz)
        const peak = min(b.h - 0.09, bottom + r * (0.64 + 0.57 * rand()))
        if (peak > bottom) crag(px, pz, 1.85 * r, 1.38 * r, peak, rubble, bottom - 0.26)
      }
      batch.gravel.push(...batch.indices.splice(gravelStart))
    }
  }
  const updates: ReturnType<typeof tileDetail>[] = []
  for (const tile of tiles.values()) {
    const update = tile.place(scene, material, true)
    if (update) updates.push(update)
  }
  return (camera: T.Camera) => {
    const zoom = camera instanceof T.PerspectiveCamera ? camera.zoom : 1
    for (const update of updates) update(camera.position, zoom)
  }
}
