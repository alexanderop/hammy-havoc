import * as T from 'three'
import { Shapes } from '../../shapes'
import { standings, type Block, type State } from '../../arena'
import { paint, paw, randomSequence, texture } from '../../surface'
import { cyan, navy, pink, road, side, signs, yellow } from './road'

function jumbo() {
  const c = paint(1536, 512)
  const grad = c.createLinearGradient(0, 0, 1536, 0)
  grad.addColorStop(0, '#2c53ac')
  grad.addColorStop(0.5, '#120e43')
  grad.addColorStop(1, '#900536')
  c.fillStyle = grad
  c.fillRect(0, 0, 1536, 512)
  c.save()
  c.transform(1, 0, -0.36, 1, 80, 0)
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? pink : cyan
    c.fillRect(50 * i, 0, 22, 512)
    c.fillRect(1360 + 50 * i, 0, 22, 512)
  }
  c.restore()
  c.save()
  c.translate(765, 91)
  c.scale(91, 91)
  paw(c, yellow)
  c.restore()
  c.textAlign = 'center'
  c.font = 'italic 900 215px "Barlow Condensed", sans-serif'
  c.fillStyle = pink
  c.fillText('OVERDRIVE', 763, 359, 990)
  c.fillStyle = 'white'
  c.fillText('OVERDRIVE', 768, 351, 990)
  for (let i = 0; i < 512; i += 5) {
    c.fillStyle = '#06144538'
    c.fillRect(0, i, 1536, 1)
  }
  const map = texture(c)
  let last = ''
  function display(line: string) {
    if (line === last) return
    last = line
    c.fillStyle = '#100e38'
    c.fillRect(262, 372, 1012, 128)
    c.fillStyle = yellow
    c.font = 'italic 900 101px "Barlow Condensed", sans-serif'
    c.fillText(line, 768, 472, 958)
    map.needsUpdate = true
  }
  const title = 'HAMMY  •  GRAND PRIX'
  display(title)
  return {
    material: new T.MeshBasicMaterial({ map }),
    update(state: State) {
      const scores = state.teamScores ?? state.ctf?.scores
      if (scores) return display(`RED   ${scores[0]}  –  ${scores[1]}   BLUE`)
      const [first, second] = standings(state)
      const score = Math.floor(first.score)
      if (!score) return display(title)
      const tied = second && first.score === second.score && first.kos === second.kos
      display(tied ? `TIED   •   ${score}` : `1ST   ${first.name}   •   ${score}`)
    },
  }
}

// A single transparent ribbon of fans per tier. Offset each tier's animation
// to send a stadium wave around the arena without hundreds of animated rigs.
function fans() {
  const c = paint(2048, 128),
    rand = randomSequence(4972)
  function oval(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
    c.fill()
  }
  for (let i = 0; i < 20; i++) {
    c.save()
    c.translate((i + 0.5) * 102.4, rand() * 13)
    const fur = ['#f8c677', '#e99354', '#b693b3', '#e5b996', '#fff5dc'][Math.floor(rand() * 5)]
    const jersey = [cyan, pink, yellow, '#a47aff'][Math.floor(rand() * 4)]
    oval(0, 120, 41, 38, jersey)
    for (const a of signs) {
      oval(25 * a, 46, 15, 15, fur)
      oval(25 * a, 46, 9, 9, '#ff8480')
      oval(40 * a, 86, 9, 11, fur)
      if (rand() > 0.5) {
        c.save()
        c.translate(40 * a, 78)
        c.rotate(0.12 * a)
        c.fillStyle = jersey
        c.fillRect(-3, -53, 6, 53)
        c.restore()
      }
    }
    oval(0, 72, 37, 30, fur)
    oval(0, 85, 28, 16, '#fff8e9')
    for (const a of signs) {
      oval(a * 15, 71, 5, 7, '#242334')
      oval(a * 15 + 1, 68, 2, 2, 'white')
    }
    oval(0, 80, 4, 3, '#843840')
    oval(0, 88, 4, 4, '#532230')
    c.restore()
  }
  return new T.MeshBasicMaterial({ map: texture(c), alphaTest: 0.5 })
}

