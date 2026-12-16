import { around } from './spatial.ts'
import { basinRoads, type RoadPoint } from './basinRoads'
import { terrainTiles, tileDetail, tileSize, detailRange } from './terrainTiles'
import { Shapes } from './shapes'
import * as T from 'three'
import type { Block } from './arena'
import { basinHeight, basinDepth } from './basinLayout'
import { paint, randomSequence, texture } from './surface'

const { PI, sin, cos, abs, min, hypot } = Math
const smooth = T.MathUtils.smoothstep

// Interleaved tufts, stalks and flattened straw. This small, repeating detail
// layer stays sharp at walking height without a full-resolution valley texture.
function meadowTile() {
  const rand = randomSequence(1051)
  const c = paint(512)
  c.fillStyle = '#90866e'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 5200; i++) {
    const x = rand() * 552 - 20,
      z = rand() * 552 - 20
    const direction = rand() * 2 * PI
    const light = 73 + rand() * 132
    for (let n = 0; n < 6; n++) {
      const a = direction + rand() * 1.7,
        r = 5 + rand() * 14
      const value = light * (n === 0 ? 0.45 : 0.74 + rand() * 0.63)
      c.fillStyle = 'rgb(' + value + ',' + value + ',' + value + ')'
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(x + r * 0.36 * cos(a) - sin(a) * 2.1, z + r * 0.36 * sin(a) + cos(a) * 2.1)
      c.lineTo(x + r * cos(a), z + r * sin(a))
      c.fill()
    }
  }
  const map = texture(c)
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  return map
}

