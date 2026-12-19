import * as T from 'three'
import { surfaceMaterial } from './materials'
import { paint, randomSequence } from './surface'

// A tile of fine grain, chipped paint and longer scuffs. The three channels
// carry independent masks, sampled in model space so the wear stays put.
let sheet: HTMLCanvasElement | undefined
function microSurface() {
  if (!sheet) {
    const n = 512,
      c = paint(n),
      rng = randomSequence(2846),
      data = c.createImageData(n, n)
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = rng() ** 8 * 170
      data.data[i + 1] = rng() * 255
      data.data[i + 2] =
        128 +
        64 * Math.sin(((i / 4) % 512) * 0.031) * Math.cos(Math.floor(i / 2048) * 0.076) +
        rng() * 28
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
    for (let i = 0; i < 1900; i++) {
      const x = rng() * n,
        y = rng() * n,
        a = rng() ** 4 * 2 - 0.25,
        l = 2 + rng() ** 5 * 62
      c.strokeStyle = i % 3 ? '#ffdeac95' : '#18090899'
      c.lineWidth = 0.35 + rng() * 0.86
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      c.stroke()
    }
    sheet = c.canvas
  }
  const map = new T.CanvasTexture(sheet)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Approximate local occlusion in the cracks between adjoining plates. Rasterize
// triangles into a small grid once, then sample a hemisphere at each vertex.
function cavities(g: T.BufferGeometry, scale: number) {
  const { position: p, normal: n } = g.attributes
  const ao = new Float32Array(p.count),
    uvs = new Float32Array(p.count * 2)
  const size = 48 / scale,
    side = 64,
    depth = 176
  const grid = new Uint8Array(side * side * depth)
  const addr = (x: number, y: number, z: number) => {
    const u = Math.floor(x * size + 32),
      v = Math.floor(y * size + 32),
      w = Math.floor(z * size + 108)
    return u < 0 || u >= side || v < 0 || v >= side || w < 0 || w >= depth
      ? -1
      : u + side * (v + side * w)
  }
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const ax = p.getX(i + 1) - x,
      ay = p.getY(i + 1) - y,
      az = p.getZ(i + 1) - z
    const bx = p.getX(i + 2) - x,
      by = p.getY(i + 2) - y,
      bz = p.getZ(i + 2) - z
    const a = Math.ceil(Math.hypot(ax, ay, az) * size),
      b = Math.ceil(Math.hypot(bx, by, bz) * size)
    if (!a || !b) continue
    for (let j = 0; j <= a; j++)
      for (let k = 0; k <= b * (1 - j / a); k++) {
        const u = j / a,
          v = k / b
        grid[addr(x + ax * u + bx * v, y + ay * u + by * v, z + az * u + bz * v)] = 1
      }
  }
  const dirs = Array.from({ length: 26 }, (_, i) => {
    const y = (i + 0.5) / 13 - 1,
      r = Math.sqrt(1 - y * y)
    return new T.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r)
  })
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      nx = n.getX(i),
      ny = n.getY(i),
      nz = n.getZ(i)
    let shade = 0
    for (const d of dirs) {
      const weight = d.x * nx + d.y * ny + d.z * nz
      if (weight < 0.22) continue
      for (let j = 1; j <= 4; j++) {
        const t = 0.023 * j * scale
        if (
          grid[
            addr(
              x + nx * (0.011 * scale) + d.x * t,
              y + ny * (0.011 * scale) + d.y * t,
              z + nz * (0.011 * scale) + d.z * t,
            )
          ]
        ) {
          shade += weight * (1 - 0.17 * j)
          break
        }
      }
    }
    ao[i] = Math.max(0.22, 1 - 0.194 * shade)
    const axial = Math.abs(nz) > 0.72
    uvs[i * 2] = (axial ? x : z) * 0.64
    uvs[i * 2 + 1] = (Math.abs(ny) > 0.72 ? x : y) * 0.64
  }
  g.setAttribute('cavity', new T.BufferAttribute(ao, 1))
  g.setAttribute('uv', new T.BufferAttribute(uvs, 2))
}

