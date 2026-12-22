import * as T from 'three'
import { pt, type Point } from '../../arena'
import { bolts, stormSea, stormSky } from './sky'
import { flash, strike, thunderDelay } from './strikes'

/** Dusk under a storm front, above open sea. `reach` widens the shadows for a larger map. */
export function stormLight(scene: T.Scene, clock: { value: number }, reach = 1) {
  const lightning = { value: 0 }
  scene.background = new T.Color('#2b333f')
  scene.fog = new T.Fog('#333c49', 34, 330)
  const ambient = new T.HemisphereLight('#a9c4e6', '#5b5a63', 1.15)
  const sun = new T.DirectionalLight('#ffa562', 3.3)
  sun.position.set(-62, 34, 12).multiplyScalar(reach)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -44 * reach,
    right: 44 * reach,
    top: 40 * reach,
    bottom: -34 * reach,
    near: 1,
    far: 150 * reach,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = 2
  // A cold back light outlines pilots against the dark stone. It casts nothing.
  const cold = new T.DirectionalLight('#7fb4ff', 0.75)
  cold.position.set(46, 22, -8)
  scene.add(ambient, sun, cold)

  const sky = stormSky(scene, lightning)
  const sunward = new T.Vector3(-1, 0.09, 0).normalize()
  stormSea(scene, clock, sunward)
  return { sky, ambient, lightning }
}

/** Lights up the clouds with each strike, and says when its thunder arrives. */
export function thunderstorm(
  scene: T.Scene,
  ambient: T.HemisphereLight,
  lightning: { value: number },
) {
  const discharge = bolts(scene)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const signal: Point[] = [pt()]
  const quiet: Point[] = []
  let base: number | undefined
  return (time: number): readonly Point[] => {
    // The grade scales the light once, after the scenery is built.
    base ??= ambient.intensity
    const { age, bolt } = strike(motion ? time : 0)
    const power = motion ? flash(age) : 0
    lightning.value = power
    ambient.intensity = base * (1 + power * 1.5)
    discharge(bolt, power)
    return motion && age > thunderDelay && age < thunderDelay + 0.4 ? signal : quiet
  }
}