function ground(scene: T.Scene, canvas: CanvasRenderingContext2D, size: number, radius: number) {
  const turf = meadowTile()
  const soil = new T.TextureLoader().load('art/sand.webp')
  soil.colorSpace = T.SRGBColorSpace
  soil.wrapS = soil.wrapT = T.MirroredRepeatWrapping
  soil.anisotropy = 4
  turf.anisotropy = 2
  const material = new T.MeshPhongMaterial({
    map: texture(canvas),
    bumpMap: soil,
    bumpScale: 0.044,
    specular: 0x100f09,
    shininess: 15,
  })
  function releaseDetail() {
    material.removeEventListener('dispose', releaseDetail)
    soil.dispose()
    turf.dispose()
  }
  material.addEventListener('dispose', releaseDetail)
  material.onBeforeCompile = (shader) => {
    shader.uniforms['turf'] = { value: turf }
    shader.uniforms['basinWidth'] = { value: size }
    shader.fragmentShader =
      'uniform sampler2D turf; uniform float basinWidth;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 ground=(vMapUv-.5)*basinWidth;
        vec2 detail=ground*.264 + .046*sin(ground.yx*2.+ground.xy);
        vec3 grit=texture2D(bumpMap,detail).rgb;
        vec3 stain=texture2D(bumpMap,ground.yx*.073).rgb;
        vec2 drift=(vec2(grit.r,stain.r)-.6)*.85;
        vec3 soilColor=texture2D(map,vMapUv+drift/basinWidth).rgb;
        float grass=1.-smoothstep(.01,.21,soilColor.r-soilColor.g);
        float fines=texture2D(turf,ground*.46+stain.rg*.067).r;
        float straw=texture2D(turf,ground.yx*.125+drift*.032).r;
        float structure=clamp(.65*grit.r+.52*stain.r+.26,.33,1.52);
        float blades=clamp(.5+fines*1.22+straw*.48,.52,1.56);
        diffuseColor.rgb*=soilColor*structure*mix(1.,blades,grass);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        float relief=(grit.r+.5*stain.r+grass*(.27*fines+.31*straw))*bumpScale;
        normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief)),faceDirection);
      `,
        )
  }
  const tiles = terrainTiles(2 * (radius + 8), size, (x, z) => basinHeight(x, z, radius))
  for (const { geometry } of tiles) {
    const mesh = new T.Mesh(geometry, material)
    // Shade the detailed ground only where buildings and cliffs leave it visible.
    mesh.renderOrder = 10
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return tiles
}

type PlantBatch = {
  positions: number[]
  uv: number[]
  colors: number[]
  shrubs: number[]
  grass: number[]
}

// Keep shrubs and trees in the far index range. Only grass is decorative
// enough to disappear, and its shader fade ends before we omit its indices.
function foliage(scene: T.Scene, radius: number) {
  const rand = randomSequence(195)
  const halfWidth = radius + 8
  const halfDepth = basinDepth(radius) + 8
  const across = Math.ceil((2 * halfWidth) / tileSize)
  const down = Math.ceil((2 * halfDepth) / tileSize)
  const batches = new Map<number, PlantBatch>()
  function plant(x: number, z: number, width: number, height: number, tile: number) {
    const col = Math.floor(((x + halfWidth) * across) / (2 * halfWidth))
    const row = Math.floor(((z + halfDepth) * down) / (2 * halfDepth))
    const key = row * across + col
    let batch = batches.get(key)
    if (!batch) {
      batch = { positions: [], uv: [], colors: [], shrubs: [], grass: [] }
      batches.set(key, batch)
    }
    const { positions, uv, colors, shrubs, grass } = batch
    const indices = tile === 0 ? grass : shrubs
    const tree = tile === 2
    const angle = tree ? Math.atan2(-x, -z) : rand() * PI
    const sunlight = 0.76 + 0.54 * rand()
    for (let i = 0; i < 2; i++) {
      const a = angle + i * PI * 0.5,
        dx = 0.5 * width * cos(a),
        dz = -0.5 * width * sin(a)
      const idx = positions.length / 3
      for (const row of [0, 1]) {
        for (const k of [-1, 1]) {
          const y = basinHeight(x + k * dx, z + k * dz, radius)
          positions.push(x + k * dx, y + (row - 0.055) * height, z + k * dz)
          uv.push(
            ((tile % 2) + 0.5 + k * 0.493) * 0.5,
            (Number(tile < 2) + 0.007 + row * 0.986) * 0.5,
          )
          const light = sunlight * (row ? 1.19 : 0.32)
          colors.push(
            light * (tile === 0 ? 0.84 : 0.68),
            light * 1.13,
            light * (tree ? 1.04 : 0.75),
          )
        }
      }
      indices.push(idx, idx + 1, idx + 2, idx + 2, idx + 1, idx + 3)
    }
  }
  function finish() {
    const atlas = new T.TextureLoader().load('art/cove-plants.webp')
    atlas.colorSpace = T.SRGBColorSpace
    const leaves = new T.MeshBasicMaterial({
      map: atlas,
      alphaTest: 0.47,
      vertexColors: true,
      side: T.DoubleSide,
    })
    const wind = { value: 0 }
    const grassRange = { value: detailRange }
    leaves.onBeforeCompile = (shader) => {
      shader.uniforms['wind'] = wind
      shader.uniforms['grassRange'] = grassRange
      shader.vertexShader =
        'uniform float wind; uniform float grassRange; varying float coverage;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        coverage=1.;
        if(uv.x<.5 && uv.y>.5) coverage-=smoothstep(.72,1.,distance(position,cameraPosition)/grassRange);
        float gust=sin(position.x*.54+position.z*.24+wind*1.7);
        transformed.x+=smoothstep(.05,.4,mod(uv.y,.5))*.032*(gust+.41*sin(position.z*1.73+wind*3.1));
      `,
        )
      shader.fragmentShader =
        'varying float coverage;\n' +
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          'diffuseColor.a*=coverage;\n#include <alphatest_fragment>',
        )
    }
    const updates: ReturnType<typeof tileDetail>[] = []
    for (const { positions, uv, colors, shrubs, grass } of batches.values()) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geo.setIndex(shrubs.concat(grass))
      updates.push(tileDetail(geo, shrubs.length + grass.length, 0, shrubs.length))
      // Include the vertex shader's maximum wind displacement.
      geo.boundingSphere!.radius += 0.05
      scene.add(new T.Mesh(geo, leaves))
    }
    batches.clear()
    return (eye: T.Vector3, zoom: number) => {
      wind.value = performance.now() * 0.001
      grassRange.value = detailRange * zoom
      for (const update of updates) update(eye, zoom)
    }
  }
  return { plant, finish }
}

