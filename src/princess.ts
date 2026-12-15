import * as T from 'three'
import { face } from './face'
import { paint, texture, randomSequence } from './surface'
import { Sculpt, pivot, ink, dispose } from './sculpt'
import type { NovaSpeech } from './novaSpeech'

const pink = '#ed467e',
  rose = '#a6205b',
  silk = '#ff83ae',
  gold = '#ffbc42',
  pearl = '#fff6df',
  jewel = '#27e5e9'
const sides = [-1, 1]

// The same crowned pilot appears on the pod deck and in her close-up.
export function princess() {
  const root = new T.Group()
  root.rotation.y = Math.PI
  const body = pivot(root, 0, 0, 0)
  const head = pivot(body, 0, 1.8, 0)
  head.scale.setScalar(0.91)
  const s = new Sculpt(1)
  s.oval(0, 0, 0, 0.78, 0.681, 0.666, pink, 0.17, 42)
  const mask = face(head, s, '#ff9bb3', '#942046', true)
  for (const k of sides) {
    s.ball(k * 0.54, 0.47, 0, 0.239, 0.237, 0.16, '#f3ac6f')
    s.ball(k * 0.54, 0.47, -0.097, 0.158, 0.17, 0.08, '#ff97a0')
    // Golden combs and a pearl drop frame each cheek.
    s.ball(k * 0.698, -0.12, -0.406, 0.076, 0.084, 0.085, gold)
    s.ball(k * 0.7, -0.12, -0.46, 0.05, 0.058, 0.049, jewel)
    s.ball(k * 0.705, -0.26, -0.418, 0.054, 0.09, 0.054, pearl)
    s.stroke(
      [
        [k * 0.35, 0.49, -0.375],
        [k * 0.63, 0.24, -0.448],
        [k * 0.74, 0.045, -0.38],
      ],
      0.04,
      gold,
      0.013,
    )
    s.stroke(
      [
        [k * 0.12, 0.373, -0.57],
        [k * 0.34, 0.303, -0.676],
        [k * 0.5, 0.184, -0.64],
      ],
      0.073,
      '#ffd174',
      0.012,
    )
  }
  s.bake(head)
  // The jaw pivots below the painted muzzle. Keep the top edge fixed when closing.
  const jaw = pivot(head, 0, -0.191, -0.808)
  s.oval(0, -0.056, 0, 0.105, 0.093, 0.017, ink, -0.22)
  s.oval(0, -0.098, -0.012, 0.077, 0.044, 0.009, '#ff778e')
  s.ball(0, -0.004, -0.016, 0.053, 0.019, 0.008, pearl)
  s.bake(jaw, 0)
  const tiara = pivot(head, 0, 0.53, -0.075)
  tiara.rotation.x = -0.14
  s.cylinder(0, 0.095, 0, 0.396, 0.175, gold, 0.42, 36)
  for (const h of [0.031, 0.174])
    s.piece(new T.TorusGeometry(0.396, 0.029, 8, 36), 0, h, 0, '#ffde72').rotation.x = Math.PI / 2
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      x = 0.343 * Math.sin(angle),
      z = -0.343 * Math.cos(angle)
    const h = i % 2 ? 0.21 : 0.318
    s.cylinder(x, 0.13 + h / 2, z, 0.028, h, gold, 0.165, 8)
    s.ball(x, 0.14 + h, z, 0.047, 0.047, 0.047, pearl)
  }
  s.oval(0, 0.165, -0.406, 0.135, 0.174, 0.059, '#ffec90')
  s.oval(0, 0.17, -0.445, 0.099, 0.137, 0.056, jewel)
  s.ball(0.026, 0.225, -0.494, 0.022, 0.031, 0.009, pearl)
  s.bake(tiara, 0.89)
  // Structured satin gown with a fitted waist, gold piping and a star pendant.
  s.oval(0, 0.56, 0.05, 0.69, 0.52, 0.52, rose, 0.35)
  s.cylinder(0, 0.506, 0, 0.344, 0.56, pink, 0.753, 48)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    s.oval(
      0.48 * Math.sin(a),
      0.396,
      0.48 * Math.cos(a),
      0.232,
      0.244,
      0.234,
      i % 2 ? silk : pink,
      0.24,
    )
  }
  s.oval(0, 0.943, 0, 0.395, 0.52, 0.322, rose, -0.16)
  s.cylinder(0, 0.81, 0, 0.414, 0.09, gold, 0.437, 32)
  for (const k of sides) {
    s.oval(k * 0.52, 0.86, 0.16, 0.241, 0.655, 0.32, '#802465', 0.14).rotation.z = k * 0.34
    s.oval(k * 0.25, 1.075, -0.226, 0.303, 0.268, 0.314, pink, 0.01)
    s.stroke(
      [
        [0, 0.97, -0.516],
        [k * 0.245, 1.14, -0.54],
        [k * 0.416, 1.235, -0.408],
        [k * 0.52, 1.284, -0.206],
      ],
      0.028,
      gold,
      0.021,
    )
    s.stroke(
      [
        [0, 0.926, -0.493],
        [k * 0.25, 1.08, -0.544],
        [k * 0.48, 1.185, -0.416],
      ],
      0.019,
      silk,
      0.011,
    )
    s.oval(k * 0.534, 1.107, -0.01, 0.229, 0.224, 0.254, silk, 0.03)
    s.ball(k * 0.539, 0.967, -0.036, 0.205, 0.083, 0.234, gold)
    s.oval(k * 0.521, 0.803, -0.094, 0.157, 0.239, 0.169, pink, 0.12)
    s.oval(k * 0.457, 0.686, -0.218, 0.149, 0.143, 0.163, pearl, 0.08)
    s.ball(k * 0.237, 0.136, -0.064, 0.197, 0.13, 0.257, gold)
  }
  s.oval(0, 1.013, -0.536, 0.113, 0.139, 0.043, gold)
  s.oval(0, 1.013, -0.575, 0.076, 0.103, 0.035, jewel)
  s.ball(0.022, 1.045, -0.606, 0.019, 0.024, 0.009, pearl)
  s.bake(body, 0.51)
  function animate(time: number, speech?: NovaSpeech) {
    const t = speech?.age ?? time,
      open = speech?.open ?? 0
    const urgent = speech?.id === 3 || speech?.id === 5
    const blink = (time + 0.36) % 2.94
    const shut = Math.max(0, 1 - Math.abs(blink - 1.42) / 0.114)
    mask.material.uniforms['blink'].value = 1 - 0.96 * Math.min(1, shut * 1.52)
    const nod = Math.sin(t * 5.4) * 0.033 + open * 0.057
    body.position.y = 0.019 * Math.sin(time * 3.4)
    head.rotation.set(
      0.03 + nod,
      0.122 * Math.sin(t * 2.7 + 0.23),
      0.065 * Math.sin(t * 3.4) + (urgent ? -0.072 : 0.085),
    )
    jaw.visible = open > 0.045
    jaw.scale.set(0.81 + 0.19 * Math.cos(t * 14) + 0.13 * open, 0.075 + 0.95 * open, 1)
    tiara.rotation.z = 0.029 * Math.sin(t * 4)
  }
  return { root, animate }
}

