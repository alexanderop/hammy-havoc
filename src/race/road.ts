import { buildPresses } from './trackKit/presses'
import * as T from 'three'
import { Shapes } from '../shapes'
import { paint, paw, texture } from '../surface'
import { festival } from './festival'
import type { Course } from './tracks/compiler'
import { grid } from './tracks/definition'
import { pavement } from './trackKit/pavement'

function ribbon(
  track: Course,
  left: number,
  right: number,
  y: number,
  dy = 0,
  start = 0,
  end = track.length,
  seg = 1600,
  rail = false,
  scale = true,
) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= seg; i++) {
    const d = start + ((end - start) * i) / seg
    const factor = scale ? track.widthAt(d) / 13 : 1
    const a = track.pose(d, left * factor, y),
      b = track.pose(d, right * factor, y + dy)
    vertices.push(...a.position.toArray(), ...b.position.toArray())
    uv.push(0, i / seg, 1, i / seg)
    const n = i * 2
    if (
      i > 0 &&
      (start !== 0 || end !== track.length || !track.breakAt(d)) &&
      (!rail || !track.exposed(d, left))
    )
      indices.push(n - 2, n - 1, n, n - 1, n + 1, n)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  return geo
}
function spectrum({ length, fluxZones }: Course) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      circuit: { value: length },
      tunnels: { value: new T.Vector4(...fluxZones[0], ...fluxZones[1]) },
    },
    vertexShader: `varying vec2 coord;varying float depth;
    void main(){coord=uv;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `
    varying vec2 coord; varying float depth;uniform float time;
    uniform float circuit;
    uniform vec4 tunnels;
    float zone(float s, float a, float b){
      return smoothstep(a-6.,a,s)*(1.-smoothstep(b,b+6.,s));
    }
    float line(float x,float w){
      float a=fwidth(x)*.55+.0001;
      return 1.-smoothstep(w-a,w+a,abs(fract(x+.5)-.5));
    }
    void main(){
      float u=coord.x,v=coord.y;
      float edge=min(u,1.-u);
      float distanceOnTrack=v*circuit;
      float flux=zone(distanceOnTrack,tunnels.x,tunnels.y)+zone(distanceOnTrack,tunnels.z,tunnels.w);
      vec2 q=vec2(u*10.,v*612.);
      float stripe=sin(v*37.6991)*.19+u*.88+v*3.;
      vec3 rainbow=.5+.5*cos(6.28318*(stripe+vec3(.04,.71,.38)));
      vec3 plasma=mix(vec3(.09,.29,.84),vec3(.11,1.,.89),.5+.5*cos(u*34.+v*110.));
      rainbow=mix(rainbow,plasma,flux);
      vec2 cell=fract(q)-.5;
      float joint=max(line(q.x,.013),line(q.y,.014));
      float lens=1.-dot(cell,cell)*.65;
      float pulse=sin(v*351.858-time*2.+u*4.)*.06+.87;
      vec3 col=(.13+rainbow*.82)*lens*pulse+vec3(.025,.01,.09);
      float led=1.-smoothstep(.065,.205,length(fract(q*vec2(8.,12.))-.5));
      col+=led*vec3(.23,.24,.31)*exp(-depth*.032);
      float band=sin(31.4159*u+sin(v*125.66)*2.+v*100.53);
      col+=vec3(.23,.22,.33)*pow(.5+.5*band,12.)*.55;
      col=mix(col,vec3(.08,.065,.22)+rainbow*.18,joint*.84);
      col+=.28*max(line(q.x+.026,.005),line(q.y+.027,.005))*exp(-depth*.017);
      // Dark glass in the driving lane keeps road hazards and wheel sparks legible.
      float lane=smoothstep(.04,.31,edge);
      col=mix(col,vec3(.065,.063,.20)+.22*rainbow,(.12+.48*lane)+flux*.21);
      float strips=line(q.x,.016)*(.54+.46*sin(v*553.+time*3.));
      col+=flux*strips*vec3(.12,.87,.91);
      float dash=line(v*119.-abs(u-.5)*.8,.028);
      col+=flux*dash*vec3(.31,.82,1.)*(1.-smoothstep(.06,.33,edge));
      col+=.28*exp(-abs(edge-.049)*76.);
      if(edge>.048&&edge<.082){
        float curb=step(.5,fract(v*336.+edge*7.));
        col=mix(vec3(.17,.13,.36),mix(rainbow,vec3(1.),.55),curb);
      }
      if(edge<.046){
        col=vec3(.09,.08,.23)+.09*rainbow;
        if(edge<.017)col=mix(vec3(.24,.91,1.),vec3(1.,.34,.66),step(.5,fract(v*380.)));
        if(abs(edge-.028)<.003&&fract(v*114.)<.6)col=vec3(.87,.86,1.);
        if(edge>.041)col=vec3(.91,.97,1.);
      }
      if(v<.002&&edge>.046){
        float check=mod(floor(u*24.)+floor(v*2000.),2.);
        col=mix(vec3(.08,.06,.19),vec3(.98),check);
      }
      col=mix(col,vec3(.43,.32,.72),smoothstep(80.,750.,depth)*.65);
      gl_FragColor=vec4(col,1.);
    }`,
  })
}

function locate({ pose }: Course, node: T.Object3D, d: number, x = 0, h = 0) {
  const frame = pose(d, x, h)
  node.position.copy(frame.position)
  node.quaternion.copy(frame.rotation)
}
function chevrons(air: boolean) {
  const c = paint(512, 768)
  const base = c.createLinearGradient(0, 0, 512, 0)
  base.addColorStop(0, '#fff')
  base.addColorStop(0.06, air ? '#9b37ff' : '#fa245e')
  base.addColorStop(0.5, air ? '#12bafb' : '#ffb617')
  base.addColorStop(0.94, air ? '#9b37ff' : '#fa245e')
  base.addColorStop(1, '#fff')
  c.fillStyle = base
  c.fillRect(0, 0, 512, 768)
  c.strokeStyle = 'white'
  c.lineWidth = 44
  c.shadowColor = '#fff'
  c.shadowBlur = 22
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.moveTo(55, 158 + i * 188)
    c.lineTo(256, 51 + i * 188)
    c.lineTo(457, 158 + i * 188)
    c.stroke()
  }
  return new T.MeshBasicMaterial({ map: texture(c) })
}

function finishGate(scene: T.Scene, track: Course) {
  const root = new T.Group()
  locate(track, root, 0)
  scene.add(root)
  const s = new Shapes(),
    lights = new Shapes()
  for (const k of [-1, 1]) {
    s.box(k * 14, 4.2, 0, 1.9, 10, 2.4, '#293359', 0.25)
    s.box(k * 13.9, 2, 0, 2.1, 4, 3, '#abadde', 0.2)
    s.box(k * 11.7, 8.7, 0, 2, 8, 2.4, '#424d84', 0.2).rotation.z = k * 0.94
    lights.box(k * 13.25, 4, 1.29, 0.34, 9, 0.12, '#72ffff')
    for (let i = 0; i < 4; i++)
      lights.box(k * 14, 1 + i * 0.7, 1.56, 1.72, 0.35, 0.08, '#ffb949').rotation.z = k * 0.23
    for (let i = 0; i < 5; i++)
      lights.box(
        k * (9.6 + i * 0.74),
        10.18 - i * 0.28,
        1.42,
        0.37,
        2,
        0.07,
        i % 2 ? '#ff648f' : '#51ffff',
      ).rotation.z = -k * 0.4
  }
  s.box(0, 10.6, 0, 19.5, 4.5, 2.85, '#252651', 0.45)
  lights.box(0, 8.48, 1.39, 18.9, 0.13, 0.1, '#a5ffff')
  lights.box(0, 12.72, 1.39, 18.9, 0.13, 0.1, '#ff6caf')
  s.finish(root, true)
  lights.lights(root)
  const c = paint(1536, 320)
  c.fillStyle = '#10143b'
  c.fillRect(0, 0, 1536, 320)
  c.save()
  c.translate(167, 162)
  c.scale(142, 142)
  paw(c, '#ffde47')
  c.restore()
  c.font = 'italic 900 212px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.fillStyle = '#75ffff'
  c.fillText('SLIPSTREAM', 885, 239, 1130)
  const sign = new T.Mesh(
    new T.PlaneGeometry(18.5, 3.8),
    new T.MeshBasicMaterial({ map: texture(c) }),
  )
  sign.position.set(0, 10.6, 1.44)
  root.add(sign)
  const lamp = new T.SphereGeometry(0.47, 16, 10)
  const bulbs: { lens: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>; i: number }[] = []
  const rig = new Shapes()
  for (const k of [-1, 1]) {
    const x = k * 10.36
    rig.box(x, 6.51, 0, 1.52, 4.48, 1.88, '#10112b', 0.32)
    for (let i = 0; i < 3; i++) {
      const y = 7.8 - i * 1.29
      rig.cylinder(x, y, 0.96, 0.58, 0.35, '#535794', 0.58, 16).rotation.x = Math.PI / 2
      const lens = new T.Mesh(lamp, new T.MeshBasicMaterial())
      lens.position.set(x, y, 1.15)
      lens.scale.z = 0.5
      root.add(lens)
      bulbs.push({ lens, i })
    }
  }
  rig.finish(root, true)
  return (time: number) => {
    for (const { lens, i } of bulbs) {
      lens.material.color.set(
        time >= 0 ? '#54ffb4' : time >= (i === 0 ? -3.2 : i - 3) ? '#ff334e' : '#3e2852',
      )
    }
  }
}

function fixtures(scene: T.Scene, track: Course) {
  const { length, bendAt, exposed, fluxZones, widthAt } = track
  // Instance the roadside markers and tunnel ribs so the number of draws
  // stays constant as the course winds back into view.
  const posts = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial(),
    Math.ceil(length / 12) * 7 + grid.length * 5 + track.gliders.length * 24 + 48,
  )
  let n = 0
  const temp = new T.Object3D()
  function place(color: string, w: number, h: number, l: number) {
    temp.scale.set(w, h, l)
    temp.updateMatrix()
    posts.setMatrixAt(n, temp.matrix)
    posts.setColorAt(n++, new T.Color(color))
  }
  for (let d = 9; d < length; d += 12) {
    for (const k of [-1, 1]) {
      locate(track, temp, d, k * (widthAt(d) + 0.1), 0.55)
      place(exposed(d, k) ? '#fc4266' : '#ebfaff', 0.38, 1.14, 0.36)
      const curve = bendAt(d)
      if (Math.abs(curve) < 0.006 || k * curve > 0 || d % 24 !== 9) continue
      for (let j = 0; j < 3; j++) {
        locate(track, temp, d + j * 2.7, k * (widthAt(d) + 1.1), 3)
        temp.rotateY(-k * 0.61)
        place('#151537', 2.68, 3.15, 0.22)
        for (const side of [-1, 1]) {
          locate(track, temp, d + j * 2.7, k * (widthAt(d) + 1), 3 + side * 0.49)
          temp.rotateY(-k * 0.61)
          temp.translateZ(0.16)
          temp.rotateZ(-k * side * 0.77)
          place('#fff675', 0.52, 1.88, 0.18)
        }
      }
    }
  }
  scene.add(posts)
  const sections = [
    ...Array.from({ length: track.theme === 'orbit' ? 10 : 0 }, (_, i) => 145 + i * 9),
    ...fluxZones.flatMap(([start, end]) =>
      Array.from({ length: 1 + (end - start) / 10 }, (_, i) => start + i * 10),
    ),
  ]
  for (const tube of [true, false]) {
    const rings = new T.InstancedMesh(
      new T.TorusGeometry(tube ? 16.8 : 16.05, tube ? 0.9 : 0.2, 6, 12),
      new T.MeshBasicMaterial(),
      sections.length,
    )
    for (const [i, d] of sections.entries()) {
      locate(track, temp, d, 0, 1.45)
      temp.rotateZ((i % 8) * 0.081)
      temp.scale.setScalar(1)
      temp.updateMatrix()
      rings.setMatrixAt(i, temp.matrix)
      rings.setColorAt(
        i,
        tube ? new T.Color('#262249') : new T.Color().setHSL((i * 0.057 + 0.45) % 1, 1, 0.65),
      )
    }
    scene.add(rings)
  }
  if (track.theme === 'orbit')
    for (let d = 583; d < 740; d += 10) {
      for (const k of [-1, 1]) {
        locate(track, temp, d, k * 15, 1)
        place('#5555ad', 0.8, 0.7, 10.3)
      }
    }
  for (const { d, x } of grid) {
    for (const k of [-1, 1]) {
      locate(track, temp, d + 1.57, x + k * 2.13, 0.057)
      place('#fff7d5', 0.15, 0.035, 1.9)
      locate(track, temp, d - 1.91, x + k * 1.53, 0.057)
      place('#fff7d5', 1.33, 0.035, 0.16)
    }
    locate(track, temp, d + 2.42, x, 0.057)
    place('#fff7d5', 4.24, 0.035, 0.19)
  }
  for (const skyRamp of track.gliders)
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const d = skyRamp - i * 4
        const height = 8.5 - i * 1.72
        locate(track, temp, d, k * (widthAt(d) + 1.15), 0.8)
        temp.rotateZ(-k * 0.55)
        temp.translateY(height * 0.5)
        place('#263873', 1.58, height, 1.28)
        temp.translateZ(0.68)
        place(i % 2 ? '#fb75eb' : '#54fffc', 1.14, height - 0.64, 0.18)
        temp.translateY(height * 0.41)
        temp.translateZ(0.12)
        place('#ffffff', 1.42, 0.28, 0.14)
      }
    }
  if (n > posts.instanceMatrix.count) throw new RangeError('Track fixture capacity exceeded')
  posts.count = n
}

export function buildRoad(scene: T.Scene, track: Course) {
  const { length, pads, ramps, theme } = track
  const width = 13
  const mat = theme === 'orbit' ? spectrum(track) : undefined
  const surface = mat ?? pavement(track, 'road')
  scene.add(new T.Mesh(ribbon(track, -width, width, 0), surface))
  const slab = new T.MeshBasicMaterial({ color: '#242351', side: T.DoubleSide })
  scene.add(new T.Mesh(ribbon(track, -width, width, -1.34), slab))
  const neon = new T.MeshBasicMaterial({ color: '#76faff', side: T.DoubleSide })
  for (const k of [-1, 1]) {
    const x = width * k
    scene.add(
      new T.Mesh(ribbon(track, x, x, -1.35, 1.36), slab),
      new T.Mesh(ribbon(track, x * 1.001, x * 1.001, -0.63, 0.18), neon),
    )
    const rail = new T.MeshBasicMaterial({
      color:
        theme === 'forge'
          ? '#ff9b1d'
          : theme === 'lake'
            ? '#ffc989'
            : theme === 'meadow'
              ? '#ffe859'
              : k > 0
                ? '#62ffff'
                : '#ff75ca',
      side: T.DoubleSide,
    })
    scene.add(new T.Mesh(ribbon(track, x, x, 0.75, 0.22, 0, length, 1600, true), rail))
    scene.add(
      new T.Mesh(
        ribbon(track, x, x, 0.02, 0.74, 0, length, 1600, true),
        new T.MeshBasicMaterial({
          color: rail.color,
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
      ),
    )
  }
  const turbo = chevrons(false),
    jump = chevrons(true)
  for (const { d, x } of pads)
    scene.add(
      new T.Mesh(ribbon(track, x - 3.1, x + 3.1, 0.065, 0, d - 5, d + 4, 10, false, false), turbo),
    )
  for (const d of ramps) {
    const lane = track.strips.find((s) => s.kind === 'shortcut' && d >= s.start && d <= s.end)
    const right = lane ? ((lane.x - lane.radius) * 13) / track.widthAt(d) : 11.8
    scene.add(new T.Mesh(ribbon(track, -11.8, right, 0.08, 0, d - 11, d, 12), jump))
  }
  for (const strip of track.strips) {
    const { x, radius, start, end } = strip
    scene.add(
      new T.Mesh(
        ribbon(track, x - radius, x + radius, 0.038, 0, start, end, 80, false, false),
        pavement(track, strip.kind),
      ),
    )
  }
  if (!mat) {
    for (const [a, b] of track.fluxZones)
      scene.add(new T.Mesh(ribbon(track, -13, 13, 0.025, 0, a, b, 120), pavement(track, 'flux')))
    scene.add(new T.Mesh(ribbon(track, -13, 13, 0.05, 0, 0, 4, 8), pavement(track, 'finish')))
    if (theme === 'meadow')
      for (const k of [-1, 1])
        scene.add(
          new T.Mesh(
            ribbon(track, k * 13, k * 38, -0.09, -3),
            new T.MeshBasicMaterial({ side: T.DoubleSide, color: '#83ce43' }),
          ),
        )
  }
  const presses = buildPresses(scene, track)
  fixtures(scene, track)
  const signals = finishGate(scene, track)
  const cheer = festival(scene, track)
  return (t: number, clock: number, garage: boolean) => {
    signals(clock)
    presses(clock)
    cheer(t, garage)
    if (mat) mat.uniforms['time'].value = t
  }
}
