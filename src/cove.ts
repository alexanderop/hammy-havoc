import { catwalks } from './maps/tidebreak/catwalk'
import { inlet } from './maps/tidebreak/definition'
import { around } from './spatial.ts'
import { relay } from './relay'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { randomSequence } from './surface'
import { coreRadius, type Block } from './arena'
import { surf } from './surf'

function photo(name: string, loaded?: () => void) {
  const map = new T.TextureLoader().load('art/' + name + '.webp', loaded)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  map.anisotropy = 4
  return map
}
const { sin, cos, abs, PI } = Math
function daylight(scene: T.Scene, loaded: () => void, scale: number) {
  const ambient = new T.HemisphereLight(0xc0e2ff, 0xe9c9a0, 0.96)
  const sun = new T.DirectionalLight(0xffedcd, 3.08)
  sun.position.set(-31, 35, -11).multiplyScalar(scale)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -37 * scale,
    right: 37 * scale,
    top: 37 * scale,
    bottom: -37 * scale,
    near: 0.2,
    far: 113 * scale,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00015
  sun.shadow.normalBias = 0.026
  sun.shadow.radius = 2
  scene.add(ambient, sun)
  scene.fog = new T.FogExp2(0xb6dcee, 0.012 / scale)
  scene.background = new T.Color('#dddfe8')
  const pano = photo('cove-sky', loaded)
  pano.repeat.set(2, 2.4)
  pano.offset.set(-0.035, -1.116)
  const sky = new T.Mesh(
    new T.SphereGeometry(164, 96, 60),
    new T.MeshBasicMaterial({ map: pano, color: 0xe6f4ff, side: T.BackSide, fog: false }),
  )
  sky.renderOrder = 20
  scene.add(sky)
  for (const item of [sky, sun, ambient]) item.layers.enable(1)
  return sky
}