// A second camera into Nova's pod, drawn into the same WebGL frame as the game.
export function novaCamera() {
  const scene = new T.Scene(),
    lens = new T.PerspectiveCamera(22, 4 / 3, 0.1, 18)
  lens.position.set(0, 1.79, 6)
  const nova = princess()
  scene.add(nova.root)
  const c = paint(768, 576),
    rand = randomSequence(301)
  const glow = c.createRadialGradient(385, 314, 30, 385, 314, 463)
  glow.addColorStop(0, '#ffa5ee')
  glow.addColorStop(0.55, '#6643a0')
  glow.addColorStop(1, '#0c1538')
  c.fillStyle = glow
  c.fillRect(0, 0, 768, 576)
  for (let n = 0; n < 128; n++) {
    const x = rand() * 768,
      y = rand() * 576
    c.fillStyle = n % 3 ? '#ffeeff7e' : '#ffcefc45'
    c.beginPath()
    c.arc(x, y, rand() * 3 + 0.6, 0, Math.PI * 2)
    c.fill()
    if (n % 7 === 0) {
      c.fillRect(x - 1, y - 9, 2, 18)
      c.fillRect(x - 6, y - 1, 12, 2)
    }
  }
  for (const r of [298, 305, 361]) {
    c.beginPath()
    c.arc(384, 323, r, 0, Math.PI * 2)
    c.strokeStyle = '#ffcbfb90'
    c.lineWidth = r === 305 ? 5 : 1.75
    c.stroke()
  }
  const backdrop = texture(c)
  scene.background = backdrop
  return {
    draw(renderer: T.WebGLRenderer, frame: HTMLElement, speech: NovaSpeech) {
      const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = frame
      if (!w || !h) return
      const { clientWidth: width, clientHeight: height } = renderer.domElement
      nova.animate(speech.age, speech)
      lens.aspect = w / h
      lens.updateProjectionMatrix()
      renderer.setViewport(x, height - y - h, w, h)
      renderer.setScissor(x, height - y - h, w, h)
      renderer.setScissorTest(true)
      renderer.render(scene, lens)
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, width, height)
    },
    dispose() {
      dispose(scene)
      backdrop.dispose()
    },
  }
}
