import { fieldView } from './fieldView'
import { cartMarker, cartSignal } from './escortDisplay'
import { rail } from './maps/bloomworks/definition'
import { detail } from './detail'
import * as T from 'three'
import { add, pt, type Point, type State } from './arena'
import { teamColors, teams } from './flags'
import { barrierCooldown, type BasinSystem } from './basinSystems'
import { Shapes, ring } from './shapes'
import { Kit, kitPalette } from './propKit'
import { paint, paw, texture } from './surface'

const alloy = '#243244',
  rim = '#a7bacc',
  gold = '#ffd36d',
  aqua = '#51ffe6'
export type Marker = {
  key: string
  text: string
  x: number
  y: number
  color: string
  edge: number
}
function standard(scene: T.Scene, team: number, home: Point) {
  const color = teamColors[team],
    dark = team ? '#0943a8' : '#bb172c'
  const root = new T.Group(),
    post = new T.Group()
  root.position.copy(home)
  scene.add(root, post)
  const base = new Shapes(),
    mast = new Shapes(),
    led = new Shapes()
  base.cylinder(0, 0.045, 0, 2.1, 0.12, alloy, 2.4, 12)
  base.cylinder(0, 0.12, 0, 1.64, 0.08, dark, 1.76, 12)
  for (let n = 0; n < 12; n++) {
    const a = (n * Math.PI) / 6,
      x = Math.sin(a),
      z = Math.cos(a)
    base.box(x * 1.95, 0.13, z * 1.95, 0.83, 0.14, 0.41, rim).rotation.y = a
    led.box(x * 1.95, 0.21, z * 1.95, 0.58, 0.04, 0.14, color).rotation.y = a
  }
  base.finish(root, true)
  led.lights(root)
  ring(root, 1.49, 0.08, 0.17, '#ffffff')
  const halo = ring(root, 2.58, 0.1, 0.11, color)
  mast.cylinder(0, 2.04, 0, 0.051, 4.08, alloy, 0.084, 10)
  for (const y of [0.23, 1.4, 2.39, 3.98]) mast.cylinder(0, y, 0, 0.115, 0.15, gold, 0.115, 8)
  mast.ball(0, 4.16, 0, 0.135, 0.21, 0.135, color, 10)
  mast.finish(post, true)
  const c = paint(512, 320)
  c.fillStyle = dark
  c.fillRect(0, 0, 512, 320)
  c.fillStyle = color
  c.fillRect(0, 0, 512, 16)
  c.fillRect(0, 304, 512, 16)
  c.fillRect(0, 0, 25, 320)
  for (const x of [387, 450]) {
    c.fillStyle = x === 387 ? '#fffbdc' : color
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + 65, 160)
    c.lineTo(x, 320)
    c.lineTo(x + 29, 320)
    c.lineTo(x + 94, 160)
    c.lineTo(x + 29, 0)
    c.fill()
  }
  c.translate(209, 157)
  c.scale(147, 154)
  paw(c, '#fffce7')
  const cloth = new T.PlaneGeometry(2.42, 1.46, 18, 4)
  cloth.translate(1.21, 3.18, 0)
  const flag = new T.Mesh(
    cloth,
    new T.MeshBasicMaterial({
      map: texture(c),
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
  )
  // A nearby flag can fill the reticle in chase view. Keep the outside
  // edge readable and let the sightline through the cloth clear first.
  flag.material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 flagView;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n flagView=mvPosition.xyz;',
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float nearFlag=1.-smoothstep(6.,12.,length(flagView));
      float sight=1.-smoothstep(.035,.22,length(flagView.xy)/max(.01,-flagView.z));
      diffuseColor.a*=1.-nearFlag*(.45+.49*sight);
    `,
      )
  }
  post.add(flag)
  return (s: State, id: number, time: number) => {
    const f = s.ctf!.flags[team]
    const carrier = s.players[f.carrier]
    post.visible = !(f.carrier === id && carrier.first && carrier.ride < 0)
    if (carrier) {
      post.position.copy(carrier.p)
      post.position.x -= 0.4 * Math.sin(carrier.yaw)
      post.position.z += 0.4 * Math.cos(carrier.yaw)
      post.rotation.y = -carrier.yaw
      post.scale.setScalar(0.78)
    } else {
      post.position.copy(f.p)
      post.rotation.y = team ? Math.PI : 0
      post.scale.setScalar(1)
    }
    halo.scale.setScalar(1 + 0.045 * Math.sin(time * 4))
    const { position, uv } = cloth.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i),
        wave = time * 5 - u * 7 + v * 0.74
      position.setZ(i, u * (Math.sin(wave) * 0.27 + 0.08 * Math.sin(1.85 * wave)))
      position.setY(i, 2.45 + v * 1.46 - 0.21 * u * u + 0.067 * u * Math.sin(wave))
    }
    position.needsUpdate = true
  }
}

function infrastructure(scene: T.Scene, system: BasinSystem) {
  const { sign, wall, terminal, launch, portal } = system
  const hard = new Shapes(),
    light = new Shapes()
  const kiosk = new T.Group(),
    housing = new Shapes(),
    arrows = new Shapes()
  housing.cylinder(0, 0.18, 0, 0.77, 0.36, alloy, 1, 8)
  housing.box(0, 0.95, 0, 0.82, 1.6, 0.65, alloy, 0.09)
  housing.box(0, 1.67, 0, 1.27, 0.8, 0.42, rim, 0.07)
  for (const k of [-1, 1]) {
    hard.box(k * 6.53, 2.97, wall.z, 0.54, 6.1, 1.23, alloy, 0.12)
    light.box(k * 6.24, 2.98, wall.z, 0.12, 5.86, 0.75, gold)
    for (const y of [0.48, 5.55]) hard.box(k * 6.54, y, wall.z, 0.84, 0.83, 1.43, rim, 0.1)
    for (let n = 0; n < 3; n++)
      arrows.box(k * 0.235, 1.68, 0.23 * (n % 2 ? 1 : -1), 0.43, 0.11, 0.07, aqua).rotation.z =
        k * 0.59
  }
  housing.finish(kiosk)
  arrows.lights(kiosk)
  detail(scene, 'Terminal', kiosk).position.copy(terminal)
  const screen = paint(512, 256)
  screen.fillStyle = '#ffaf3377'
  screen.fillRect(0, 0, 512, 256)
  screen.strokeStyle = '#ffde994d'
  screen.lineWidth = 2
  for (let i = -16; i < 34; i++) {
    screen.beginPath()
    screen.moveTo(i * 24, 0)
    screen.lineTo(i * 24 - 154, 256)
    screen.moveTo(i * 24, 0)
    screen.lineTo(i * 24 + 154, 256)
    screen.stroke()
  }
  screen.fillStyle = '#ffe2a5'
  for (let n = 0; n < 16; n++) screen.fillRect(n * 32, 121, 22, 14)
  const field = new T.Mesh(
    new T.PlaneGeometry(wall.w, wall.h),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      map: texture(screen),
    }),
  )
  field.position.set(0, wall.h / 2, wall.z)
  scene.add(field)
  const pad = new T.Group()
  pad.position.copy(launch)
  pad.rotation.y = sign > 0 ? 0 : Math.PI
  scene.add(pad)
  const plate = new Kit(),
    marks = new Shapes()
  plate.box(0, 0.04, 0, 5.3, 0.16, 4.1, alloy, 0.06)
  for (const k of [-1, 1]) {
    plate.box(k * 2.35, 0.17, 0, 0.55, 0.31, 4.2, rim, 0.095)
    for (let n = 0; n < 4; n++) plate.bolts(k * 2.35, 0.318, -1.65 + n * 1.1, 0, 1, 0.04)
    marks.box(k * 2.35, 0.335, 0, 0.22, 0.02, 3.76, gold)
    for (let n = 0; n < 3; n++)
      marks.box(k * 0.89, 0.14, 1.58 - n * 1.2, 2.08, 0.04, 0.39, gold).rotation.y = -k * 0.48
  }
  // Painted hazard ends and a rubber tread between the boost chevrons.
  for (const end of [-1, 1]) plate.hazard(0, 0.126, end * 1.86, 3.9, 0.26)
  plate.box(0, 0.121, 0, 3.6, 0.01, 3.2, '#22282e')
  plate.kit(
    pad,
    { ...kitPalette, [alloy]: 'graphite', [rim]: 'brushed' },
    { floor: -0.04, reach: 0.2 },
  )
  const boost = marks.lights(pad)
  const loop = new T.Group()
  loop.position.copy(portal)
  scene.add(loop)
  const rotor = new T.Group()
  rotor.position.y = 2.65
  loop.add(rotor)
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10,
      dx = Math.sin(a),
      dy = Math.cos(a)
    hard.box(
      portal.x + dx * 2.97,
      2.65 + dy * 2.97,
      portal.z,
      0.89,
      0.56,
      0.94,
      j % 5 ? alloy : rim,
      0.06,
    ).rotation.z = -a
    light.box(portal.x + dx * 2.66, 2.65 + dy * 2.66, portal.z, 0.76, 0.1, 0.75, aqua).rotation.z =
      -a
  }
  hard.finish(scene, true)
  light.lights(scene)
  for (const radius of [2.4, 2.49]) {
    const arc = new T.Mesh(
      new T.RingGeometry(radius - 0.08, radius, 48, 1, radius === 2.4 ? 0 : Math.PI, 4.2),
      new T.MeshBasicMaterial({ color: aqua, side: T.DoubleSide }),
    )
    rotor.add(arc)
  }
  return (g: BasinSystem, time: number) => {
    rotor.rotation.z = time * 1.5
    field.visible = g.timer > barrierCooldown
    field.material.opacity = g.timer < barrierCooldown + 2 ? 0.66 + 0.32 * Math.sin(time * 17) : 1
    boost.material.color.setScalar(0.8 + 0.34 * Math.sin(time * 7))
  }
}

export function objectives(scene: T.Scene, initial: State) {
  const field = fieldView(scene, initial)
  const flags = initial.ctf?.flags.map((f, i) => standard(scene, i, f.home))
  const gates = initial.systems?.map((g) => infrastructure(scene, g))
  return (s: State, id: number, camera: T.PerspectiveCamera, time: number) => {
    const marks: Marker[] = []
    const me = s.players[id]
    function marker(
      key: string,
      at: Point,
      height: number,
      text: string,
      color: string,
      important = false,
    ) {
      const d = Math.hypot(me.p.x - at.x, me.p.z - at.z)
      if (!important && (d > 34 || d < 3 || me.zoom)) return
      const screen = new T.Vector3().copy(add(at, pt(0, height))).project(camera)
      const behind = screen.z > 1 || screen.z < -1
      if (!important && (behind || Math.abs(screen.x) > 0.88 || Math.abs(screen.y) > 0.75)) return
      const edge = behind
        ? screen.x > 0
          ? -1
          : 1
        : Math.abs(screen.x) > 0.84
          ? Math.sign(screen.x)
          : 0
      const x = edge ? 50 + edge * 39 : 50 + screen.x * 50
      // Perspective compresses the space between the cart and nearby nameplates.
      // Ease the marker upward with distance, preserving its close-up anchor.
      const lift = key === 'sunseed' ? Math.min(7, Math.max(0, d - 9) * 0.37) : 0
      let y = edge ? 42 : Math.max(20, Math.min(76, 50 - screen.y * 50 - lift))
      if (Math.abs(x - 50) < 6 && y > 43 && y < 55) y = 42
      for (const m of marks) {
        if (Math.abs(m.x - x) < 12 && Math.abs(m.y - y) < 5) y = m.y - 6
      }
      marks.push({ key, color, edge, text: text + ' · ' + Math.round(d) + 'm', x, y })
    }
    field(s, id, time, camera)
    if (s.ball && s.ball.carrier !== id) {
      const owner = s.players[s.ball.carrier]
      marker(
        'ball',
        owner?.p ?? s.ball.p,
        owner ? 4.8 : 1.75,
        owner ? (owner.team === me.team ? 'Protect' : 'Intercept') : 'Oddball',
        gold,
        true,
      )
    }
    s.supplies?.forEach((item, index) => {
      if (
        !item.wait &&
        (item.kind === 'shield' || Math.hypot(me.p.x - item.p.x, me.p.z - item.p.z) < 11)
      )
        marker(
          'supply' + index,
          item.p,
          1.05,
          item.kind === 'shield' ? 'Overshield' : 'Grenades',
          item.kind === 'shield' ? aqua : '#ffb86c',
        )
    })
    if (s.escort) {
      const label = cartMarker(s.escort, me)
      if (label) marker('sunseed', rail(s.escort.distance), 4.4, label, cartSignal(s.escort), true)
    }
    flags?.forEach((update, team) => {
      update(s, id, time)
      const f = s.ctf!.flags[team]
      const own = team === me.team
      if (f.carrier === id) return
      const at = s.players[f.carrier]?.p ?? f.p
      const task =
        f.carrier >= 0
          ? own
            ? 'Intercept'
            : 'Escort'
          : own
            ? f.dropped
              ? 'Return'
              : 'Home'
            : 'Steal'
      if (task === 'Home' && s.ctf!.flags[1 - team].carrier < 0) return
      marker(teams[team], at, 4.85, task, teamColors[team], true)
    })
    gates?.forEach((update, i) => {
      const g = s.systems![i]
      update(g, time)
      const up = g.timer > barrierCooldown
      marker(
        'gate' + i,
        g.terminal,
        2.85,
        up
          ? 'Barrier · ' + Math.ceil(g.timer - barrierCooldown) + 's'
          : g.timer
            ? 'Reset · ' + Math.ceil(g.timer) + 's'
            : 'Barrier',
        gold,
      )
      marker('jump' + i, g.launch, 1.65, 'Launch', gold)
      marker('warp' + i, g.portal, 6.3, 'Fold gate', aqua)
    })
    return marks
  }
}
