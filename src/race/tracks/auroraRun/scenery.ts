import * as T from 'three'
import { finalJump } from './definition'
import { Shapes } from '../../../shapes'
import { paint, texture, paw } from '../../../surface'
import { mount } from '../../trackKit/props'
import type { Course } from '../compiler'

function sign(parent: T.Group, x: number, y: number, title: string, colour: string) {
  const c = paint(768, 160)
  c.fillStyle = colour
  c.fillRect(0, 0, 768, 160)
  c.fillStyle = '#100e36'
  c.fillRect(7, 7, 754, 146)
  c.fillStyle = colour
  c.textAlign = 'center'
  c.font = 'italic 900 112px "Barlow Condensed",sans-serif'
  c.fillText(title, 384, 119, 700)
  const panel = new T.Mesh(
    new T.PlaneGeometry(13, 2.7),
    new T.MeshBasicMaterial({ map: texture(c) }),
  )
  panel.position.set(x, y, 0)
  parent.add(panel)
}

function turbine(scene: T.Scene, track: Course, d: number, r: number, colour: string) {
  const node = mount(scene, track, d, 0, 2.9)
  const rim = new Shapes()
  for (const [offset, width, tint] of [
    [0, 1.3, '#211943'],
    [1.6, 0.24, colour],
    [-1.42, 0.34, colour],
  ] as const) {
    rim.piece(new T.TorusGeometry(r + offset, width, 6, 64), 0, 0, 0, tint)
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 24) * Math.PI
    const radius = r + (i % 4 ? 0 : 1.55)
    rim.box(
      Math.sin(a) * radius,
      Math.cos(a) * radius,
      1.32,
      i % 4 ? 0.44 : 1.1,
      i % 4 ? 1.6 : 4.7,
      0.35,
      i % 4 ? colour : '#fff6dd',
    ).rotation.z = -a
  }
  rim.lights(node)
  return node
}

