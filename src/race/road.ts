import * as T from 'three'
import { Shapes } from '../shapes'
import { paint, paw, texture } from '../surface'
import { bendAt, exposed, gates, lanes, length, pads, pose, ramps, width } from './course'
import { powers, type Driver } from './simulation'

function ribbon(
  left: number,
  right: number,
  y: number,
  dy = 0,
  start = 0,
  end = length,
  seg = 1600,
  rail = false,
) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= seg; i++) {
    const d = start + ((end - start) * i) / seg
    const a = pose(d, left, y),
      b = pose(d, right, y + dy)
    vertices.push(...a.position.toArray(), ...b.position.toArray())
    uv.push(0, i / seg, 1, i / seg)
    const n = i * 2
    if (i > 0 && (!rail || !exposed(d))) indices.push(n - 2, n - 1, n, n - 1, n + 1, n)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  return geo
}
function spectrum() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 coord;varying float depth;
    void main(){coord=uv;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `
    varying vec2 coord; varying float depth;uniform float time;
    float line(float x,float w){
      float a=fwidth(x)*.55+.0001;
      return 1.-smoothstep(w-a,w+a,abs(fract(x+.5)-.5));
    }
    void main(){
      float u=coord.x,v=coord.y;
      float edge=min(u,1.-u);
      vec2 q=vec2(u*12.,v*880.);
      float stripe=sin(v*37.6991)*.19+u*.88+v*3.;
      vec3 rainbow=.5+.5*cos(6.28318*(stripe+vec3(.04,.71,.38)));
      float grating=line(q.x,.009);
      float seam=line(q.y,.011);
      float wave=sin(v*351.858+u*5.-time*2.)*.05+.84;
      float glint=pow(.5+.5*cos(u*21.+sin(v*87.)*1.6),9.);
      vec3 col=(.13+rainbow*.82)*wave+vec3(.06,.015,.11);
      col*=.83+.09*glint+.08*cos(q.x*6.283);
      col=mix(col,col*vec3(.36,.34,.65),max(grating,seam)*.72);
      col+=.22*max(line(q.x+.013,.003),line(q.y+.014,.004))*exp(-depth*.017);
      col+=.19*pow(max(0.,1.-length(fract(q*8.)-.5)*5.),2.)*exp(-depth*.055);
      col+=.08*line(q.x*16.,.035)*exp(-depth*.045);
      col+=.23*exp(-edge*31.);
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

function locate(node: T.Object3D, d: number, x = 0, h = 0) {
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

function finishGate(scene: T.Scene) {
  const root = new T.Group()
  locate(root, 0)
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
}

function fixtures(scene: T.Scene) {
  // Instance the roadside markers and tunnel ribs so the number of draws
  // stays constant as the course winds back into view.
  const posts = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 1400)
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
      locate(temp, d, k * 13.1, 0.55)
      place(exposed(d) ? '#fc4266' : '#ebfaff', 0.38, 1.14, 0.36)
      const curve = bendAt(d)
      if (Math.abs(curve) < 0.006 || k * curve > 0 || d % 24 !== 9) continue
      for (let j = 0; j < 3; j++) {
        locate(temp, d + j * 2.7, k * 14.1, 3)
        temp.rotateY(-k * 0.61)
        place('#151537', 2.68, 3.15, 0.22)
        for (const side of [-1, 1]) {
          locate(temp, d + j * 2.7, k * 14, 3 + side * 0.49)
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
    ...Array.from({ length: 10 }, (_, i) => 145 + i * 9),
    ...Array.from({ length: 26 }, (_, i) => 563 + i * 8),
    ...Array.from({ length: 16 }, (_, i) => 1950 + i * 10),
  ]
  for (const tube of [true, false]) {
    const rings = new T.InstancedMesh(
      new T.TorusGeometry(tube ? 16.8 : 16.05, tube ? 0.9 : 0.2, 6, 12),
      new T.MeshBasicMaterial(),
      sections.length,
    )
    for (const [i, d] of sections.entries()) {
      locate(temp, d, 0, 1.45)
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
  for (let d = 583; d < 740; d += 10) {
    for (const k of [-1, 1]) {
      locate(temp, d, k * 15, 1)
      place('#5555ad', 0.8, 0.7, 10.3)
    }
  }
  posts.count = n
}

const crystals = ['#ffbb19', '#2fffe6', '#fa54ff']
function pickups(scene: T.Scene) {
  const total = gates.length * lanes.length
  const inner = new T.InstancedMesh(
    new T.OctahedronGeometry(1.02),
    new T.MeshBasicMaterial(),
    total,
  )
  const shell = new T.InstancedMesh(
    new T.OctahedronGeometry(1.47),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.37,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    total,
  )
  const rim = new T.InstancedMesh(
    new T.TorusGeometry(1.45, 0.055, 6, 4),
    new T.MeshBasicMaterial({ color: '#fff' }),
    total,
  )
  const objects = gates.flatMap((d, i) => lanes.map((x) => ({ d, i, frame: pose(d, x, 1.82) })))
  const temp = new T.Object3D()
  scene.add(inner, rim, shell)
  for (const mesh of [inner, shell, rim]) mesh.frustumCulled = false
  return (time: number, p: Driver) => {
    for (const [index, { i, frame }] of objects.entries()) {
      const color = new T.Color(crystals[(i + p.id + p.lapTimes.length) % powers.length])
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.translateY(0.35 * Math.sin(3 * time + i))
      temp.rotateY(2.1 * time + i)
      temp.updateMatrix()
      inner.setMatrixAt(index, temp.matrix)
      inner.setColorAt(index, color)
      shell.setMatrixAt(index, temp.matrix)
      shell.setColorAt(index, color)
      rim.setMatrixAt(index, temp.matrix)
    }
    for (const mesh of [inner, shell, rim]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}

export function buildRoad(scene: T.Scene) {
  const mat = spectrum()
  scene.add(new T.Mesh(ribbon(-width, width, 0), mat))
  const slab = new T.MeshBasicMaterial({ color: '#242351', side: T.DoubleSide })
  scene.add(new T.Mesh(ribbon(-width, width, -1.34), slab))
  const neon = new T.MeshBasicMaterial({ color: '#76faff', side: T.DoubleSide })
  for (const k of [-1, 1]) {
    const x = width * k
    scene.add(
      new T.Mesh(ribbon(x, x, -1.35, 1.36), slab),
      new T.Mesh(ribbon(x * 1.001, x * 1.001, -0.63, 0.18), neon),
    )
    const rail = new T.MeshBasicMaterial({
      color: k > 0 ? '#62ffff' : '#ff75ca',
      side: T.DoubleSide,
    })
    scene.add(new T.Mesh(ribbon(x, x, 0.75, 0.22, 0, length, 1600, true), rail))
    scene.add(
      new T.Mesh(
        ribbon(x, x, 0.02, 0.74, 0, length, 1600, true),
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
    scene.add(new T.Mesh(ribbon(x - 3.1, x + 3.1, 0.065, 0, d - 5, d + 4, 10), turbo))
  for (const d of ramps) scene.add(new T.Mesh(ribbon(-11.8, 11.8, 0.08, 0, d - 11, d, 12), jump))
  fixtures(scene)
  finishGate(scene)
  const animate = pickups(scene)
  return (t: number, p: Driver) => {
    mat.uniforms['time'].value = t
    animate(t, p)
  }
}
