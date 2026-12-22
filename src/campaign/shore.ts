import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Block, Point } from '../arena'
import { paint, randomSequence, texture } from '../surface'
import { assetMaterial } from '../finish'
import { scan } from '../rendering/weathered'
import { Shapes } from '../shapes'
import { cliffStone, KitParts } from './kitParts'

// A volcanic cay: black sand, basalt and warm shallows. Everything that makes an island read as an
// island happens where land and water meet, so both come from the same map of the coast.
const inside = ({ x, z, w, d }: Block, at: { x: number; z: number }) =>
  Math.abs(at.x - x) < w / 2 && Math.abs(at.z - z) < d / 2

/** 0 on land, rising to 1 in deep water. */
function coastline(blocks: readonly Block[], radius: number) {
  const size = 256
  const c = paint(size)
  c.fillStyle = '#000'
  c.fillRect(0, 0, size, size)
  c.translate(size / 2, size / 2)
  // The map covers twice the island, so the open sea around it is part of the same picture.
  c.scale(size / (radius * 4), size / (radius * 4))
  c.fillStyle = '#fff'
  c.fillRect(-radius * 2, -radius * 2, radius * 4, radius * 4)
  c.fillStyle = '#000'
  c.fillRect(-radius, -radius, radius * 2, radius * 2)
  c.fillStyle = '#fff'
  for (const { kind, x, z, w, d } of blocks)
    if (kind === 'sea') c.fillRect(x - w / 2 - 0.1, z - d / 2 - 0.1, w + 0.2, d + 0.2)
  const soft = paint(size)
  soft.filter = 'blur(3px)'
  soft.drawImage(c.canvas, 0, 0)
  const map = new T.CanvasTexture(soft.canvas)
  map.flipY = false
  return map
}

/** Sun, sky and clouds over a warm evening. The low sun is what gives everything a shape. */
export function shoreSky(scene: T.Scene, scale: number) {
  const texture = new T.TextureLoader().load('art/cove-sky.webp')
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping
  texture.anisotropy = 4
  texture.repeat.set(2, 2.4)
  texture.offset.set(-0.035, -1.116)
  const dome = new T.Mesh(
    new T.SphereGeometry(164, 96, 60),
    new T.MeshBasicMaterial({ map: texture, color: '#fff0e0', side: T.BackSide, fog: false }),
  )
  // Always behind everything, even behind islets that are further away than the dome.
  dome.renderOrder = -20
  dome.material.depthWrite = dome.material.depthTest = false

  const ambient = new T.HemisphereLight('#9fc0f0', '#9a7858', 0.72)
  const sun = new T.DirectionalLight('#ffcb8f', 4.6)
  sun.position.set(-34, 23, 17).multiplyScalar(scale)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -36 * scale,
    right: 36 * scale,
    top: 30 * scale,
    bottom: -30 * scale,
    near: 0.1,
    far: 110 * scale,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.06
  sun.shadow.bias = -0.0003
  sun.shadow.radius = 2
  scene.background = new T.Color('#b9cbe0')
  scene.fog = new T.Fog('#b4c6da', 55 * scale, 260 * scale)
  scene.add(ambient, sun, dome)
  return { dome, texture, ground: '#a08468' }
}

/**
 * Photographed sand, tinted by a painted map of the whole island: shade around everything that
 * stands on it, green near the rocks, and dark mirror-wet sand along the water.
 */
