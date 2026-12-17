import * as T from 'three'
import { paint, texture, randomSequence } from '../../surface'
import type { Course } from '../tracks/compiler'
import type { Strip } from '../tracks/definition'

export function pavement(track: Course, kind: Strip['kind'] | 'road' | 'finish' | 'flux') {
  const forge = track.theme === 'forge',
    lake = track.theme === 'lake'
  const c = paint(512, 512)
  const rng = randomSequence(81)
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  if (kind === 'finish') {
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 4; j++)
        rect((i + j) % 2 ? '#19142e' : 'white', (i * 512) / 24, j * 128, 22, 128)
  } else if (kind === 'road') {
    rect(forge ? '#372f47' : lake ? '#966048' : '#535676', 0, 0, 512, 512)
    if (lake || forge)
      for (let y = 0; y < 512; y += lake ? 32 : 128) {
        rect('#18132577', 0, y, 512, 3)
        rect('#ffffff33', 0, y + 3, 512, 2)
        rect('#ffffff0e', 0, y + 6, 512, rng() * 21)
        for (const x of [51, 461]) rect('#26223c', x, y + 11, 5, 5)
      }
    for (let i = 0; i < 14_000; i++)
      rect(rng() > 0.5 ? '#ffffff17' : '#08052322', rng() * 512, rng() * 512, 2, lake ? 1 : 3)
    for (const x of [0, 470]) {
      for (let j = 0; j < 8; j++)
        rect(
          j % 2
            ? forge
              ? '#ff8521'
              : '#fffad9'
            : forge
              ? '#221729'
              : lake
                ? '#2cbad3'
                : '#ec4246',
          x,
          j * 64,
          42,
          64,
        )
    }
    for (const x of [43, 464]) rect('#ffefce', x, 0, 5, 512)
    for (const x of [183, 325]) rect('#fffce58c', x, 36, 4, 113)
  } else if (kind === 'mud') {
    rect('#75402a', 0, 0, 512, 512)
    for (let i = 0; i < 360; i++) rect('#d58b4635', rng() * 512, rng() * 512, 22, 12)
  } else {
    rect(kind === 'flux' ? '#02418f' : kind === 'belt' ? '#562226' : '#387760', 0, 0, 512, 512)
    c.strokeStyle = kind === 'flux' ? '#40eaff' : kind === 'belt' ? '#ff962c' : '#baff62'
    c.lineWidth = 28
    for (let y = 54; y < 512; y += 128) {
      c.beginPath()
      c.moveTo(50, y + 48)
      c.lineTo(256, y - 28)
      c.lineTo(462, y + 48)
      c.stroke()
    }
  }
  const map = texture(c)
  map.wrapT = T.RepeatWrapping
  map.repeat.y = kind === 'road' ? Math.round(track.length / 24) : kind === 'finish' ? 1 : 5
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}