function beach(scene: T.Scene, blocks: Block[], radius: number) {
  const sand = photo('sand')
  const size = 2 * radius + 10
  const g = new T.PlaneGeometry(size, size, size * 2, size * 2)
  g.rotateX(-PI / 2)
  const { position, uv } = g.attributes,
    colors = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    const wet = 1 - T.MathUtils.smoothstep(-inlet(x, z, radius), -0.7, 2.1)
    const rim = Math.max(abs(x), abs(z)) - radius
    position.setY(
      i,
      -0.014 - 0.028 * wet + 0.012 * sin(x * 3 + z) * sin(z * 4) - Math.max(0, rim) * 0.15,
    )
    uv.setXY(i, x * 0.29 + 0.093 * cos(z * 1.7 + x * 0.4), z * 0.29 + 0.13 * sin(x + z * 0.5))
    let ao = 1
    for (const b of around(blocks, { x, z }, 1.65)) {
      const dist = Math.hypot(
        Math.max(0, abs(x - b.x) - b.w / 2),
        Math.max(0, abs(z - b.z) - b.d / 2),
      )
      ao = Math.min(ao, 0.36 + 0.64 * T.MathUtils.smoothstep(dist, 0, 1.65))
    }
    const tone =
      ao *
      (0.91 + 0.14 * sin(x * 1.6 + z * 0.9) * sin(z * 1.15) + 0.09 * sin(z * 3.7 + x * 0.6)) *
      (1 - wet * 0.73)
    colors.push(tone, tone * 1.02, tone * 1.06)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const sandBank = new T.Mesh(
    g,
    new T.MeshPhongMaterial({
      map: sand,
      bumpMap: sand,
      bumpScale: 0.036,
      vertexColors: true,
      specular: 0x151210,
      shininess: 18,
    }),
  )
  // Derive relief from the same sand sample used for colour. Re-reading
  // the anisotropic map at three offsets is especially costly at grazing angles.
  sandBank.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      float relief=sampledDiffuseColor.r*bumpScale;
      normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief)),faceDirection);
    `,
    )
  }
  sandBank.renderOrder = 10
  sandBank.receiveShadow = true
  scene.add(sandBank)
}

// Tall rocks darken towards the wet sand line. Shingle lies on dry sand, so it
// keeps most of its brightness instead of reading as holes in the beach.
export function wetline(height: number, size: number) {
  const dry = T.MathUtils.smoothstep(height, -0.22, 0.42)
  const reach = T.MathUtils.smoothstep(size, 0.15, 1)
  return 1 - 0.51 * (1 - dry) * (0.25 + 0.75 * reach)
}

// Irregular rock strata share a material and are baked into batches, so the
// offshore stacks never enter the shadow pass for the playable beach.
export function cove(scene: T.Scene, blocks: Block[], radius: number) {
  const scale = radius / coreRadius
  const tide = surf(scene, radius)
  const rotateRelay = relay(scene, scale)
  const sky = daylight(scene, tide.invalidate, scale)
  beach(scene, blocks, radius)
  const rand = randomSequence(576)
  const stone = photo('limestone', tide.invalidate)
  stone.anisotropy = 2

  const rockMaterial = new T.MeshPhongMaterial({
    map: stone,
    vertexColors: true,
    bumpMap: stone,
    bumpScale: 0.15,
    specular: 0x19181a,
    shininess: 15,
  })
  // Blend the three projections continuously across the limestone. A single
  // planar UV projection stretched the strata into stripes at vertical seams.
  rockMaterial.onBeforeCompile = (shader) => {
    const vars = 'varying vec3 stonePos; varying vec3 stoneNormal;\n'
    shader.vertexShader =
      vars +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      stonePos=position;
      stoneNormal=normal;
    `,
      )
    shader.fragmentShader =
      vars +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 weights=stoneNormal*stoneNormal;
        weights*=weights;
        weights/=dot(weights,vec3(1.));
        vec3 st=stonePos*vec3(.27,.34,.27);
        st.y+=.08*sin(st.x*3.+st.z*2.);
        st.xz+=.07*sin(st.zx*3.+st.y);
        vec3 strata=texture2D(map,st.zy).rgb*weights.x
                  + texture2D(map,st.xz).rgb*weights.y
                  + texture2D(map,st.xy).rgb*weights.z;
        diffuseColor.rgb*=strata;
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        float height=dot(strata,vec3(.33))*bumpScale;
        normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(height),dFdy(height)),faceDirection);
      `,
        )
  }
  const rocks: T.BufferGeometry[] = []
  const leaves: T.BufferGeometry[] = []
  const foliage = new T.MeshBasicMaterial({
    map: photo('cove-plants', tide.invalidate),
    alphaTest: 0.49,
    side: T.DoubleSide,
    vertexColors: true,
  })
  const wind = { value: 0 }
  foliage.onBeforeCompile = (shader) => {
    shader.uniforms['wind'] = wind
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float tip=step(.24,fract(uv.y*2.)*.5);
      transformed.xz+=tip*vec2(.082,.036)*sin(wind*1.6+position.z*.6+position.x*.4);
    `,
      )
  }
  function plant(x: number, y: number, z: number, w: number, h: number, tile: number) {
    const angle = rand() * PI
    const light = (0.7 + rand() * 0.38) * (tile === 1 ? 0.7 : 1)
    for (let i = 0; i < (tile === 2 ? 1 : 2); i++) {
      const g = new T.PlaneGeometry(w, h)
      const uv = g.attributes['uv'],
        colors = []
      for (let j = 0; j < 4; j++) {
        uv.setXY(
          j,
          ((tile % 2) + 0.012 + uv.getX(j) * 0.976) * 0.5,
          (tile < 2 ? 0.5 : 0) + 0.006 + uv.getY(j) * 0.488,
        )
        const a = light * (j < 2 ? 1.12 : 0.45)
        colors.push(a * 0.84, a * 1.12, a * 0.94)
      }
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.rotateY(tile === 2 ? Math.atan2(-x, -z) : angle + i * PI * 0.5)
      g.translate(x, y + h * 0.37, z)
      leaves.push(g)
    }
  }
  function rock(x: number, y: number, z: number, w: number, h: number, d: number, boxy = false) {
    const detail = boxy ? 7 : h > 6 ? 6 : h > 1 ? 2 : h > 0.15 ? 1 : h > 0.072 ? 1 : 0
    const g = new T.IcosahedronGeometry(1, detail)
    const { position: p } = g.attributes
    const colors = []
    const f = rand() * 11,
      shade = 0.78 + rand() * 0.39
    const exponent = boxy ? 0.59 : 0.85
    const curve = (a: number) => Math.sign(a) * abs(a) ** exponent
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      const fracture =
        sin(7 * a + 4 * b + f) * cos(8 * c + f) +
        0.52 * cos(21 * b + 6 * c) * sin(19 * a + 7 * c) +
        0.28 * sin(27 * c + f)
      const k = 1 + fracture * (boxy ? 0.086 : 0.123)
      const vx = curve(a) * w * k,
        vy = curve(b) * h * (boxy ? 0.946 + 0.054 * fracture : k),
        vz = curve(c) * d * k
      p.setXYZ(i, vx, vy, vz)
      const l = shade * (0.65 + 0.32 * curve(b) + fracture * 0.11) * wetline(y + vy, h)
      const moss = b > 0.47 && h > 3 && sin(a * 8 + c * 5 + f) > -0.34
      colors.push(l * (moss ? 0.31 : 0.97), l * (moss ? 0.53 : 1), l * (moss ? 0.16 : 1.04))
    }
    g.computeVertexNormals()
    const n = g.attributes['normal']
    const rounded = new T.Vector3(),
      face = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      rounded.set(p.getX(i) / (w * w), p.getY(i) / (h * h), p.getZ(i) / (d * d)).normalize()
      face
        .fromBufferAttribute(n, i)
        .lerp(rounded, boxy ? 0.36 : 0.68)
        .normalize()
      n.setXYZ(i, face.x, face.y, face.z)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    if (!boxy) g.rotateY(f)
    g.translate(x, y, z)
    rocks.push(g)
  }
  function batch(cast: boolean, shingle = false) {
    for (const [list, material] of [
      [rocks, rockMaterial],
      [leaves, foliage],
    ] as const) {
      const m = new T.Mesh(mergeGeometries(list), material)
      if (!cast) m.scale.setScalar(scale)
      // Tiny beach stones receive shade but need neither silhouettes in the
      // reflection nor individual shadow casters below the water line.
      m.castShadow = cast && (!shingle || material === foliage)
      m.receiveShadow = cast
      if (!shingle || material === foliage) m.layers.enable(1)
      scene.add(m)
      list.length = 0
    }
  }
  function stack(x: number, z: number, r: number, h: number) {
    rock(x, h * 0.38, z, r, h * 0.61, r * 0.89)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        u = x + r * 0.79 * sin(a),
        v = z + r * 0.79 * cos(a)
      const top = h * (0.12 + rand() * 0.45)
      rock(u, top * 0.35, v, r * 0.46, top * 0.71, r * 0.41)
      plant(u, top * 0.82, v, r * 0.62, r * 0.44, 1)
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4
      plant(
        x + r * 0.51 * cos(a),
        h * 0.859 + rand() * 0.05 * h,
        z + r * 0.48 * sin(a),
        r * 0.85,
        r * 0.57,
        1,
      )
    }
    plant(x - r * 0.34, h * 0.931, z, r * 0.9, r * 0.83, 2)
  }
  stack(-11, -36, 8.5, 23)
  stack(1, -38, 7.6, 8.6)
  stack(26, -47, 6.6, 10.5)
  stack(-62, -31, 5, 8)
  // Cull the back and side headlands independently in both cameras.
  batch(false)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      stack(side * (39 + rand() * 5), j * 11 + 6, 7.5 + rand() * 3, 9 + rand() * 16)
    batch(false)
    for (let j = 0; j < 3; j++) stack(side * (4 + j * 13), 41, 8.5, 9 + rand() * 15)
    batch(false)
  }
  for (let i = 0; i < 61; i++) {
    const r = rand() ** 3 * 3 + 0.4
    rock(rand() * 80 - 40, -0.2, -26 - rand() * 12, r, r * 0.75, r * 0.91)
  }
  plant(0.4, 7.15, -37, 6.6, 6.3, 2)
  plant(24.2, 9.25, -47, 5.7, 5.1, 2)
  batch(false)
  catwalks(scene, blocks)
  for (const b of blocks) {
    if (b.kind === 'board' || b.kind === 'bridge' || b.kind === 'tower') continue
    const { x, z, w, d, h } = b
    rock(x, h * 0.42, z, w * 0.5, h * 0.58, d * 0.5, true)
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        u = x + sin(a) * w * 0.54,
        v = z + cos(a) * d * 0.54
      const r = 0.12 + rand() ** 2 * 0.54
      rock(u, 0.04, v, r, r * 0.91, r * 0.95)
      if (j % 2 === 0 && inlet(u, v, radius) < 0)
        plant(u, 0, v, 1 + r, 1.4 * r + 0.35, j % 4 ? 0 : 3)
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        r = 0.29 + rand() * 0.41
      rock(
        x + sin(a) * w * 0.36,
        h * 0.34,
        z + cos(a) * d * 0.36,
        r,
        h * (0.35 + rand() * 0.3),
        r * 0.93,
      )
    }
    if (h > 3)
      for (let j = 0; j < 5; j++)
        plant(x + sin(j * 2.4) * w * 0.38, h - 0.22, z + cos(j * 2.4) * d * 0.4, 1.8, 1.4, 1)
  }
  batch(true)
  for (let i = 0; i < 710 * scale; i++) {
    const x = (rand() * 2 - 1) * (radius + 1),
      z = (rand() * 2 - 1) * (radius + 1)
    const r = (0.023 + 0.2 * rand() ** 4) * (abs(x) > 3 ? 1 : 0.48)
    rock(x, -0.018, z, r, r * (rand() * 0.7 + 0.25), r * 0.68)
    if (inlet(x, z, radius) < -1 && abs(x) > 3 && rand() > 0.69)
      plant(x, 0, z, 1.24, 0.32 + rand() * 0.69, 0)
  }
  for (const k of [-1, 1]) {
    for (let j = 0; j < 33; j++) {
      const x = k * (2.25 + rand() * 4),
        z = radius - 6 + rand() * 5
      plant(x, 0, z, 1.3, rand() * 0.77 + 0.43, j % 7 ? 0 : 3)
    }
    for (let j = 0; j < 86 * scale; j++) {
      const p = (rand() * 2 - 1) * (radius + 2)
      plant(p, 0, radius + 1.8 + rand(), 3, rand() * 2 + 1, j % 2 ? 0 : 1)
      if (p > 6) plant(k * (radius + 1.8), 0, p, 2.7, rand() * 1.3 + 1.2, 3)
    }
  }
  for (let i = 0; i < 55; i++) {
    const x = (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 2.2)
    const z = radius - 7.5 + rand() * 4
    if (i % 5 === 0) plant(x, 0, z, 0.68, 0.39 + rand() * 0.24, 0)
    else rock(x, -0.027, z, 0.06 + rand() * 0.16, 0.06 + rand() * 0.08, 0.14)
  }
  for (let i = 0; i < 17; i++) {
    const x = -3.1 - rand() * 1.8,
      z = radius - 7 + rand() * 2.9
    plant(x, 0, z, 2.1, 1.34 + rand() * 0.69, 0)
  }
  batch(true, true)
  return {
    sky: { dome: sky, texture: sky.material.map!, ground: '#817859' },
    update(time: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer, reflect: boolean) {
      wind.value = time
      rotateRelay(time)
      sky.position.copy(camera.position)
      tide.update(time, camera, renderer, reflect)
    },
    reflectionSize: (width: number) => tide.resize(width),
    dispose: tide.dispose,
  }
}
