import * as T from 'three'

// Layer one contains only scenery above the waterline. Never mirror the HUD or actors.
export function planarReflection(scene: T.Scene) {
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(1)
  const target = new T.WebGLRenderTarget(640, 360)
  const transform = new T.Matrix4()
  let cached = false
  const direction = new T.Vector3()
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4()
  function update(camera: T.PerspectiveCamera, renderer: T.WebGLRenderer, reflect: boolean) {
    if (cached && !reflect) return
    // Only the static architecture is reflected. Reuse its view while the waves move.
    if (
      cached &&
      lastView.equals(camera.matrixWorld) &&
      lastProjection.equals(camera.projectionMatrix)
    )
      return
    lastView.copy(camera.matrixWorld)
    lastProjection.copy(camera.projectionMatrix)
    cached = true
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    camera.getWorldDirection(direction)
    direction.y *= -1
    mirror.up.copy(camera.up)
    mirror.up.y *= -1
    mirror.lookAt(direction.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    transform.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    const shadows = renderer.shadowMap.autoUpdate
    try {
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
    }
  }
  return {
    update,
    transform,
    target,
    resize: (width: number) => {
      if (target.width === width) return
      target.setSize(width, Math.round((width * 9) / 16))
      cached = false
    },
    dispose: () => {
      target.dispose()
    },
    invalidate: () => {
      cached = false
    },
  }
}
