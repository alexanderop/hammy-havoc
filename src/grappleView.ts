import * as T from 'three'
import { retract, windup, type Grapple } from './sim/grapple'
import { sound, tone } from './audio'

const smooth = T.MathUtils.smoothstep

export function reach(h?: Grapple) {
  if (!h) return 0
  return (
    smooth(h.age, 0, windup) *
    (1 - smooth(h.released ? h.age - h.released : 0, 0.045, retract + 0.07))
  )
}

// Depth-tested strip with a moving braid. The width tapers at the wrist
// and grows at distance to keep the far end legible against bright skies.
export function tether(scene: T.Scene) {
  const count = 32
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1, 1, count),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { travel: { value: 0 }, lengthM: { value: 0 } },
      vertexShader: `
    varying vec2 st;
    void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
      fragmentShader: `
    varying vec2 st;
    uniform float travel;
    uniform float lengthM;
    void main(){
      float x=st.x*2.-1.;
      float t=st.y*lengthM-travel;
      float weave=0.5+0.5*cos(84.*t+x*4.);
      float stripe=step(.84,fract(t*1.7));
      vec3 wire=mix(vec3(.015,.03,.05),vec3(.59,.76,.82),(.32+.68*weave)*(1.-x*x));
      wire=mix(wire,vec3(.06,.9,1.),stripe*.82);
      gl_FragColor=vec4(wire,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  mesh.frustumCulled = false
  const vertices = mesh.geometry.attributes['position']
  const head = new T.Group()
  const bolt = new T.Mesh(
    new T.OctahedronGeometry(0.115),
    new T.MeshBasicMaterial({ color: 0xffbd53 }),
  )
  bolt.scale.z = 1.8
  const flash = new T.Mesh(
    new T.RingGeometry(0.79, 1, 16),
    new T.MeshBasicMaterial({
      color: 0x94ffff,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  )
  head.add(bolt, flash)
  scene.add(mesh, head)
  mesh.visible = head.visible = false
  const start = new T.Vector3(),
    end = new T.Vector3(),
    point = new T.Vector3(),
    side = new T.Vector3(),
    line = new T.Vector3()
  let previous: Grapple | undefined
  return (h: Grapple | undefined, socket: T.Object3D, camera: T.Camera, local: boolean) => {
    if (local && h) {
      if (!previous) {
        sound('latch', 0.33, -0.45, 1.6)
        tone(910, 0.13, 175, 0.05, 'triangle')
      }
      if (
        (!h.released || h.collected) &&
        h.age >= h.flight &&
        (!previous || previous.age < h.flight)
      ) {
        sound('impact', 0.38, 0, 1.65)
        tone(180, 0.33, 710, 0.045, 'triangle')
      }
      if (h.released && !previous?.released) sound('latch', 0.28, -0.24, 0.87)
    }
    previous = h
    const returning = h?.released ? (h.age - h.released) / retract : 0
    mesh.visible = head.visible = !!h && h.age > windup && returning < 1
    if (!h || !mesh.visible) return undefined
    socket.getWorldPosition(start)
    const out = Math.min(1, ((h.released || h.age) - windup) / Math.max(0.001, h.flight - windup))
    if (out <= 0) {
      mesh.visible = head.visible = false
      return undefined
    }
    end.set(h.at.x, h.at.y, h.at.z).lerp(start, 1 - out * (1 - returning * returning))
    line.subVectors(end, start)
    const length = line.length()
    head.position.copy(end)
    head.quaternion.copy(camera.quaternion)
    const hit = smooth(h.age - h.flight, 0, 0.17)
    flash.visible = (!returning || !!h.collected) && h.age >= h.flight && hit < 1
    flash.scale.setScalar(0.08 + hit * 0.52)
    flash.material.opacity = 1 - hit
    mesh.material.uniforms['travel'].value = h.age * 3
    mesh.material.uniforms['lengthM'].value = length
    side.subVectors(start, camera.position).cross(line).normalize()
    const slack =
      (1 - smooth(h.age, h.flight - 0.03, h.flight + 0.09) + returning) *
      Math.min(0.48, length * 0.045)
    for (let n = 0; n <= count; n++) {
      const u = n / count
      point.copy(start).addScaledVector(line, u)
      point.y += Math.sin(Math.PI * u) * (Math.sin(u * 11 - h.age * 31) * slack - 0.018)
      const radius = Math.min(0.06, 0.004 + point.distanceTo(camera.position) * 0.0026)
      point.addScaledVector(side, -radius)
      vertices.setXYZ(n * 2, point.x, point.y, point.z)
      point.addScaledVector(side, 2 * radius)
      vertices.setXYZ(n * 2 + 1, point.x, point.y, point.z)
    }
    vertices.needsUpdate = true
    return h.collected ? { end, returning } : undefined
  }
}