export function shoreGround(scene: T.Scene, blocks: readonly Block[], radius: number) {
  const c = paint(2048),
    rand = randomSequence(977)
  const size = radius * 2 + 0.6
  c.translate(1024, 1024)
  c.scale(2048 / size, 2048 / size)
  c.fillStyle = '#d9d2ca'
  c.fillRect(-radius - 1, -radius - 1, size + 2, size + 2)
  const wash = (x: number, z: number, r: number, color: string) => {
    const g = c.createRadialGradient(x, z, 0, x, z, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  const anywhere = () => (rand() * 2 - 1) * radius
  for (let i = 0; i < 260; i++)
    wash(
      anywhere(),
      anywhere(),
      2 + rand() * 10,
      ['#8f7f7260', '#fff1dc58', '#7d8a5a4c', '#6a5c5440'][i % 4],
    )
  // Grass creeps out from under the cliffs, and everything darkens where it meets the sand.
  for (const { kind, x, z, w, d, bottom } of blocks) {
    if (kind === 'sea' || kind === 'step' || bottom) continue
    const steps = kind === 'rock' ? 20 : 12
    for (let i = 1; i <= steps; i++) {
      const b = i * i * 0.0065
      c.fillStyle = kind === 'rock' && i > 11 ? '#5f6b3a14' : '#2a1c1a1c'
      c.beginPath()
      c.roundRect(x - w / 2 - b, z - d / 2 - b, w + 2 * b, d + 2 * b, b + 0.2)
      c.fill()
    }
  }
  const sand = scan('sand')
  const material = new T.MeshStandardMaterial({ map: texture(c), roughness: 0.95 })
  material.addEventListener('dispose', () => sand.dispose())
  const coast = { value: coastline(blocks, radius) }
  material.onBeforeCompile = (shader) => {
    shader.uniforms['sand'] = { value: sand }
    shader.uniforms['coast'] = coast
    shader.uniforms['reach'] = { value: radius * 2 }
    shader.vertexShader =
      'varying vec3 wPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n wPos=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 wPos; uniform sampler2D sand, coast; uniform float reach;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 at=wPos.xz;
          // Two copies at odds with each other, so the eye never finds the tile.
          vec3 grains=texture2D(sand,at*.31).rgb;
          vec3 dunes=texture2D(sand,mat2(.8,-.6,.6,.8)*at*.083).rgb;
          float swell=dot(dunes,vec3(.33));
          float grit=dot(grains,vec3(.33));
          diffuseColor.rgb*=mix(grains,dunes,.38)*(.72+.62*swell);
          float sea=texture2D(coast,at/(reach*2.)+.5).r;
          float wet=smoothstep(.02,.42,sea+(swell-.5)*.12);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.4,.38,.4),wet);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(roughness,.16,wet*wet);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          vec3 eyeAt=-vViewPosition,sx=dFdx(eyeAt),sy=dFdy(eyeAt);
          float height=(grit*.022+swell*.1)*(1.-wet*.85);
          vec3 r1=cross(sy,normal),r2=cross(normal,sx);
          float det=dot(sx,r1);
          normal=normalize(abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));`,
        )
  }
  const ground = new T.Mesh(new T.PlaneGeometry(size, size), material)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
}

/** Water around the drawing and out to the horizon, in one draw. */
function sea(scene: T.Scene, blocks: readonly Block[], radius: number) {
  const uniforms = {
    time: { value: 0 },
    coast: { value: coastline(blocks, radius) },
    reach: { value: radius * 2 },
    light: { value: 1 },
  }
  const material = Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      vertexShader: `
        varying vec3 at;
        void main() {
          vec4 p = modelMatrix * vec4(position, 1.);
          at = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 at;
        uniform float time, reach, light;
        uniform sampler2D coast;
        // Waves from five directions. None of them share a length, so no pattern repeats.
        vec3 waves(vec2 p, float fade) {
          vec3 sum = vec3(0.);
          float size = .32, push = .5;
          vec2 way = vec2(.8, .6);
          for (int i = 0; i < 7; i++) {
            float at = dot(p, way) * push + time * (.7 + push * .35);
            float s = sin(at + 1.4 * sin(at * .37 + float(i)));
            sum += vec3(way * cos(at) * size * push, s * size);
            way = mat2(.36, -.93, .93, .36) * way;
            push *= 1.62;
            size *= .56 * mix(1., fade, float(i) / 7.);
          }
          return sum;
        }
        void main() {
          float depth = texture2D(coast, clamp(at.xz / (reach * 2.) + .5, .002, .998)).r;
          if (depth < .4) discard;
          vec3 look = cameraPosition - at;
          float far = length(look);
          vec3 eye = look / far;
          vec3 w = waves(at.xz * .62, exp(-far * .018));
          // Far waves are smaller than a pixel. Flattening them stops the water from crawling.
          float calm = (smoothstep(.42, .9, depth) * .75 + .25) * (.12 + .88 * exp(-far * .022));
          vec3 n = normalize(vec3(-w.xy * 1.15 * calm, 1.).xzy);
          float fresnel = .03 + .97 * pow(1. - max(dot(n, eye), 0.), 5.);
          vec3 bounce = reflect(-eye, n);
          vec3 sun = normalize(vec3(-34., 23., 17.));
          vec3 sky = mix(vec3(.27, .36, .47), vec3(.03, .1, .25), smoothstep(.02, .6, bounce.y));
          sky += vec3(1., .72, .42) * pow(max(dot(bounce, sun), 0.), 7.) * .55;
          vec3 body = mix(vec3(.13, .48, .46), vec3(.012, .11, .2), smoothstep(.48, 1., depth));
          body += vec3(.05, .16, .14) * max(w.z, 0.) * calm;
          vec3 color = mix(body, sky, fresnel);
          color += vec3(1., .82, .56) * pow(max(dot(bounce, sun), 0.), 420.) * 6.;
          // Two rows of foam wash up the beach, thin out and slide back.
          float surge = .045 * sin(time * .55 + at.x * .09 + at.z * .07) + w.z * .03;
          float lace = .5 + .5 * sin(at.x * 5.1 + w.x * 9.) * sin(at.z * 4.7 + w.y * 9.);
          float close = exp(-far * .012);
          float front = close * smoothstep(.05, .0, abs(depth - .475 - surge)) * (.45 + .55 * lace);
          float second = close * smoothstep(.035, .0, abs(depth - .6 - surge * .7)) * lace * .55;
          color = mix(color, vec3(.96, .97, .95), clamp(front + second, 0., .92));
          float haze = smoothstep(reach * .5, reach * 1.9, length(at.xz));
          color = mix(color, vec3(.34, .44, .56), haze * .6);
          gl_FragColor = vec4(color * light, smoothstep(.4, .52, depth + surge) * .97);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
  const water = new T.Mesh(new T.PlaneGeometry(radius * 8, radius * 8), material)
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.05
  scene.add(water)
  return uniforms
}

/** Photographed plants on crossed cards: grass, a shrub, a wind-bent tree and pandanus. */
function plants(scene: T.Scene) {
  const atlas = scan('cove-plants')
  const material = new T.MeshLambertMaterial({ map: atlas, alphaTest: 0.45, side: T.DoubleSide })
  const kinds = { grass: [0, 0.5], shrub: [0.5, 0.5], tree: [0, 0], pandanus: [0.5, 0] } as const
  const clock = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms['wind'] = clock
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 root=instanceMatrix[3].xyz;
          float gust=sin(wind*1.3+root.x*.31+root.z*.23)+.4*sin(wind*3.1+root.z);
          transformed.x+=position.y*position.y*.035*gust;
        #endif`,
      )
  }
  const poses = new Map<keyof typeof kinds, T.Matrix4[]>()
  const pose = new T.Object3D()
  return {
    add(kind: keyof typeof kinds, x: number, y: number, z: number, size: number, turn: number) {
      pose.position.set(x, y, z)
      pose.rotation.set(0, turn, 0)
      pose.scale.setScalar(size)
      pose.updateMatrix()
      const list = poses.get(kind) ?? []
      list.push(pose.matrix.clone())
      poses.set(kind, list)
    },
    finish() {
      for (const [kind, list] of poses) {
        const [u, v] = kinds[kind]
        const cards = [0, Math.PI / 3, (2 * Math.PI) / 3].map((turn) => {
          const card = new T.PlaneGeometry(1.2, 1).translate(0, 0.46, 0).rotateY(turn)
          const { uv, normal } = card.attributes
          for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, u + 0.004 + uv.getX(i) * 0.492, v + 0.004 + uv.getY(i) * 0.492)
            // Lit like the ground they grow on. Cards facing away would turn black.
            normal.setXYZ(i, 0, 1, 0)
          }
          return card
        })
        const mesh = new T.InstancedMesh(mergeGeometries(cards), material, list.length)
        for (const [index, matrix] of list.entries()) mesh.setMatrixAt(index, matrix)
        mesh.receiveShadow = true
        scene.add(mesh)
      }
      return clock
    },
  }
}

