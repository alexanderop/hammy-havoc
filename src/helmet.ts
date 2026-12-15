import type { Group } from 'three'
import type { helmets } from './catalog'
import type { Plating } from './plating'
import { pivot } from './sculpt'

// Each decoration shares the Ranger's head transform and adds a single mesh.
export function decorate(head: Group, s: Plating, design: (typeof helmets)[number]) {
  if (design === 'Classic') return
  const mount = pivot(head, 0, 0.399, 0.025)
  const gold = '#ffbd1e',
    orange = '#ff6f13',
    black = '#151c28'
  switch (design) {
    case 'Mohawk': {
      for (let i = -3; i <= 3; i++) {
        const y = 0.12 - 0.015 * i * i
        const fin = s.cylinder(0, y, i * 0.094, 0.018, 0.36, i % 2 ? '#f22663' : '#ff6644', 0.11, 6)
        fin.rotation.x = i * 0.25 + 0.12
      }
      break
    }
    case 'Crown': {
      s.cylinder(0, 0.06, 0, 0.272, 0.16, gold, 0.243, 12)
      s.cylinder(0, 0.013, 0, 0.26, 0.043, '#ffec82', 0.26, 12)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        const x = Math.sin(a),
          z = -Math.cos(a)
        s.cylinder(x * 0.219, 0.176, z * 0.219, 0.015, 0.22, gold, 0.133, 5)
        s.ball(x * 0.219, 0.292, z * 0.219, 0.035, 0.035, 0.035, '#fff093')
        s.ball(x * 0.265, 0.09, z * 0.265, 0.045, 0.051, 0.045, i % 2 ? '#33efff' : '#eb1651')
      }
      break
    }
    case 'Sprout': {
      s.cylinder(0, 0.09, 0, 0.025, 0.2, '#519739')
      for (const k of [-1, 1]) {
        s.ball(k * 0.156, 0.212, 0, 0.203, 0.076, 0.119, k > 0 ? '#99ef37' : '#55d445').rotation.z =
          k * 0.42
        s.ball(k * 0.128, 0.201, -0.081, 0.14, 0.014, 0.024, '#d7ff70').rotation.z = k * 0.42
      }
      break
    }
    case 'Propeller': {
      s.cylinder(0, 0.04, 0, 0.09, 0.106, orange, 0.139)
      s.cylinder(0, 0.143, 0, 0.029, 0.153, black)
      for (const k of [-1, 1]) {
        s.ball(0.218 * k, 0.22, 0, 0.233, 0.036, 0.086, k > 0 ? '#29edff' : '#ff3159').rotation.x =
          0.36 * k
      }
      s.ball(0, 0.22, 0, 0.077, 0.069, 0.077, gold)
      break
    }
    case 'Lucky Duck': {
      s.ball(0, 0.092, 0.03, 0.188, 0.125, 0.214, gold)
      s.ball(0, 0.232, -0.071, 0.142, 0.138, 0.14, '#ffe134')
      s.ball(0, 0.214, -0.207, 0.098, 0.032, 0.083, orange)
      s.ball(0, 0.156, 0.197, 0.078, 0.049, 0.103, gold).rotation.x = -0.59
      for (const k of [-1, 1]) {
        s.ball(k * 0.155, 0.105, 0.037, 0.058, 0.067, 0.119, '#ffdf39')
        s.ball(k * 0.082, 0.265, -0.18, 0.02, 0.024, 0.017, black)
      }
    }
  }
  s.armor(mount)
  return { mount, design }
}
