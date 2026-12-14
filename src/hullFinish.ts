import * as T from 'three'
import { alloy } from './alloy'
import type { Shapes } from './shapes'

// Half-metre samples of the spill from fixed strip lights. Bake it once when
// the ship is assembled, before the emitters merge into a single draw call.
function irradiance() {
  const w = 80,
    h = 36,
    d = 364
  const pixels = new Uint8Array(w * h * d * 4)
  const field = new T.Data3DTexture(pixels, w, h, d)
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  const bounds = new T.Box3()
  function bake(lamps: Shapes) {
    for (const light of lamps.pieces) {
      bounds.setFromObject(light)
      const { min: a, max: b } = bounds
      const color = light.material.color
      const x0 = Math.max(0, Math.floor(a.x * 2 + 32)),
        x1 = Math.min(w, b.x * 2 + 48)
      const y0 = Math.max(0, Math.floor(a.y * 2 - 6)),
        y1 = Math.min(h, b.y * 2 + 10)
      const z0 = Math.max(0, Math.floor(a.z * 2 + 174)),
        z1 = Math.min(d, b.z * 2 + 190)
      const size = Math.max(b.x - a.x, b.y - a.y, b.z - a.z)
      const power =
        Math.min(1, 0.2 + 0.39 * size) * (light.geometry.type === 'CylinderGeometry' ? 0.38 : 1)
      for (let z = z0; z < z1; z++) {
        const p = (z - 181.5) * 0.5
        const dz = Math.max(a.z - p, 0, p - b.z)
        for (let y = y0; y < y1; y++) {
          const q = (y - 1.5) * 0.5
          const dy = Math.max(a.y - q, 0, q - b.y)
          const yz = dy * dy + dz * dz
          for (let x = x0; x < x1; x++) {
            const r = (x - 39.5) * 0.5
            const dx = Math.max(a.x - r, 0, r - b.x)
            const rr = yz + dx * dx
            if (rr >= 16) continue
            const at = 4 * ((z * h + y) * w + x)
            const flux = power * (204 / (1 + rr * 2.7) - 4.6)
            pixels[at] = Math.min(255, pixels[at] + color.r * flux)
            pixels[at + 1] = Math.min(255, pixels[at + 1] + color.g * flux)
            pixels[at + 2] = Math.min(255, pixels[at + 2] + color.b * flux)
          }
        }
      }
    }
  }
  return { field, bake }
}

export function hullFinish() {
  const metal = alloy(),
    { field, bake } = irradiance()
  const mirror = new T.PerspectiveCamera(),
    transform = new T.Matrix4(),
    direction = new T.Vector3()
  mirror.layers.set(2)
  const target = new T.WebGLRenderTarget(384, 216, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4()
  let cached = false
  // Only the architecture and lamps appear in this blurred reflection.
  function reflect(scene: T.Scene, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) {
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
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    mirror.up.y *= -1
    mirror.lookAt(direction.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    transform.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    try {
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
    }
  }
  function finish(mesh: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>, floor = false) {
    const mat = mesh.material
    mat.customProgramCacheKey = () => (floor ? 'polished-deck' : 'brushed-hull')
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        brushed: { value: metal },
        radiance: { value: field },
        reflected: { value: target.texture },
        mirrorVP: { value: transform },
      })
      shader.vertexShader =
        'varying vec3 roomPos, platePos, plateNormal;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        roomPos=(modelMatrix*vec4(position,1.)).xyz;
        platePos=position;
        plateNormal=normal;`,
        )
      shader.fragmentShader =
        `
        varying vec3 roomPos,platePos,plateNormal;
        uniform highp sampler3D radiance;
        uniform sampler2D brushed;
        uniform sampler2D reflected;
        uniform mat4 mirrorVP;
      ` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 axis=abs(plateNormal);
        vec2 st=axis.x>max(axis.y,axis.z)?platePos.zy:axis.y>axis.z?platePos.xz:platePos.xy;
        vec3 detail=texture2D(brushed,st/5.6).rgb;
        vec3 grit=texture2D(brushed,st/1.82).rgb;
        vec3 spill=texture(radiance,(roomPos+vec3(20.,1.,91.))/vec3(40.,18.,182.)).rgb;
        float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float pattern=clamp(1.+(detail.r-.52)*2.1+(grit.g-.5)*.33,.16,1.66);
        vec3 indirect=spill*(.12+diffuseColor.rgb*1.36);
        ${
          floor
            ? `
          vec4 proj=mirrorVP*vec4(roomPos,1.);
          vec2 uv=proj.xy/proj.w*.5+.5;
          uv+=vec2(detail.g-.5,grit.b-.5)*vec2(.014,.059);
          vec3 shine=textureLod(reflected,clamp(uv,.002,.998),1.25+detail.g).rgb;
          float polish=(.14+.52*grazing*grazing)*smoothstep(.012,.065,diffuseColor.g);
          outgoingLight=(outgoingLight*.59+indirect)*(.59+.41*pattern)+shine*polish;
        `
            : `
          float edge=1.-max(axis.x,max(axis.y,axis.z));
          float occlusion=.58+.42*smoothstep(.02,.85,roomPos.y);
          outgoingLight=(outgoingLight*.83+indirect)*pattern*occlusion;
          outgoingLight+=vec3(.39,.62,.81)*(.14*grazing*grazing+edge*.38)*pattern;
        `
        }
        #include <opaque_fragment>
      `,
        )
    }
  }
  return {
    finish,
    bake,
    reflect,
    invalidate() {
      cached = false
    },
    dispose() {
      field.dispose()
      metal.dispose()
      target.dispose()
    },
  }
}