function curtains(scene: T.Scene) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 v;uniform float time;
    void main(){
      v=uv;
      vec3 p=position;
      p.y+=35.*sin(v.x*12.+time*.27)+16.*cos(v.x*23.-time*.31);
      p.z+=68.*sin(v.x*17.+time*.38);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying vec2 v;uniform float time;
    void main(){
      float t=v.x+.009*sin(12.*v.y+time*.55);
      float ray=.73+.18*cos(t*310.+time)+.09*sin(t*590.);
      float intensity=smoothstep(.03,.14,v.y)*pow(1.-v.y,2.4)*ray*sin(3.14159*v.x);
      vec3 sky=mix(vec3(.05,.95,.71),vec3(.54,.18,1.),smoothstep(.07,.55,v.y+.13*sin(v.x*14.+time*.4)));
      gl_FragColor=vec4(sky,intensity*.86);
    }`,
  })
  const geometry = new T.PlaneGeometry(1500, 270, 120, 4)
  for (let i = 0; i < 4; i++) {
    const sheet = new T.Mesh(geometry, material)
    const a = (i * Math.PI) / 2 + 0.63
    sheet.rotation.y = a
    sheet.position.set(-Math.sin(a) * 760, 138, -Math.cos(a) * 760)
    scene.add(sheet)
  }
  return (time: number) => {
    material.uniforms['time'].value = time
  }
}

function lanterns(scene: T.Scene, track: Course) {
  const shell = new Shapes()
  shell.ball(0, 0, 0, 4.6, 3.8, 4.6, '#72fdfd', 20)
  shell.cylinder(0, -1.7, 0, 4.6, 0.42, '#e1ffff', 4.6, 24)
  for (const x of [-1, 1]) shell.ball(x, 0, 4.51, 0.36, 0.78, 0.26, '#141744', 10)
  const jelly = shell.lights(new T.Group())
  const bodies = new T.InstancedMesh(jelly.geometry, jelly.material, 14)
  const tails = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.25, 1, 6),
    new T.MeshBasicMaterial(),
    14 * 7,
  )
  const dummy = new T.Object3D()
  const lights = Array.from({ length: 14 }, (_, i) => {
    const point = track.pose(
      436 + i * 27,
      (i % 2 ? 1 : -1) * (24 + ((i * 19) % 23)),
      8 + 12 * Math.sin(i * 3.71),
    )
    const color = new T.Color().setHSL(0.48 + (i % 4) * 0.085, 1, 0.71)
    bodies.setColorAt(i, color)
    for (let j = 0; j < 7; j++) tails.setColorAt(i * 7 + j, color)
    return point
  })
  scene.add(bodies, tails)
  bodies.frustumCulled = tails.frustumCulled = false
  return (time: number) => {
    for (const [i, point] of lights.entries()) {
      const a = i * 8.34 + time * 1.6
      const beat = Math.sin(a)
      dummy.position.copy(point.position)
      dummy.position.y += 2.6 * beat
      dummy.quaternion.copy(point.rotation)
      dummy.rotateY((i % 2 ? -1 : 1) * 0.52)
      dummy.scale.set(1 + 0.12 * beat, 1 - 0.15 * beat, 1 + 0.12 * beat)
      dummy.updateMatrix()
      bodies.setMatrixAt(i, dummy.matrix)
      for (let j = 0; j < 7; j++) {
        const theta = (j * 2 * Math.PI) / 7
        dummy.position.copy(point.position)
        dummy.position.x += 2.7 * Math.cos(theta) + Math.sin(a + j)
        dummy.position.z += 2.7 * Math.sin(theta)
        dummy.position.y += 2.6 * beat - 5.7
        dummy.rotation.set(Math.sin(a * 1.2 + j) * 0.31, 0, Math.sin(a + j) * 0.27)
        dummy.scale.set(1, 8 + Math.sin(j) * 2, 1)
        dummy.updateMatrix()
        tails.setMatrixAt(i * 7 + j, dummy.matrix)
      }
    }
    bodies.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true
  }
}

export function auroraSky(scene: T.Scene, track: Course) {
  const borealis = curtains(scene)
  const jelly = lanterns(scene, track)
  const gates = [
    turbine(scene, track, 416, 19, '#56f9ff'),
    turbine(scene, track, 1038, 21, '#ffd262'),
    turbine(scene, track, 1928, 19, '#ff5779'),
    turbine(scene, track, 2322, 19, '#ff82cf'),
  ]
  const finish = mount(scene, track, finalJump - 22, 0)
  sign(finish, 0, 8, '↑ FINAL JUMP', '#83ffff')
  const launch = mount(scene, track, 967, 0)
  sign(launch, -7.2, 9, '← GLIDE  ×2', '#9ffffb')
  sign(launch, 7.2, 9, 'DIVE  →', '#ffce48')
  const fork = mount(scene, track, 1643, 0)
  sign(fork, -7.2, 9, '← BOOST', '#ffbc40')
  sign(fork, 7.2, 9, 'ITEMS  →', '#ffc3ff')
  for (const ride of track.rides) {
    const mountPoint = mount(scene, track, ride.start - 12, ride.x)
    sign(
      mountPoint,
      0,
      7,
      ride.kind === 'rail' ? 'GRIND' : 'WALL RIDE',
      ride.kind === 'rail' ? '#65fff8' : '#ffc3ff',
    )
  }
  const lamp = paint(256, 256)
  lamp.translate(128, 128)
  lamp.scale(116, 116)
  paw(lamp, '#fff479')
  const emblem = new T.Mesh(
    new T.PlaneGeometry(12, 12),
    new T.MeshBasicMaterial({ map: texture(lamp), transparent: true }),
  )
  mount(scene, track, 1040, 0, 29).add(emblem)
  return (time: number, clock: number, final: boolean) => {
    finish.visible = final
    emblem.material.color.set(final ? '#63fffe' : '#ffffff')
    emblem.scale.setScalar(1 + 0.08 * Math.sin(clock * (final ? 6 : 3)))
    borealis(time)
    jelly(time)
    emblem.position.y = Math.sin(time * 1.7) * 1.8
    for (const [i, gate] of gates.entries()) gate.rotation.z = time * (i % 2 ? 0.17 : -0.23)
  }
}
