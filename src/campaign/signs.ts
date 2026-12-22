import * as T from 'three'
import type { Point } from '../arena'
import type { Mission } from './mission'

function board(scene: T.Scene, text: string, { x, y, z }: Point, yaw: number, width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 220
  const c = canvas.getContext('2d')
  if (!c) return
  c.fillStyle = '#0a2238'
  c.beginPath()
  c.roundRect(8, 8, 1008, 204, 40)
  c.fill()
  c.lineWidth = 10
  c.strokeStyle = '#ffc850'
  c.stroke()
  c.fillStyle = '#fff4d6'
  c.font = "130px 'Lilita One', sans-serif"
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, 512, 118, 940)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, (width * canvas.height) / canvas.width),
    new T.MeshBasicMaterial({ map, transparent: true }),
  )
  mesh.position.set(x, y, z)
  mesh.rotation.y = yaw
  scene.add(mesh)
}

/** A lit board over every gate, readable from anywhere on the street, and labels inside. */
export function missionSigns(scene: T.Scene, { stations = [], signs = [] }: Mission) {
  for (const { title, gate, yaw } of stations) {
    // Gates face the street, so the board looks back at whoever walks up to it.
    const z = gate.z + Math.sign(gate.z) * 1.9
    board(scene, title, { x: gate.x, y: 5.3, z }, yaw === 0 ? 0 : Math.PI, 7.4)
  }
  for (const { text, at, yaw } of signs) board(scene, text, at, yaw, 4.8)
}
