import * as T from 'three'
import type { Point } from '../arena'
import { bakedLevels, type ModelName } from '../detail'
import { assetMaterial } from '../finish'
import { scan } from '../rendering/weathered'
import { dispose } from '../sculpt'

export type Pose = {
  x: number
  y?: number
  z: number
  /** Turn around the vertical axis. At zero the front of a part faces +Z. */
  turn?: number
  scale?: readonly [number, number, number]
  tilt?: number
}
const place = new T.Object3D()
const cell = 36
/** Too low, too thin or too far up for anybody to miss a shadow. */
const shadeless = new Set<ModelName>([
  'Banner',
  'Buoy',
  'Cables',
  'Fern',
  'Gulls',
  'Lighthouse',
  'PipeRun',
  'Scrap',
  'TidePool',
  'WeaponRack',
])

/** Metres from the edge of a batch at which its parts lose their small details. */
const detailed = 24
/** Mostly seen from far away, where a reduced outline is all anybody would notice. */
const landmarks = new Set<ModelName>(['WreckHull', 'Lighthouse', 'OldShip', 'Palm'])
/** Corners of a part that is worth reducing. */
const heavy = 3300
const middle = new T.Vector3(),
  spot = new T.Vector3()

/**
 * Collects poses for the parts of art/Wreck.blend and draws each part in one batch. The plain blocks
 * underneath stay visible until the models arrive, or for good when they never do.
 */
export class KitParts {
  /** Keyed by part and by the piece of the map it stands on, so whatever is out of view is skipped. */
  private poses = new Map<string, { name: ModelName; list: T.Matrix4[] }>()
  readonly meshes: T.InstancedMesh[] = []
  private detailed: { mesh: T.InstancedMesh; near: T.BufferGeometry; far: T.BufferGeometry }[] = []
  add(name: ModelName, { x, y = 0, z, turn = 0, scale = [1, 1, 1], tilt = 0 }: Pose) {
    place.position.set(x, y, z)
    place.rotation.set(tilt, turn, 0, 'YXZ')
    place.scale.set(...scale)
    place.updateMatrix()
    const key = [name, Math.floor(x / cell), Math.floor(z / cell)].join(',')
    const batch = this.poses.get(key) ?? { name, list: [] }
    batch.list.push(place.matrix.clone())
    this.poses.set(key, batch)
  }

  finish(parent: T.Object3D, material: T.Material, shadows = true) {
    for (const { name, list: poses } of this.poses.values()) {
      const mesh = new T.InstancedMesh(blank(), material, poses.length)
      for (const [index, pose] of poses.entries()) mesh.setMatrixAt(index, pose)
      mesh.castShadow = shadows && !shadeless.has(name)
      mesh.receiveShadow = shadows
      // Nothing has a size before the model arrives.
      mesh.frustumCulled = false

      parent.add(mesh)
      this.meshes.push(mesh)
      let gone = false
      const left = () => (gone = true)
      mesh.geometry.addEventListener('dispose', left)
      void bakedLevels(name)
        .then((levels) => {
          if (!levels || gone) return
          mesh.geometry.removeEventListener('dispose', left)
          mesh.geometry.dispose()
          const near = levels.near.clone()
          const far = levels.far.clone()
          mesh.geometry = near
          mesh.computeBoundingSphere()
          mesh.frustumCulled = true
          if (!landmarks.has(name) && (near.index?.count ?? 0) > heavy)
            this.detailed.push({ mesh, near, far })
          // The scene only cleans up the one in use.
          const clear = () => {
            for (const level of [near, far]) level.removeEventListener('dispose', clear)
            near.dispose()
            far.dispose()
          }
          for (const level of [near, far]) level.addEventListener('dispose', clear)
        })
        .catch((error: unknown) => console.warn('Missing kit part ' + name, error))
    }
    this.poses.clear()
    return this.meshes
  }

  /** Whole batches trade places with their reduced versions, once nobody can tell from there. */
  update(eye: Point) {
    for (const { mesh, near, far } of this.detailed) {
      if (!mesh.boundingSphere) continue
      const { center, radius } = mesh.boundingSphere
      const away =
        middle.copy(center).applyMatrix4(mesh.matrixWorld).distanceTo(spot.copy(eye)) - radius
      // A little slack, so standing on the line does not make it flicker.
      const reach = mesh.geometry === near ? detailed + 1.5 : detailed
      const wanted = away > reach ? far : near
      if (mesh.geometry !== wanted) mesh.geometry = wanted
    }
  }
}
/** Nothing to see, but with every attribute the shaders ask for, so they compile while loading. */
function blank() {
  const geometry = new T.BufferGeometry()
  for (const name of ['position', 'normal', 'color', 'glow'])
    geometry.setAttribute(name, new T.Float32BufferAttribute(new Float32Array(9), 3))
  geometry.setAttribute('surface', new T.BufferAttribute(new Uint8Array(6), 2, true))
  return geometry
}

