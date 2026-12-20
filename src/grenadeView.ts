import * as T from 'three'
import { grenade, type Bomb } from './equipment'
import { sound } from './audio'
import { spatialMix } from './soundscape'
import { fusePulse, grenadeModel } from './grenadeModel'
import { gripScale, release, travelDuration } from './grenadeMotion'
import { pilotCenterHeight, type Orb, type Pilot } from './arena'

const smooth = T.MathUtils.smoothstep

// A short tapered afterimage follows sampled positions, including ricochets.
// The ribbon and fuse halo are depth tested so cover hides both.
function tracer(kind: Bomb, parent: T.Group) {
  const count = 10
  const path = Array.from({ length: count }, () => ({ p: new T.Vector3(), time: Infinity }))
  const geometry = new T.PlaneGeometry(1, 1, 1, count - 1)
  const positions = geometry.attributes['position']
  const tint = new T.Color(kind === 'pop' ? 0xff8a19 : 0xb067ff)
  const ribbon = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { tint: { value: tint } },
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform vec3 tint;
      void main(){
        float x=abs(st.x*2.-1.);
        gl_FragColor=vec4(mix(tint,vec3(1.),.78*exp(-64.*x*x)),st.y*.88*exp(-5.*x*x));
        #include <colorspace_fragment>
      }`,
    }),
  )
  ribbon.material.forceSinglePass = true
  ribbon.frustumCulled = false
  const pulse = { value: 0 }
  const charge = { value: 0 }
  const halo = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tint: { value: tint }, pulse, charge },
      vertexShader: `
      varying vec2 st;
      void main(){
        st=2.*uv-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform float pulse,charge;
      uniform vec3 tint;
      void main(){
        float r=dot(st,st);
        float glow=exp(-5.*r)*.58+exp(-28.*r);
        // A broken corona crawls around the clamps once a Sticky grabs.
        float arc=0.;
        if(charge>0. && r>.05 && r<.72){
          float a=atan(st.y,st.x);
          float t=floor(charge*18.);
          float edge=.49+.063*sin(a*7.+t)+.034*sin(19.*a-4.*t)+.018*sin(38.*a+t);
          arc=(1.-smoothstep(.0,.043,abs(sqrt(r)-edge)))*smoothstep(.0,.64,sin(3.*a+charge*13.));
        }
        gl_FragColor=vec4(tint+vec3(.9)*exp(-45.*r)+arc*.58,pulse*glow+arc*.91);
        #include <colorspace_fragment>
      }`,
    }),
  )
  parent.add(ribbon, halo)
  const side = new T.Vector3()
  const ray = new T.Vector3()
  return (p: T.Vector3, camera: T.Camera, time: number, visible: boolean, attached: boolean) => {
    const distance = camera.position.distanceTo(p)
    if (
      !visible ||
      distance < 1.4 ||
      !Number.isFinite(path[0].time) ||
      time > path[0].time ||
      p.distanceToSquared(path[0].p) > 4
    ) {
      for (const sample of path) {
        sample.p.copy(p)
        sample.time = time
      }
    }
    halo.visible = visible && distance > 0.6
    halo.position.copy(p)
    ray.subVectors(camera.position, p).normalize()
    halo.position.addScaledVector(ray, 0.17)
    halo.quaternion.copy(camera.quaternion)
    charge.value = attached && distance > 1.5 ? time : 0
    const beat = fusePulse(time)
    const hot = 1 - smooth(time, 0, 0.28)
    pulse.value = (0.28 + 0.64 * beat + 0.6 * hot) * smooth(distance, 0.6, 4)
    halo.scale.setScalar(1 + 0.43 * beat + 0.42 * hot)
    ribbon.visible = visible && !attached && distance >= 1.4
    if (!ribbon.visible) return
    if (path[1].time - time >= 0.012) {
      for (let i = count - 1; i > 0; i--) {
        path[i].p.copy(path[i - 1].p)
        path[i].time = path[i - 1].time
      }
    }
    path[0].p.copy(p)
    path[0].time = time
    for (let i = 0; i < count; i++) {
      const point = path[i].p
      const w = 0.109 * smooth(distance, 1.3, 4) * (1 - smooth(path[i].time - time, 0, 0.135))
      side
        .subVectors(path[Math.max(0, i - 1)].p, path[Math.min(count - 1, i + 1)].p)
        .cross(ray)
        .normalize()
        .multiplyScalar(w)
      positions.setXYZ(i * 2, point.x - side.x, point.y - side.y, point.z - side.z)
      positions.setXYZ(i * 2 + 1, point.x + side.x, point.y + side.y, point.z + side.z)
    }
    positions.needsUpdate = true
  }
}

// Both grenade kinds share the ribbon and halo programs. A hidden tracer that
// lives as long as the scene lets the optics warm-up link them before combat,
// and keeps them cached while live grenades come and go.
export function grenadeTracerWarmup() {
  const group = new T.Group()
  tracer('pop', group)
  group.visible = false
  return group
}

export function grenadeView(kind: Bomb) {
  const group = new T.Group()
  const model = grenadeModel(kind)
  group.add(model.group)
  const trace = tracer(kind, group)
  const previous = new T.Vector3()
  const anchor = new T.Vector3()
  let attached = false
  let free = false
  let contacted = false
  let lastTime = Infinity
  let spin = 0
  function draw(
    o: Orb,
    players: Pilot[],
    camera: T.Camera,
    yaw: number,
    local: boolean,
    socket?: T.Group,
    first = false,
  ) {
    const owner = players[o.owner]
    const age = grenade.fuse - o.time
    const stuck = o.attached !== -1
    const fresh = lastTime === Infinity
    const hit =
      !fresh && (previous.x * o.v.x < -1 || previous.z * o.v.z < -1 || previous.y * o.v.y < -1)
    if (fresh && local && age < release) {
      sound('latch', 0.32, -0.36, 1.21)
      sound('boost', 0.13, -0.29, 1.69, 0.06)
    }
    if (hit || (stuck && !attached && !fresh)) {
      const mix = spatialMix(
        o.p.x - camera.position.x,
        o.p.z - camera.position.z,
        yaw,
        o.attached >= 0,
      )
      sound(stuck ? 'shield' : 'latch', mix.volume * 1.52, mix.pan, stuck ? 1.38 : 0.76)
      sound(stuck ? 'rebound' : 'impact', mix.volume, mix.pan, stuck ? 1.23 : 1.55)
    }
    // A point-blank rebound can happen before the wrist opens. Finish the
    // local grip, then reveal the reflected path immediately on release.
    contacted ||= stuck || hit
    const holding = first && age < release
    if (
      (contacted && !holding) ||
      !owner.throwTime ||
      owner.dead ||
      owner.ride >= 0 ||
      !socket ||
      age >= release + travelDuration
    )
      free = true
    const mesh = model.group
    const flying = free || age >= release
    const p = mesh.position
    // Bridge the close camera rig to the live flight path. A collision, a
    // shortened Sticky fuse or a pilot leaving the rig ends this permanently.
    if (!free && socket) {
      socket.getWorldPosition(anchor)
      const u = Math.max(0, (age - release) / travelDuration)
      const travel = u * (2 - u)
      p.copy(anchor).lerp(o.p, travel)
      p.y += 0.68 * u * (1 - u) ** 2
      if (first) {
        mesh.scale.setScalar(gripScale + (1 - gripScale) * travel)
        mesh.quaternion.copy(camera.quaternion)
        mesh.rotateZ(-0.2 + 0.45 * travel)
        mesh.rotateY(0.41 - 0.64 * travel)
        mesh.rotateX(0.16)
      } else {
        p.y += 0.148 * (1 - travel)
        mesh.scale.setScalar(1)
        mesh.rotation.set(0, -owner.yaw, 0.19)
      }
    } else {
      p.copy(o.p)
      mesh.scale.setScalar(1)
      const target = players[o.attached]
      if (target && !target.dead) {
        // The first contact reports the point of impact, later packets the
        // torso center. Use the same sampled armor pose through both.
        anchor.copy(target.p)
        anchor.y += pilotCenterHeight(target)
        if (anchor.distanceToSquared(o.p) < 2.25) {
          p.copy(anchor)
          anchor.copy(o.v).normalize()
          p.addScaledVector(anchor, -0.56)
        }
      }
    }
    if (flying && !stuck) {
      const dt = fresh ? 0 : Math.min(lastTime - o.time, 0.1)
      const angle = Math.min(16, Math.hypot(o.v.x, o.v.y, o.v.z)) * dt
      spin += angle
      if (free) {
        mesh.rotateX(-angle)
        mesh.rotateZ(0.47 * angle)
      } else mesh.rotateX(-spin)
    }
    mesh.visible =
      (flying || !first || age > 0.02) && (!free || p.distanceToSquared(camera.position) > 0.16)
    model.update(o.time, stuck)
    trace(p, camera, o.time, flying, stuck)
    previous.copy(o.v)
    attached = stuck
    lastTime = o.time
  }
  return { group, draw }
}