// Only hard creases get edge wear. Match the two triangles on each edge
// so invisible diagonals across flat panels never acquire a silver line.
function creases(g: T.BufferGeometry, scale: number) {
  const pos = g.attributes['position']
  const edges = new Map<number, number>()
  const seam = new Float32Array(pos.count * 3).fill(1)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const ids = new Map<number, number>()
  const vertices = new Uint32Array(pos.count)
  const normals = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const id =
      Math.round(pos.getX(i) * 1e4) +
      Math.round(pos.getY(i) * 1e4) * 65_536 +
      Math.round(pos.getZ(i) * 1e4) * 4_294_967_296
    if (!ids.has(id)) ids.set(id, ids.size)
    vertices[i] = ids.get(id)!
  }
  function mark(i: number) {
    const row = i - (i % 3)
    a.fromBufferAttribute(pos, i)
    b.fromBufferAttribute(pos, row + ((i + 1) % 3))
    c.fromBufferAttribute(pos, row + ((i + 2) % 3))
    a.sub(b)
    c.sub(b)
    const h = a.cross(c).length() / Math.max(0.00001, c.length())
    for (let j = 0; j < 3; j++) seam[(row + j) * 3 + (i % 3)] = j === i % 3 ? h / scale : 0
  }
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i)
    b.fromBufferAttribute(pos, i + 1)
    c.fromBufferAttribute(pos, i + 2)
    a.sub(b).cross(c.sub(b)).normalize().toArray(normals, i)
    for (let j = 0; j < 3; j++) {
      const lo = vertices[i + ((j + 1) % 3)],
        hi = vertices[i + ((j + 2) % 3)]
      const key = Math.min(lo, hi) * ids.size + Math.max(lo, hi)
      const other = edges.get(key)
      if (other === undefined) {
        edges.set(key, i + j)
        continue
      }
      const u = other - (other % 3)
      if (a.x * normals[u] + a.y * normals[u + 1] + a.z * normals[u + 2] < 0.89) {
        mark(other)
        mark(i + j)
        a.fromArray(normals, i)
      }
    }
  }
  g.setAttribute('crease', new T.BufferAttribute(seam, 3))
}
// The third-person vehicle bodies use a coarser wear scale and cast shadows.
// Camera-mounted models never participate in the world shadow pass.
export function hardSurface(mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>, scale = 1) {
  mesh.receiveShadow = mesh.castShadow = scale > 1
  cavities(mesh.geometry, scale)
  creases(mesh.geometry, scale)
  const mat = mesh.material

  mat.map = microSurface()
  const surface = mat.onBeforeCompile.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    surface(shader, renderer)
    shader.vertexShader =
      'attribute float cavity;attribute vec3 crease;varying vec3 edgeDistance; varying float occlusion; varying vec3 objectN;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     occlusion=cavity;edgeDistance=crease;
     objectN=normal;
   `,
      )
    shader.fragmentShader =
      'varying vec3 edgeDistance;varying float occlusion; varying vec3 objectN;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', 'vec3 mask=texture2D(map,vMapUv).rgb;')
        .replace(
          '#include <lights_physical_fragment>',
          `
       vec3 axis=abs(normalize(objectN));
       float bevel=smoothstep(.04,.25,1.-max(axis.x,max(axis.y,axis.z)));
       float dist=min(edgeDistance.x,min(edgeDistance.y,edgeDistance.z));
       float edge=1.-smoothstep(.00024,.0017+mask.g*.0014,dist);
       float chips=(1.-smoothstep(.0006,.009,dist))*smoothstep(.33,.86,mask.r+mask.g*.61);
       // Abrasion exposes shiny metal only on hard parts.
       float wear=clamp(smoothstep(.32,.68,mask.r+.13*bevel)*.58+chips+edge*.68,0.,1.)
         *smoothstep(.01,.08,metalnessFactor);
       float grain=mask.g-.5;
       diffuseColor.rgb*=.69+grain*.36+mask.b*.49;
       diffuseColor.rgb*=1.-.24*(1.-smoothstep(.002,.021,dist));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.49,.52),wear);
       roughnessFactor=mix(roughnessFactor,.24,wear)+grain*.12;
       metalnessFactor=mix(metalnessFactor,.91,wear);
       #include <lights_physical_fragment>
     `,
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight*=occlusion;\n#include <opaque_fragment>',
        )
  }
}

// Blender supplies contact shading and individual PBR finishes. Project the
// same wear tile across material boundaries without needing a UV atlas.
let sharedGrain: T.CanvasTexture | undefined
export function assetMaterial(firstPerson = false) {
  const mat = surfaceMaterial()
  mat.customProgramCacheKey = () => (firstPerson ? 'gear-close' : 'gear-world')
  sharedGrain ??= microSurface()
  mat.map = sharedGrain.clone()
  const surface = mat.onBeforeCompile.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    surface(shader, renderer)
    shader.vertexShader =
      'attribute vec3 glow; varying vec3 vGlow;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
         vGlow = glow;
         vMapUv = position.zy + position.x * vec2(.57,.84);`,
      )
    shader.fragmentShader =
      'varying vec3 vGlow;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', 'vec3 mask = texture2D(map, vMapUv).rgb;')
        .replace(
          '#include <lights_physical_fragment>',
          `
          totalEmissiveRadiance += vGlow;
          if (dot(vGlow,vGlow) == 0.) {
            float grain = mask.g - .5;
            float wear = smoothstep(.39,.85,mask.r) * smoothstep(.01,.08,metalnessFactor);
            diffuseColor.rgb *= .82 + grain * .26 + mask.b * .31;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46,.49,.52), wear * .58);
            roughnessFactor = clamp(mix(roughnessFactor, .24, wear) + grain * .13, .1, 1.);
            metalnessFactor = mix(metalnessFactor, .95, wear);
          }
          #include <lights_physical_fragment>`,
        )
    // Resolve the fine machining on the near rig only. The wear and brushing
    // use model coordinates so they move with the weapon through a reload.
    if (firstPerson)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <lights_physical_fragment>',
          `
        vec3 brush = texture2D(map, vMapUv * vec2(.37, 3.8)).rgb;
        float hard = 1. - smoothstep(.49, .85, roughnessFactor);
        float scratch = smoothstep(.41,.72,brush.r) * hard;
        float grain = (brush.g-.5) * hard;
        diffuseColor.rgb *= .74 + .28*hard + .34*grain;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.39,.46,.51),.52*scratch);
        roughnessFactor = clamp(roughnessFactor - hard*.06 + grain*.4 - .15*scratch, .16, 1.);
        #include <lights_physical_fragment>
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 eye = normalize(vViewPosition);
        vec3 reflected = reflect(-eye,normal);
        float rim = pow(1.-clamp(dot(normal,eye),0.,1.),3.);
        float strip = 1.-smoothstep(.03,.23,abs(reflected.y-.53));
        float glint = strip * (.25+.75*abs(reflected.x)) * hard;
        outgoingLight += vec3(.54,.78,1.) * (.23*rim+.17*glint) * (.54+metalnessFactor);
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}
