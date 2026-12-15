import * as T from 'three'
import { RenderScale } from './performance'
import { skyLight, supportsHDR } from './lighting'
import { orbitalSky } from './orbitSky'
import { escort, mothership } from './invasion'
import { Shapes } from './shapes'
import { halo } from './starfallView'
import { dispose } from './sculpt'
import { glow, shuttle } from './shuttle'
import { randomSequence } from './surface'
import { course, gateRadius, type Escape } from './escape'
import { sound, tone } from './audio'

const sides = [-1, 1]
const ink = '#101b31',
  steel = '#52647c'
function curtain(clock: { value: number }) {
  return new T.Mesh(
    new T.RingGeometry(gateRadius, 32, 96),
    new T.ShaderMaterial({
      uniforms: { clock, radius: { value: gateRadius } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 plane;
        varying float viewDepth;
        void main(){
          plane = position.xy;
          vec4 p = modelViewMatrix * vec4(position,1.);
          viewDepth = -p.z;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 plane;
        varying float viewDepth;
        uniform float clock, radius;
        void main(){
          float r = length(plane)-radius;
          vec2 spacing = vec2(1.,1.73205);
          vec2 a = mod(plane*.56,spacing)-.5*spacing;
          vec2 b = mod(plane*.56+.5*spacing,spacing)-.5*spacing;
          vec2 cell = abs(dot(a,a)<dot(b,b)?a:b);
          float edge = max(cell.x,dot(cell,vec2(.5,.866025)));
          float hex = smoothstep(.47-max(.01,fwidth(edge)),.5,edge);
          float wave = pow(.5+.5*cos(.94*r+clock*2.),6.);
          float visibility = 1.-smoothstep(42.,135.,viewDepth);
          float fill = (.15+hex*(.14+.26*wave)+wave*.065)*(1.-smoothstep(10.,28.,r));
          float lip = exp(-r*1.35);
          gl_FragColor=vec4(vec3(1.,.092+.18*lip,.055),.89*lip+visibility*fill);
        }`,
    }),
  )
}

// Build short, tilted arcs with open trusses and pressurised modules.
// All of each bay's solid pieces and lights are batched separately.
function yard(seed: number) {
  const rand = randomSequence(seed),
    g = new T.Group(),
    s = new Shapes(),
    l = new Shapes()
  const r = 29 + rand() * 9,
    step = Math.PI / 16,
    span = r * 2 * Math.tan(step / 2)
  const hull = '#34445c',
    trim = '#8192a3',
    bronze = '#a74f2b'
  for (let i = 0; i < 32; i++) {
    if ((i > 4 + (seed % 4) && i < 14) || (i > 19 + (seed % 3) && i < 30)) continue
    const a = step * i,
      x = Math.cos(a),
      y = Math.sin(a)
    function panel(
      radial: number,
      t: number,
      z: number,
      w: number,
      h: number,
      d: number,
      c: string,
      lit = false,
    ) {
      const m = (lit ? l : s).box((r + radial) * x - t * y, (r + radial) * y + t * x, z, w, h, d, c)
      m.rotation.z = a
      return m
    }
    const wide = i % 5 === 0
    panel(0, 0, 0, 3.8, span, 5.1, ink)
    for (const k of sides) {
      panel(k * 2, 0, 0, 0.4, span, 6, hull)
      panel(k * 2.15, 0, 0, 0.25, span * 0.81, 4.7, i % 3 ? trim : bronze)
      panel(0, 0, k * 2.69, 0.2, span * 1.12, 0.19, steel).rotation.z += k * 0.52
      panel(0, k * span * 0.44, 0, 4, 0.28, 5.6, steel)
      for (let j = 0; j < 5; j++) {
        panel(
          k * 1.52,
          (j - 2) * span * 0.15,
          2.61,
          0.39,
          span * 0.105,
          0.1,
          rand() < 0.23 ? '#182235' : k === 1 ? '#ffd090' : '#a2e3ff',
          true,
        )
      }
    }
    if (wide) {
      panel(-2, 0, 0, 3.6, span * 0.79, 11, hull)
      panel(-2, 0, 4.6, 3.83, span * 0.84, 0.55, bronze)
      panel(-3.94, 0, 0, 0.38, span * 0.66, 9, trim)
      panel(-4.16, 0, 0, 0.13, 0.27, 8, '#75eaff', true)
      for (const k of sides) {
        const length = 9 + rand() * 9
        panel(-1, k * 1.7, -length / 2, 0.55, 0.72, length, steel)
        panel(-1, k * 1.7, -length, 0.65, 0.82, 0.38, '#ff4328', true)
      }
    }
    if (i === 2 || i === 16) {
      // Some arrays have torn away, exposing conduits along the broken mast.
      if ((seed + i / 2) % 3 === 0) {
        for (const k of sides) {
          panel(8, k * 1.15, 0, 14, 0.62, 0.86, steel)
          panel(14.9, k * 1.15, 0, 0.4, 0.85, 1.1, '#ff5533', true)
        }
        for (let j = 0; j < 7; j++)
          panel(4 + j * 1.6, 0, 0, 0.24, 2.77, 0.33, trim).rotation.z += j % 2 ? 0.62 : -0.62
        continue
      }
      panel(14, 0, 0, 28, 0.68, 0.77, hull)
      for (const k of sides) {
        for (let j = 0; j < 6; j++) {
          panel(6 + j * 3.8, k * 6, 0, 3.68, 11, 0.24, '#24396b')
          panel(7.84 + j * 3.8, k * 6, 0, 0.11, 11, 0.39, trim)
        }
        for (let j = 1; j <= 3; j++)
          panel(15.5, k * (0.5 + j * 2.75), 0, 23, 0.075, 0.29, '#536689')
        panel(15.5, k * 11.52, 0, 23, 0.16, 0.4, steel)
      }
    }
  }
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2,
      d = 22 + rand() * 47
    const rock = new T.IcosahedronGeometry(1, i % 6 === 0 ? 2 : 1)
    const p = rock.attributes['position']
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j)
      const dent =
        1 +
        0.18 * Math.sin(x * 5 + y * 2 + i) * Math.cos(6 * z) +
        0.085 * Math.cos(21 * x - 13 * y + 8 * z)
      p.setXYZ(j, x * dent, y * dent, z * dent)
    }
    rock.computeVertexNormals()
    const size = 0.12 + Math.pow(rand(), 3) * 2.65
    const part = s.piece(
      rock,
      d * Math.cos(a),
      d * Math.sin(a),
      rand() * 105 - 52,
      i % 3 ? '#443e41' : '#605a56',
    )
    part.scale.set(size, size * 0.81, size * 1.45)
    part.rotation.set(rand() * 6, rand() * 6, rand() * 6)
  }
  s.finish(g)
  l.lights(g)
  return g
}
function line(radius: number, color: string) {
  return new T.Mesh(
    new T.CylinderGeometry(radius, radius, 1, 7).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color }),
  )
}
export function escapeView(canvas: HTMLCanvasElement, onReady: () => void) {
  const scale = new RenderScale()
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.toneMapping = T.NeutralToneMapping
  let probe: T.WebGLCubeRenderTarget | undefined
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.08, 2800)
  const sun = new T.DirectionalLight('#ffe4bd', 3.95)
  sun.position.set(17, 7, -13)
  const bounce = new T.DirectionalLight('#76bfff', 1.45)
  bounce.position.set(-8, 2, 4)
  scene.add(bounce)
  scene.add(sun, new T.HemisphereLight('#b8e4ff', '#6359b4', 0.87))
  scene.fog = new T.FogExp2('#111c38', 0.0044)
  const sky = orbitalSky(scene, onReady)
  const wind = { value: 0 },
    craft = shuttle(wind)
  scene.add(craft)
  const carrier = mothership()
  scene.add(carrier.ship)
  const fighters = Array.from({ length: 3 }, () => {
    const ship = escort(wind)
    ship.rotation.y = Math.PI
    scene.add(ship)
    return ship
  })
  const bays = Array.from({ length: 4 }, (_, i) => {
    const g = yard(218 + i)
    scene.add(g)
    return g
  })
  const hoops = course.map((gate) => {
    const mesh = halo(gateRadius, gate.barrier ? '#ff8642' : '#4dfff3')
    const core = new T.Mesh(
      new T.TorusGeometry(gateRadius - 0.1, 0.087, 6, 80),
      new T.MeshBasicMaterial({ color: gate.barrier ? '#ffcd89' : '#abfff9', fog: false }),
    )
    core.position.z = 0.12
    mesh.add(core)
    if (gate.barrier) mesh.add(curtain(wind))
    scene.add(mesh)
    return mesh
  })
  const field = new T.Mesh(
    new T.SphereGeometry(6.6, 32, 18),
    new T.ShaderMaterial({
      uniforms: { clock: wind },
      vertexShader: `
        varying vec3 eye, n;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          n=normalMatrix*normal;
          eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 eye, n;
        uniform float clock;
        void main(){
          float edge=1.-abs(dot(normalize(eye),normalize(n)));
          float ripple=pow(.5+.5*sin(edge*21.+clock*2.),5.);
          float energy=.12+.83*edge*edge+ripple*.18;
          gl_FragColor=vec4(vec3(.74,.28+.36*edge,1.),energy);
        }`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const links = sides.map(() => line(0.14, '#dc77ff'))
  scene.add(field, ...links)
  const lasers = sides.map(() => line(0.048, '#9bffff'))
  const balls = Array.from({ length: 8 }, () => {
    const sphere = new T.Mesh(
      new T.SphereGeometry(0.57, 12, 8),
      new T.MeshBasicMaterial({ color: '#fff8ca' }),
    )
    sphere.add(
      new T.Mesh(
        new T.SphereGeometry(0.96, 12, 8),
        new T.MeshBasicMaterial({
          color: '#ff315e',
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      ),
    )
    const aura = glow('#ff163f')
    aura.scale.setScalar(5.2)
    aura.position.z = 1
    sphere.add(aura)
    return sphere
  })
  const shards = Array.from({ length: 32 }, (_, i) => line(0.089, i % 2 ? '#ff9b37' : '#ffedde'))
  const fireball = glow('#ff841f')
  const shock = new T.Mesh(
    new T.TorusGeometry(1, 0.025, 8, 90),
    new T.MeshBasicMaterial({
      color: '#ffdc8a',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(fireball, shock, ...lasers, ...balls, ...shards)
  const dust = new Shapes(),
    rand = randomSequence(37)
  for (let n = 0; n < 250; n++) {
    const a = rand() * Math.PI * 2,
      r = 4 + rand() * 32
    dust.box(
      r * Math.cos(a),
      r * Math.sin(a),
      -rand() * 90,
      0.019,
      0.019,
      0.22 + rand() * 0.7,
      '#acf1ff',
    )
  }
  const streaks = dust.lights(scene)
  const trail = streaks.clone()
  scene.add(trail)
  let width = 0,
    height = 0,
    beam: Escape['beam'],
    burst: Escape['burst'],
    flash = 0,
    rings = 0,
    barrel = 0,
    plasma = 0
  return {
    destroy() {
      probe?.dispose()
      dispose(scene)
      renderer.dispose()
    },
    draw(f: Escape, dt: number) {
      if (scale.advance(dt) || canvas.clientWidth !== width || canvas.clientHeight !== height) {
        width = canvas.clientWidth
        height = canvas.clientHeight
        renderer.setPixelRatio(
          Math.min(window.devicePixelRatio, 1.5, 1600 / Math.max(1, width)) * scale.value,
        )
        renderer.setSize(width, height, false)
        camera.aspect = width / height
      }
      wind.value = f.time * 2
      const roll = f.vx / 17,
        pitch = f.vy / 13,
        zoom = camera.aspect < 1 ? 1.26 : 1
      camera.position.set(f.x * 0.84, f.y * 0.84 + 2.56, 9.3 * zoom)
      camera.rotation.set(-0.035, 0, -roll * 0.035)
      camera.fov = (61 + Math.max(0, f.speed - 35) * 0.45) * zoom
      camera.updateProjectionMatrix()
      const backdrop = sky(f, camera)
      if (!probe && backdrop && supportsHDR(renderer)) {
        probe = skyLight(renderer, scene, backdrop)
        // Prepare hidden effects with the same lighting as the flight.
        renderer.compile(scene, camera)
      }
      craft.position.set(f.x, f.y + 0.05 * Math.sin(f.time * 4), -f.cleared * f.cleared * 32)
      if (f.roll > barrel) sound('boost', 0.47, f.rollDir * 0.6, 1.35)
      barrel = f.roll
      const spin = 2 * Math.PI * f.rollDir * T.MathUtils.smoothstep(f.roll, 0, 0.56)
      craft.rotation.set(0.09 * pitch, -0.16 * roll, spin - 0.57 * roll)
      for (const [i, b] of bays.entries()) {
        b.position.z = ((f.distance + 4 * 120 - 120 * i + 46) % 480) - 412
        b.rotation.set(
          0.16 * Math.sin(i + f.time * 0.06),
          0.24 * Math.cos(i),
          i * 2.37 + f.time * (i % 2 ? -0.025 : 0.035),
        )
        b.visible = f.sector < 2 || b.position.z > -36 + f.distance - 1040
      }
      streaks.position.z = f.distance % 90
      trail.position.z = streaks.position.z - 90
      hoops.forEach((g, i) => {
        const gate = course[i],
          d = gate.at - f.distance
        g.visible = d >= -1 && d < 220
        g.position.set(gate.x, gate.y, -d)
        g.rotation.z = f.time * (gate.barrier ? -0.063 : 0.53)
      })
      const boss = f.sector === 2 ? f.targets[0] : undefined
      carrier.ship.visible = !f.cleared
      const approaching = T.MathUtils.smoothstep(f.distance, 890, 1040)
      carrier.ship.position.set(
        boss?.x ?? -39 * (1 - approaching),
        boss?.y ?? 29 * (1 - approaching),
        -(boss?.distance ?? 174 - 53 * approaching) - 11,
      )
      carrier.ship.rotation.set(0, 0, Math.sin(f.time * 0.76) * 0.13)
      carrier.ship.scale.setScalar(2.1 - approaching * 0.7)
      carrier.iris.rotation.z = f.time * 1.74
      fighters.forEach((g, i) => {
        const t = f.targets[i]
        g.visible = !!(t?.slot && t.hp)
        if (t) {
          g.position.set(t.x, t.y, -t.distance)
          g.rotation.z = Math.sin(f.time * 0.83 + i) * 0.51
        }
      })
      field.visible = !!(boss && f.drones)
      if (boss) field.position.set(boss.x, boss.y, -boss.distance)
      links.forEach((g, i) => {
        const drone = f.targets[i + 1]
        g.visible = !!(boss && drone?.hp)
        if (!g.visible) return
        const tip = new T.Vector3(drone.x, drone.y, -drone.distance)
        g.position.copy(field.position).lerp(tip, 0.5)
        g.scale.z = field.position.distanceTo(tip)
        g.lookAt(tip)
      })
      balls.forEach((g, i) => {
        const shot = f.shots[i]
        g.visible = !!shot
        if (shot)
          g.position.set(
            shot.x + (shot.from.x - shot.x) * shot.life,
            shot.y + (shot.from.y - shot.y) * shot.life,
            -shot.distance * shot.life,
          )
      })
      if (f.shots.length > plasma) sound('wraith', 0.29)
      plasma = f.shots.length
      if (beam !== f.beam && f.beam) {
        sound('skimmer', 0.18, 0, 1.36)
        if (f.beam.hit) sound('hit', 0.23)
      }
      beam = f.beam
      if (rings < f.rings) {
        tone(490, 0.5, 1350, 0.09)
        sound('boost', 0.47)
      }
      rings = f.rings
      if (f.flash > flash) sound('crack', 0.52)
      flash = f.flash
      lasers.forEach((g, i) => {
        g.visible = !!beam && f.cooldown > 0.042
        if (!beam) return
        const start = new T.Vector3(sides[i] * 2.33, 0, 0)
          .applyQuaternion(craft.quaternion)
          .add(craft.position)
        const end = new T.Vector3(beam.x, beam.y, -beam.distance)
        g.scale.z = start.distanceTo(end)
        g.position.copy(start).lerp(end, 0.5)
        g.lookAt(end)
      })
      if (f.burst && burst !== f.burst) sound('pop', 0.76, 0, f.burst.boss ? 0.46 : 1)
      burst = f.burst
      const age = f.time - (burst?.time ?? -2)
      fireball.visible = shock.visible = !!burst && age < 1.3
      if (burst && fireball.visible) {
        const scale = burst.boss ? 65 : 12
        fireball.position.set(burst.x, burst.y, -burst.distance)
        fireball.scale.setScalar(scale * (0.6 + age * 2))
        fireball.material.opacity = Math.exp(-3.2 * age)
        shock.position.copy(fireball.position)
        shock.scale.setScalar(scale * (0.08 + age * 0.82))
        shock.material.opacity = Math.max(0, 1 - age)
      }
      shards.forEach((g, i) => {
        g.visible = age < 1
        if (!burst || !g.visible) return
        const a = i * 2.4,
          r = age * (burst.boss ? 56 : 13) * (1 + (i % 3) * 0.37)
        g.position.set(
          burst.x + r * Math.cos(a),
          burst.y + r * Math.sin(a),
          -burst.distance + r * Math.cos(i),
        )
        g.lookAt(burst.x, burst.y, -burst.distance)
        g.scale.z = r * 0.45
      })
      renderer.render(scene, camera)
      const point = (x: number, y: number, distance: number) => {
        const screen = new T.Vector3(x, y, -distance).project(camera)
        return { left: 50 + 50 * screen.x + '%', top: 50 - 50 * screen.y + '%' }
      }
      const aim = f.lock ?? f.threats[0]
      return {
        cross: point(f.x, f.y, aim?.distance ?? 50),
        targets: f.threats.map((t) => ({ ...t, position: point(t.x, t.y, t.distance) })),
      }
    },
  }
}