/** A dark cabin with a few bright lines. Curved metal needs something to reflect. */
export function cabinReflections(renderer: T.WebGLRenderer) {
  const cabin = new T.Scene()
  const panel = (color: string, power: number, w: number, h: number, at: readonly number[]) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    )
    mesh.position.set(at[0], at[1], at[2])
    mesh.lookAt(0, 0, 0)
    cabin.add(mesh)
  }
  const shell = new T.Mesh(
    new T.BoxGeometry(24, 9, 24),
    new T.MeshBasicMaterial({ color: '#140d22', side: T.BackSide }),
  )
  cabin.add(shell)
  panel('#cfd6ff', 5, 7, 2.2, [0, 4.2, 1])
  panel('#ff9ae0', 2.4, 3, 1.4, [7, 3.6, -5])
  for (const [x, z] of [
    [0, -11],
    [0, 11],
    [-11, 0],
    [11, 0],
  ])
    panel('#48ffdc', 4, 15, 0.3, [x, 0.9, z])
  panel('#5a3a9c', 1.1, 20, 2.6, [0, -3.6, -9])
  panel('#ffb36a', 1.6, 2, 3, [-9, 1, 7])
  const generator = new T.PMREMGenerator(renderer)
  const target = generator.fromScene(cabin, 0.015, 0.1, 100)
  generator.dispose()
  dispose(cabin)
  return target
}

/** The metal of the wreck. It carries its own reflections, so it never mirrors the sky indoors. */
export function wreckMetal(reflections: T.Texture) {
  const material = assetMaterial()
  material.envMap = reflections
  material.envMapIntensity = 1.7

  return material
}

type Scan = {
  /** Tiles per metre. */
  scale: number
  gain: number
  relief: number
  roughness: number
  tint?: string
}
/** Photographed stone wrapped around any shape from three sides. Works for batches as well. */
export function scannedStone(name: string, { scale, gain, relief, roughness, tint }: Scan) {
  const map = scan(name)
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    color: tint ?? '#ffffff',
  })
  material.addEventListener('dispose', () => map.dispose())
  material.customProgramCacheKey = () => 'scanned-stone'
  material.onBeforeCompile = (shader) => {
    shader.uniforms['scanMap'] = { value: map }
    shader.uniforms['scan'] = { value: new T.Vector3(scale, gain, relief) }
    const shared = 'varying vec3 wPos;\nvarying vec3 wNormal;\n'
    shader.vertexShader =
      shared +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 at=vec4(transformed,1.); vec3 up=normal;
        #ifdef USE_INSTANCING
          at=instanceMatrix*at; up=mat3(instanceMatrix)*up;
        #endif
        wPos=(modelMatrix*at).xyz; wNormal=mat3(modelMatrix)*up;`,
      )
    shader.fragmentShader =
      shared +
      `uniform sampler2D scanMap; uniform vec3 scan;
      vec3 wrap(vec3 p,vec3 share){
        return texture2D(scanMap,p.zy).rgb*share.x+texture2D(scanMap,p.xz).rgb*share.y+texture2D(scanMap,p.xy).rgb*share.z;
      }\n` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
          vec3 share=pow(abs(normalize(wNormal)),vec3(5.));
          share/=share.x+share.y+share.z;
          vec3 stone=wrap(wPos*scan.x,share);
          // A second, much larger copy breaks up the repeat.
          vec3 broad=wrap(wPos*scan.x*.23+3.7,share);
          float grey=dot(stone,vec3(.33));
          diffuseColor.rgb*=mix(stone,vec3(grey),.12)*(.55+1.1*dot(broad,vec3(.33)))*scan.y;
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          vec3 eyeAt=-vViewPosition,sx=dFdx(eyeAt),sy=dFdy(eyeAt);
          float height=grey*scan.z;
          vec3 r1=cross(sy,normal),r2=cross(normal,sx);
          float det=dot(sx,r1);
          normal=normalize(abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));
          `,
        )
  }
  return material
}

/** The rock every shore is made of. */
export const cliffStone = () =>
  scannedStone('limestone', { scale: 0.15, gain: 1.95, relief: 0.26, roughness: 0.93 })