/** Cliffs, palms and undergrowth on dry land, and a few islets on the horizon. */
export function shoreScenery(scene: T.Scene, blocks: readonly Block[], radius: number) {
  const rand = randomSequence(312)
  const water = sea(scene, blocks, radius)
  const stone = cliffStone()
  const rocks = new KitParts(),
    palms = new KitParts()
  const green = plants(scene)
  const standing = blocks.filter(({ kind, bottom }) => !bottom && kind !== 'sea')
  const covered = (x: number, z: number, room = 0) =>
    standing.some((b) => inside({ ...b, w: b.w + room * 2, d: b.d + room * 2 }, { x, z }))
  const wet = (x: number, z: number) =>
    blocks.some((b) => b.kind === 'sea' && inside({ ...b, w: b.w + 1.6, d: b.d + 1.6 }, { x, z }))
  const cores = new Shapes()
  const cliffs = ['CliffA', 'CliffB', 'CliffC'] as const
  for (const { kind, x, z, w, d, h } of blocks) {
    if (kind !== 'rock') continue
    cores.box(x, h * 0.46, z, w - 0.5, h * 0.92, d - 0.5, '#ffffff')
    if (Math.max(w, d) < 3.4) {
      // Towers and pillars: one rock each, flat enough on top to stand on.
      rocks.add(h > 4.2 ? 'CliffC' : 'CliffA', {
        x,
        z,
        turn: rand() * 6.28,
        scale: [w / 3.5, h / (h > 4.2 ? 7.5 : 8.4), d / 2.7],
      })
      continue
    }
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const span = dz ? w : d
      const turn = Math.atan2(dx, dz)
      for (let at = -span / 2 + 0.8; at < span / 2; at += 2.1 + rand() * 0.7) {
        const px = x + (dz ? at : dx * (w / 2)),
          pz = z + (dz ? dz * (d / 2) : at)
        if (covered(px + dx * 0.9, pz + dz * 0.9) || Math.abs(px) > radius || Math.abs(pz) > radius)
          continue
        const beach = !wet(px + dx * 2, pz + dz * 2)
        const tall = 0.86 + rand() * 0.42
        rocks.add(cliffs[Math.floor(rand() * 3)], {
          x: px - dx * 0.75,
          y: -0.25,
          z: pz - dz * 0.75,
          turn: turn + (rand() - 0.5) * 0.5 + (rand() > 0.5 ? Math.PI : 0),
          scale: [0.8 + rand() * 0.3, tall, 0.82 + rand() * 0.16],
        })
        const top = h * tall
        if (rand() > 0.45)
          green.add(
            rand() > 0.5 ? 'shrub' : 'pandanus',
            px - dx * (0.3 + rand()),
            top - 0.9,
            pz - dz * (0.3 + rand()),
            1.7 + rand() * 1.9,
            rand() * 6,
          )
        if (!beach) continue
        // Rubble and grass at the foot soften the line where stone meets sand.
        if (rand() > 0.35)
          rocks.add(rand() > 0.4 ? 'BoulderA' : 'BoulderB', {
            x: px + dx * (0.1 + rand() * 0.5) + dz * (rand() - 0.5) * 2,
            y: -0.12,
            z: pz + dz * (0.1 + rand() * 0.5) + dx * (rand() - 0.5) * 2,
            turn: rand() * 6.28,
            scale: [0.35 + rand() * 0.6, 0.35 + rand() * 0.55, 0.35 + rand() * 0.6],
          })
        for (let i = 0; i < 3; i++)
          green.add(
            i === 2 && rand() > 0.6 ? 'pandanus' : 'grass',
            px + dx * (0.2 + rand() * 1.1) + dz * (rand() - 0.5) * 2.4,
            -0.04,
            pz + dz * (0.2 + rand() * 1.1) + dx * (rand() - 0.5) * 2.4,
            0.5 + rand() * 0.75,
            rand() * 6,
          )
      }
    }
    for (let i = 0; i < (w * d) / 16; i++) {
      const px = x + (rand() - 0.5) * (w - 1.6),
        pz = z + (rand() - 0.5) * (d - 1.6)
      if (rand() > 0.5)
        palms.add('Palm', {
          x: px,
          y: h - 0.7,
          z: pz,
          turn: rand() * 6.28,
          tilt: (rand() - 0.5) * 0.2,
          scale: [0.95, 0.8 + rand() * 0.45, 0.95],
        })
      else green.add('tree', px, h - 0.5, pz, 3.4 + rand() * 2, rand() * 6)
    }
  }
  if (cores.pieces.length > 0) cores.textured(scene, stone)
  for (let i = 0; i < 260; i++) {
    const x = (rand() * 2 - 1) * radius,
      z = (rand() * 2 - 1) * radius
    if (covered(x, z, 0.5) || wet(x, z)) continue
    if (i % 3)
      rocks.add('BoulderA', {
        x,
        y: -0.05,
        z,
        turn: rand() * 6.28,
        scale: [0.12 + rand() * 0.2, 0.1 + rand() * 0.14, 0.12 + rand() * 0.2],
      })
    else green.add('grass', x, -0.05, z, 0.45 + rand() * 0.5, rand() * 6)
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + 0.4,
      far = radius * (1.75 + rand() * 1.3),
      size = 2.2 + rand() * 4
    for (let j = 0; j < 3; j++)
      rocks.add(cliffs[(i + j) % 3], {
        x: Math.sin(a) * far + (rand() - 0.5) * size * 4,
        y: -1.5,
        z: Math.cos(a) * far + (rand() - 0.5) * size * 4,
        turn: rand() * 6.28,
        scale: [size * (0.8 + rand() * 0.6), size * (0.35 + rand() * 0.5), size],
      })
  }
  rocks.finish(scene, stone)
  const bark = assetMaterial()
  bark.side = T.DoubleSide
  palms.finish(scene, bark)
  const wind = green.finish()
  return (time: number, eye: Point, light = 1) => {
    rocks.update(eye)
    palms.update(eye)
    wind.value = time
    water.time.value = time
    water.light.value = light
  }
}
