import * as T from 'three'
import type { Station } from './mission'

// A lit board over every gate, readable from anywhere on the street.
export function stationSigns(scene: T.Scene, stations: readonly Station[]) {
  for (const { title, gate, yaw } of stations) {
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
    c.fillText(title, 512, 118, 940)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const board = new T.Mesh(
      new T.PlaneGeometry(7.4, 1.6),
      new T.MeshBasicMaterial({ map, transparent: true }),
    )
    // Gates face the street, so the board looks back at whoever walks up to it.
    const out = Math.sign(gate.z)
    board.position.set(gate.x, 5.3, gate.z + out * 1.9)
    board.rotation.y = yaw === 0 ? 0 : Math.PI
    scene.add(board)
  }
}
