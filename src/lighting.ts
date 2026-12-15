import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export function supportsHDR(renderer: T.WebGLRenderer) {
  return (
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  )
}

function capture(renderer: T.WebGLRenderer, scene: T.Scene, probe: T.Scene) {
  const generator = new T.PMREMGenerator(renderer)
  const target = generator.fromScene(probe, 0, 0.1, 2800)
  generator.dispose()
  scene.environment = target.texture
  return target
}

// Capture only the backdrop. The real sky meshes share their materials with
// these clones, including the panorama UVs and Sunspire's procedural planet.
export function skyLight(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  sky: T.Object3D,
  ground?: string,
) {
  const probe = new T.Scene()
  const dome = sky.clone()
  dome.position.set(0, 0, 0)
  probe.add(dome)
  if (!ground) return capture(renderer, scene, probe)
  const floor = new T.Mesh(new T.CircleGeometry(80, 48), new T.MeshBasicMaterial({ color: ground }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -2
  probe.add(floor)
  const target = capture(renderer, scene, probe)
  floor.geometry.dispose()
  floor.material.dispose()
  return target
}

// The locker and cruiser have overhead panels in place of open sky.
export function roomLight(renderer: T.WebGLRenderer, scene: T.Scene, intensity: number) {
  if (!supportsHDR(renderer)) return
  const room = new RoomEnvironment()
  const target = capture(renderer, scene, room)
  scene.environmentIntensity = intensity
  room.dispose()
  return target
}