function stands(scene: T.Scene, s: Shapes, lit: Shapes, r: number, d: number) {
  const board = jumbo(),
    crowd = fans()
  const rows: T.Mesh[] = []
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2,
      far = i % 2 ? r : d,
      span = i % 2 ? d : r
    const root = new T.Group()
    root.rotation.y = yaw
    scene.add(root)
    const light = [pink, cyan, cyan, pink][i]
    for (let j = 0; j < 5; j++) {
      const strip = new T.Mesh(new T.PlaneGeometry(2 * span, 5.3), crowd)
      strip.position.set(0, 5 + j * 2.15, -far - 2 - j * 2.8)
      root.add(strip)
      rows.push(strip)
    }
    function beam(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      color: string,
      glow = false,
    ) {
      const shape = glow ? lit : s
      const center = -far - z
      if (i % 2) shape.box(Math.sin(yaw) * center, y, -Math.sin(yaw) * x, l, h, w, color)
      else shape.box(Math.cos(yaw) * x, y, Math.cos(yaw) * center, w, h, l, color)
    }
    for (let j = 0; j < 5; j++) {
      beam(0, j * 1.08 + 1.6, 3 + j * 2.8, span * 2, 3.2 + j * 2.16, 2.8, '#252646')
      beam(0, j * 2.16 + 3.1, 1.58 + j * 2.8, span * 2, 0.12, 0.07, light, true)
    }
    beam(0, 18, 14, span * 2, 1.4, 12, navy)
    beam(0, 17.85, 7.93, span * 2, 0.3, 0.2, light, true)
    for (let j = -4; j <= 4; j++) {
      const x = (span * j) / 4.5
      beam(x, 9, 13, 1.5, 18, 1.8, navy)
      for (let k = 0; k < 4; k++) beam(x + 2 * k - 3, 17.22, 8, 1.48, 0.44, 0.53, '#e5ffff', true)
    }
    if (i % 2) {
      beam(0, 20, 7.25, 34, 12, 2, navy)
      beam(0, 20, 6.17, 33, 11.3, 0.2, light, true)
      const panel = new T.Mesh(new T.PlaneGeometry(32, 10.66), board.material)
      panel.position.set(0, 20, -far - 6)
      root.add(panel)
    }
  }
  let next = 0
  return (time: number, state?: State) => {
    if (state && time >= next) {
      board.update(state)
      next = time + 0.2
    }
    rows.forEach((row, i) => {
      row.position.y = 5 + (i % 5) * 2.15 + 0.58 * Math.max(0, Math.sin(time * 4 - i * 0.68))
    })
  }
}

function shutter(scene: T.Scene, blocks: Block[], b: Block) {
  const { x, z, w, d, h } = b
  const door = new Shapes()
  door.box(0, h / 2, 0, w, h, d, navy)
  for (let j = 0; j < 9; j++) {
    door.box((j - 4) * 0.84, h / 2, 0, 0.46, 1.8, d + 0.07, yellow).rotation.z = -0.5
  }
  const slats = door.finish(scene, true)
  slats.position.set(x, 0, z)
  const lights = new Shapes()
  for (const k of signs) {
    lights.box(x + k * (w / 2 + 0.32), h + 0.03, z, 0.6, 0.16, 3.8, '#ffffff')
    lights.box(x, 0.01, z + k * (d / 2 + 0.22), w, 0.02, 0.2, '#ffffff')
  }
  const signal = lights.lights(scene)
  let last = 0
  return (time: number) => {
    const closed = blocks.includes(b)
    const travel = Math.abs(time - last) * 25
    last = time
    slats.position.y = closed
      ? Math.min(0, slats.position.y + travel)
      : Math.max(-h - 0.05, slats.position.y - travel)
    signal.material.color.set(closed ? pink : '#62ffbd')
  }
}

function building(s: Shapes, lit: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  const color = side(z || x)
  const bottom = b.bottom ?? 0
  const height = h - bottom
  const station = b.kind === 'station'
  const along = w > d,
    span = along ? w : d,
    thickness = along ? d : w
  function band(y: number, t: number, paint: string, glow = false) {
    const shape = glow ? lit : s
    shape.box(x, y, z, w + 0.05, t, d + 0.05, paint)
  }
  s.box(x, h - height / 2 - 0.1, z, w, height - 0.2, d, navy)
  band(h - 0.18, 0.36, station ? '#cfdef8' : '#657393')
  band(h - 0.44, 0.12, color, true)
  band(bottom + 0.22, 0.42, '#394375')
  if (b.kind === 'rim') {
    band(1.7, 1.75, '#364065')
    band(0.72, 0.11, color, true)
  }
  if (station) {
    band(h - 1.17, 1.2, '#253661')
    band(h - 1.88, 0.14, color, true)
  }
  for (const k of signs) {
    function detail(u: number, y: number, l: number, t: number, paint: string, glow = false) {
      const v = k * (thickness / 2 + 0.045)
      const shape = glow ? lit : s
      if (along) shape.box(x + u, y, z + v, l, t, 0.09, paint)
      else shape.box(x + v, y, z + u, 0.09, t, l, paint)
    }
    if (station) {
      for (let j = 0; j < 7; j++)
        detail(0, 0.68 + j * 0.37, span - 0.68, 0.32, j % 2 ? '#414c74' : '#495982')
      for (let j = 0; j < 4; j++)
        detail((j - 1.5) * (span / 4), h - 1.17, span / 4 - 0.2, 0.8, '#5f86c2')
    } else if (b.kind === 'base') {
      for (let j = -3; j <= 3; j++)
        detail(j * 2.3, h - 1.26, 1.48, 0.48, j === 0 ? yellow : color, true)
    } else {
      const n = Math.floor(span / 1.6)
      for (let j = 0; j < n; j++) {
        const u = (j - (n - 1) / 2) * 1.6
        detail(u, 1.55, 1.38, 1.07, j % 2 ? color : '#d2e8fb')
      }
    }
  }
}

export function overdriveScenery(scene: T.Scene, blocks: Block[], radius: number, depth: number) {
  const s = new Shapes(),
    lit = new Shapes()
  road(scene, s, lit, blocks, radius, depth)
  const update = stands(scene, s, lit, radius, depth)
  const doors: ((time: number) => void)[] = []
  for (const b of blocks) {
    if (b.kind === 'shutter') doors.push(shutter(scene, blocks, b))
    else if (!b.breakable && b.kind !== 'track') building(s, lit, b)
  }
  s.finish(scene, true)
  lit.lights(scene)
  return (time: number, state?: State) => {
    for (const door of doors) door(time)
    update(time, state)
  }
}
