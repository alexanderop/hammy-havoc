import * as T from 'three'
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { supportsHDR } from '../lighting'
import { dispose } from '../sculpt'

// Bake only static bounce surfaces. A camera, animated actor or weapon should
// never leave an imprint on the irradiance captured at match startup.
export function localLight(
  scene: T.Scene,
  width: number,
  length: number,
  build: (proxy: T.Scene) => void,
) {
  let grid: LightProbeGridWebGL | undefined
  let density = 0
  return {
    update(renderer: T.WebGLRenderer, requested: number) {
      const n = supportsHDR(renderer) ? requested : 0
      if (density === n) return
      if (grid) {
        scene.remove(grid)
        grid.dispose()
        grid = undefined
      }
      density = n
      if (!n) return
      const proxy = new T.Scene()
      proxy.background = new T.Color(0x161b23)
      build(proxy)
      grid = new LightProbeGridWebGL(width, 8, length, n, 2, n + 1)
      grid.position.y = 3
      grid.bake(renderer, proxy, { cubemapSize: 8, near: 0.08, far: 90 })
      scene.add(grid)
      dispose(proxy)
    },
    dispose() {
      grid?.dispose()
    },
  }
}

export function cascades(scene: T.Scene, sun: T.DirectionalLight, range: number) {
  const light = new SunLight(sun.color, sun.intensity)
  light.position.copy(sun.position)
  light.castShadow = true
  light.shadow.camera.far = range
  light.shadow.mapSize.setScalar(1536)
  light.shadow.normalBias = 0.026
  light.shadow.bias = -0.0002
  light.layers.mask = sun.layers.mask
  light.visible = false
  scene.add(light)
  return {
    enable(active: boolean) {
      light.visible = active
      sun.visible = !active
    },
    dispose() {
      light.dispose()
    },
  }
}