export function basinFloor(scene: T.Scene, blocks: Block[], radius: number) {
  const depth = basinDepth(radius)
  const side = depth + 8,
    size = 2 * side
  const rand = randomSequence(394)
  const resolution = 2560
  const c = paint(resolution)
  c.translate(resolution * 0.5, resolution * 0.5)
  c.scale(resolution / size, resolution / size)
  c.fillStyle = '#809341'
  c.fillRect(-side, -side, size, size)
  function wash(x: number, z: number, r: number, tint: string) {
    const gradient = c.createRadialGradient(x, z, 0, x, z, r)
    gradient.addColorStop(0, tint)
    gradient.addColorStop(1, tint.slice(0, 7) + '00')
    c.fillStyle = gradient
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  const colors = ['#d0b751a8', '#39622be6', '#648439d2', '#adad44d4', '#c1934fb7', '#2f653fcc']
  for (let n = 0; n < 2900; n++) {
    const r = n < 180 ? 7 + rand() * 12 : 0.45 + rand() ** 3 * 5
    wash(rand() * size - side, rand() * size - side, r, colors[n % colors.length])
  }
  // Paint surface, shoulder and paired tire marks from the same centerline.
  const mask = new Uint8Array(size * size)
  function drive(x: number, z: number) {
    return mask[Math.round(x + side) + size * Math.round(z + side)]
  }
  const reflectors = new Shapes(),
    strips = new Shapes()
  function track(points: RoadPoint[], width: number, marked = false) {
    const path = new Path2D(),
      left = new Path2D(),
      right = new Path2D()
    let along = 0
    for (let i = 0; i < points.length; i++) {
      const { x, z } = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)]
      const dx = b.x - a.x,
        dz = b.z - a.z,
        length = hypot(dx, dz) || 1
      const u = dz / length,
        v = -dx / length
      path.lineTo(x, z)
      const tread = 1.07 + 0.06 * sin(z * 1.3 + x * 0.7)
      left.lineTo(x + u * tread, z + v * tread)
      right.lineTo(x - u * tread, z - v * tread)
      along += hypot(x - a.x, z - a.z)
      const mid = Math.round(x + side) + size * Math.round(z + side)
      for (let j = -5; j <= 5; j++) {
        const span = Math.round(Math.sqrt(27 - j * j))
        mask.fill(1, mid + j * size - span, mid + j * size + span + 1)
      }
      if (!marked || along < 13) continue
      along = 0
      for (const k of [-1, 1]) {
        const px = x + k * u * 3.86,
          pz = z + k * v * 3.86
        const base = basinHeight(px, pz, radius)
        reflectors.box(px, base + 0.32, pz, 0.16, 0.89, 0.16, '#3d4347')
        reflectors.box(px, base + 0.74, pz, 0.18, 0.26, 0.18, '#f1e2c6')
        strips.box(px, base + 0.75, pz, 0.2, 0.12, 0.2, '#ff912b')
      }
    }
    c.lineJoin = c.lineCap = 'round'
    for (const w of [10.4, 8.2, 6.8, 5.3, 4.1, 3.3, 2.4]) {
      c.lineWidth = w * width
      c.strokeStyle = w > 6 ? '#ad984c38' : '#bf825e4c'
      c.stroke(path)
    }
    for (const rut of [left, right]) {
      c.lineWidth = 0.68
      c.strokeStyle = '#e7b8885e'
      c.stroke(rut)
      c.lineWidth = 0.43
      c.strokeStyle = '#72493569'
      c.stroke(rut)
      c.lineWidth = 0.35
      c.setLineDash([0.11, 0.16])
      c.strokeStyle = '#51352b48'
      c.stroke(rut)
      c.setLineDash([])
    }
  }
  const { inner, outer } = basinRoads(radius)
  for (const sign of [-1, 1]) {
    const mirror = ({ x, z }: RoadPoint) => ({ x: x * sign, z: z * sign })
    track(
      outer.map((point) => mirror(point)),
      0.96,
      true,
    )
    track(
      inner.map((point) => mirror(point)),
      0.9,
    )
  }
  track(
    Array.from({ length: depth * 4 + 1 }, (_, i) => {
      const z = i * 0.5 - depth
      return { x: 0.64 * sin(0.218 * z) * (1 - smooth(abs(z), 15, depth - 25)), z }
    }),
    1,
  )
  reflectors.finish(scene)
  strips.lights(scene)
  for (const sign of [-1, 1]) {
    wash(0, sign * (depth - 8), 13, '#c38d68a1')
    wash(0, sign * (depth - 22), 7, '#c38d6888')
  }
  wash(0, 0, 9, '#ba814eb5')
  const cover = blocks.filter((b) => b.kind !== 'step')
  for (const b of cover) {
    if (b.bottom) continue
    for (let i = 12; i > 0; i--) {
      const size = i * 0.35
      c.fillStyle = i > 4 ? '#b98a4f18' : '#261d2633'
      c.beginPath()
      c.roundRect(
        b.x - b.w / 2 - size,
        b.z - b.d / 2 - size,
        b.w + 2 * size,
        b.d + 2 * size,
        b.kind === 'rock' ? size + min(b.w, b.d) * 0.2 : size,
      )
      c.fill()
    }
  }
  const { plant, finish } = foliage(scene, radius)
  for (let n = 0; n < size * size * 0.12; n++) {
    const x = rand() * 2 * radius - radius,
      z = rand() * 2 * depth - depth
    if (drive(x, z)) continue
    if (abs(x) < 28 && abs(z) > depth - 18) continue
    if (hypot(x, z) < 6 || (abs(x) < 14.3 && abs(z) > depth - 27)) continue
    if (abs(abs(x) - 19) < 2.4 && abs(abs(z) - 4) < 2.4) continue
    if (abs(abs(x) - radius * 0.78) < 2.5 && abs(abs(z) - radius * 0.35) < 2.5) continue
    if (
      around(blocks, { x, z }, 0.24).some(
        (b) => b.kind !== 'step' && abs(x - b.x) < b.w / 2 && abs(z - b.z) < b.d / 2,
      )
    )
      continue
    const border = min(radius - abs(x), depth - abs(z))
    const tree = border < 2.3 && rand() > 0.7
    const shrub = border < 5 || rand() < 0.09
    const h = tree ? 4 + rand() * 4 : shrub ? 0.48 + rand() * 0.73 : 0.2 + rand() * 0.43
    const w = tree ? h * 1.09 : shrub ? h * 1.47 : h * 1.89
    wash(x, z, w * 0.73, '#162217a6')
    plant(x, z, w, h, tree ? 2 : shrub ? 1 : rand() < 0.09 ? 3 : 0)
    if (!tree && !shrub && rand() < 0.46) {
      plant(x + 0.47, z + 0.14, w * 0.85, h * 0.68, 0)
      plant(x - 0.14, z + 0.38, w * 0.75, h * 0.81, 0)
    }
  }
  // Thicker pockets grow in the lee of the mesas. Leave the wheel tracks
  // open, with short plants around the edges of the grove.
  const groves = randomSequence(4816)
  for (const sign of [-1, 1]) {
    for (const [u, v] of [
      [0.5, 0.57],
      [0.77, 0.4],
      [0.56, 0.31],
      [-0.65, 0.58],
      [-0.46, 0.63],
      [-0.42, 0.28],
      [0.77, 0.78],
      [-0.42, 0.82],
      [0.52, -0.49],
      [-0.69, 0.06],
    ]) {
      const cx = sign * radius * u,
        cz = sign * depth * v
      for (let j = 0; j < 68; j++) {
        const a = groves() * 2 * PI,
          r = 3 + groves() * 10
        const x = cx + cos(a) * r,
          z = cz + sin(a) * r * 0.72
        if (abs(x) > radius - 2 || abs(z) > depth - 5 || drive(x, z) || abs(x) < 26) continue
        if (
          around(blocks, { x, z }, 0.24).some(
            (b) =>
              b.kind !== 'step' && abs(x - b.x) < b.w / 2 + 0.24 && abs(z - b.z) < b.d / 2 + 0.24,
          )
        )
          continue
        const tree = j < 4 && abs(x) > radius * 0.45 && abs(z) > depth * 0.26
        const h = tree ? 3.7 + groves() * 3.2 : 0.32 + groves() ** 2 * 1.52
        wash(x, z, h * 1.17, '#203c2190')
        plant(x, z, h * (tree ? 1.18 : 1.55), h, tree ? 2 : j % 3 ? 1 : 3)
      }
    }
  }
  for (let i = 0; i < 12_000; i++) {
    const x = rand() * size - side,
      z = rand() * size - side
    const w = rand() ** 3 * 0.22 + 0.04
    c.fillStyle = i % 3 ? '#4435245e' : '#f9d18c6b'
    c.beginPath()
    c.ellipse(x, z, w, w * 0.57, rand() * PI, 0, 2 * PI)
    c.fill()
  }
  const tiles = ground(scene, c, size, radius)
  const updateFoliage = finish()
  return (camera: T.Camera) => {
    const zoom = camera instanceof T.PerspectiveCamera ? camera.zoom : 1
    for (const tile of tiles) tile.update(camera.position, zoom)
    updateFoliage(camera.position, zoom)
  }
}
