import { paint as canvas, texture, paw } from './surface'
import * as T from 'three'
import { Plating } from './plating'
import { pivot } from './sculpt'
import { paints } from './catalog'
import { lenses, type Kit } from './wardrobe'

const gold = '#ffc23c',
  ivory = '#fff4d8',
  ink = '#101529',
  ice = '#75f4ff',
  scarlet = '#ce2941',
  orange = '#ff6715'
const sides = [-1, 1]
export function trimColor(kit: Kit, paint: string) {
  return kit.accent === 12
    ? gold
    : kit.accent === 11
      ? '#b9d1e6'
      : (paints[kit.accent - 1]?.hex ?? paint)
}
function band(
  s: Plating,
  x: number,
  y: number,
  z: number,
  r: number,
  thickness: number,
  color: string,
) {
  return s.piece(new T.TorusGeometry(r, thickness, 7, 24), x, y, z, color)
}
function headgear(s: Plating, k: Kit, trim: string) {
  const lens = lenses[k.visor]
  if (k.suit === 1) {
    for (const d of sides) {
      for (let j = 0; j < 3; j++)
        s.box(
          d * (0.27 + j * 0.1),
          0.23 + j * 0.037,
          -0.48 + j * 0.07,
          0.38,
          0.085,
          0.12,
          trim,
          0.02,
        ).rotation.z = d * 0.48
      s.box(d * 0.41, -0.09, -0.36, 0.16, 0.28, 0.13, ink, 0.02).rotation.z = -d * 0.35
    }
    s.cylinder(0, -0.17, -0.592, 0.129, 0.29, trim, 0.011, 4).rotation.x = 0.39
  }
  if (k.suit === 2)
    for (const d of sides) {
      s.cylinder(0.515 * d, 0.115, 0, 0.052, 0.44, gold, 0.12, 6).rotation.x = 0.62
      s.ball(0.52 * d, -0.04, -0.11, 0.07, 0.109, 0.089, ivory)
    }
  if (k.suit === 3 || k.suit === 4)
    for (const d of sides)
      for (let i = 0; i < 3; i++) {
        const shard = s.cylinder(
          d * (0.42 + 0.04 * i),
          0.15 + i * 0.073,
          0.04 + 0.08 * i,
          0.005,
          0.38 + 0.065 * i,
          i % 2 ? ivory : trim,
          0.089,
          5,
        )
        shard.rotation.set(k.suit === 3 ? 1.12 : 0.45, 0, -d * 0.39)
      }
  if (k.suit === 5 || k.helm === 4) {
    const hood = k.suit === 5 ? '#381854' : ink
    s.oval(0, 0.1, 0.152, 0.625, 0.628, 0.579, hood)
    for (const d of sides)
      s.oval(0.485 * d, 0.06, -0.07, 0.15, 0.46, 0.41, hood).rotation.z = d * 0.26
    s.oval(0, -0.258, -0.358, 0.417, 0.193, 0.24, hood)
    s.box(0, 0.26, -0.394, 0.89, 0.12, 0.246, trim, 0.04)
    for (const d of sides)
      s.box(d * 0.33, 0.018, -0.565, 0.23, 0.032, 0.066, lens, 0.01).rotation.z = d * 0.24
  }
  if (k.suit === 6) {
    s.cylinder(0, 0.333, 0, 0.323, 0.199, ink, 0.664, 14)
    for (const d of sides) {
      s.cylinder(0.271 * d, 0.472, -0.4, 0.015, 0.64, gold, 0.116, 6).rotation.z = -d * 0.72
      for (let i = 0; i < 3; i++)
        s.box(
          d * 0.523,
          0.119 - 0.189 * i,
          0.11,
          0.136,
          0.16,
          0.666,
          i % 2 ? ink : scarlet,
          0.038,
        ).rotation.z = d * 0.15
    }
    s.ball(0, 0.366, -0.536, 0.113, 0.113, 0.052, scarlet)
  }
  if (k.suit === 8 || k.helm === 7) {
    s.cylinder(0, 0.428, 0, 0.51, 0.247, gold, 0.48, 14)
    for (let i = 0; i < 9; i++) {
      const x = Math.sin((i * 6.283) / 9),
        z = Math.cos((i * 6.283) / 9)
      s.cylinder(0.42 * x, 0.672, 0.42 * z, 0.01, 0.346, i % 2 ? gold : '#fff39a', 0.135, 5)
      s.ball(0.504 * x, 0.451, 0.504 * z, 0.047, 0.067, 0.048, i % 2 ? ice : scarlet)
    }
  }
  if (k.helm === 1) {
    for (const d of sides) {
      s.cylinder(d * 0.68, 0.223, 0, 0.113, 0.567, ivory, 0.17, 9).rotation.z = -d * 1.044
      s.cylinder(d * 0.972, 0.506, 0, 0.005, 0.448, ivory, 0.117, 9).rotation.z = -d * 0.335
      band(s, d * 0.506, 0.115, 0, 0.158, 0.037, gold).rotation.y = Math.PI / 2
    }
  }
  if (k.helm === 2) {
    s.cylinder(0, 0.349, 0, 0.775, 0.065, '#a75121', 0.754, 24).scale.z = 0.86
    s.cylinder(0, 0.476, 0, 0.396, 0.32, '#d58a45', 0.49, 14).scale.z = 0.85
    s.cylinder(0, 0.426, 0, 0.456, 0.086, '#50251b', 0.48, 14).scale.z = 0.88
    s.ball(0, 0.433, -0.409, 0.093, 0.092, 0.03, gold)
  }
  if (k.helm === 3 || k.helm === 6) {
    const color = k.helm === 3 ? '#acbfdb' : trim
    s.cylinder(0, 0.34, 0, 0.279, 0.205, color, 0.58, 10)
    for (const d of sides)
      s.box(0.393 * d, -0.077, -0.437, 0.202, 0.465, 0.126, color, 0.046).rotation.y = -d * 0.45
    for (let i = -2; i <= 2; i++)
      s.box(0.104 * i, -0.202, -0.583, 0.056, 0.298, 0.065, color, 0.014)
    if (k.helm === 3) s.oval(0, 0.592, 0.142, 0.144, 0.184, 0.435, scarlet).rotation.x = 0.37
    else for (let i = -1; i <= 1; i++) s.box(0.107 * i, 0.416, 0, 0.07, 0.154, 0.614, gold, 0.012)
  }
  if (k.helm === 5) {
    for (const d of sides) {
      s.cylinder(0.527 * d, 0, 0, 0.23, 0.154, ivory, 0.23, 18).rotation.z = 1.57
      s.cylinder(0.612 * d, 0, 0, 0.152, 0.049, trim, 0.152, 12).rotation.z = 1.57
    }
    band(s, 0, -0.407, 0, 0.432, 0.072, ivory).rotation.x = 1.57
  }
  if (k.fun === 1) {
    s.oval(0, 0.45, 0.081, 0.397, 0.435, 0.399, '#ffe139')
    s.cylinder(0, 0.88, 0.18, 0.081, 0.29, '#905717', 0.125, 7).rotation.x = 0.58
    for (const d of sides)
      s.oval(d * 0.529, 0.04, 0.05, 0.192, 0.6, 0.36, '#ffe754').rotation.z = d * 0.19
  }
  if (k.fun === 2) {
    s.box(0, 0.424, 0, 1.19, 0.152, 1.07, '#da9a5a')
    for (const d of sides) s.box(d * 0.526, -0.025, 0, 0.135, 0.85, 1.08, '#bb773e')
    s.box(0, -0.328, -0.51, 1.14, 0.239, 0.147, '#dc9d60')
    for (let i = -2; i <= 2; i++) s.box(i * 0.116, -0.33, -0.591, 0.064, 0.117, 0.02, ink)
    s.cylinder(0, 0.617, 0, 0.022, 0.29, ink)
    s.ball(0, 0.769, 0, 0.102, 0.102, 0.102, scarlet)
  }
  if (k.fun === 3 || k.fun === 5) {
    for (const d of sides) {
      const x = 0.251 * d
      band(s, x, 0.028, -0.57, 0.196, 0.03, k.fun === 3 ? gold : ink).scale.y = 0.77
      if (k.fun === 3) s.ball(x, 0.026, -0.57, 0.205, 0.152, 0.057, ink)
      else {
        s.oval(0.139 * d, -0.188, -0.605, 0.209, 0.081, 0.091, ivory).rotation.z = -d * 0.27
        s.box(0.26 * d, 0.219, -0.53, 0.32, 0.073, 0.082, ivory, 0.03).rotation.z = d * 0.18
      }
    }
    s.box(0, 0.061, -0.591, 0.122, 0.043, 0.039, ink)
    if (k.fun === 5)
      for (let i = -3; i <= 3; i++)
        s.oval(
          0.095 * i,
          -0.393 + 0.029 * Math.abs(i),
          -0.486,
          0.118,
          0.332 - 0.052 * Math.abs(i),
          0.138,
          '#ebedec',
        )
  }
  if (k.fun === 7) {
    s.cylinder(0, 0.479, 0, 0.135, 0.2, gold, 0.342, 16)
    band(s, 0, 0.383, 0, 0.334, 0.042, orange).rotation.x = Math.PI / 2
    s.cylinder(0, 0.802, 0, 0.052, 0.578, '#efa355')
    s.ball(0, 1.092, 0, 0.082, 0.096, 0.082, gold)
  }
}
function costume(s: Plating, k: Kit, paint: string, trim: string) {
  if (
    k.suit === 1 ||
    k.suit === 2 ||
    k.suit === 3 ||
    k.suit === 4 ||
    k.suit === 6 ||
    k.suit === 8
  ) {
    for (const d of sides) {
      const metal = k.suit === 8 ? gold : trim
      for (let i = 0; i < 3; i++) {
        const row = s.box(
          d * (0.246 + i * 0.022),
          1.456 - i * 0.095,
          -0.287,
          0.309,
          0.068,
          0.071,
          i % 2 ? paint : metal,
          0.021,
        )
        row.rotation.set(0, -0.34 * d, d * (k.suit === 6 ? 0.06 : 0.54))
      }
      if (k.suit === 4)
        for (let i = 0; i < 4; i++)
          s.cylinder(
            d * (0.34 + 0.046 * i),
            1.676 - i * 0.047,
            0.016 + 0.073 * i,
            0.004,
            0.377 + 0.073 * i,
            i % 2 ? ivory : ice,
            0.098,
            5,
          ).rotation.z = -d * (0.52 + i * 0.124)
      if (k.suit === 6)
        for (let i = 0; i < 4; i++)
          s.box(
            d * (0.269 + i * 0.018),
            0.93 - i * 0.089,
            0,
            0.069,
            0.112,
            0.44,
            i % 2 ? scarlet : ink,
            0.018,
          ).rotation.z = 0.28 * d
      if (k.suit === 8)
        for (let i = 0; i < 4; i++)
          s.ball(d * (0.154 + i * 0.061), 1.582, 0.014, 0.134, 0.116, 0.269, ivory)
    }
    s.cylinder(0, 0.878, 0, 0.347, 0.102, trim, 0.34, 16).scale.z = 0.81
  }
  if (k.suit === 7) {
    s.box(0, 1.266, -0.326, 0.391, 0.369, 0.134, ivory, 0.04)
    s.box(0, 1.27, -0.409, 0.335, 0.288, 0.042, ink, 0.018)
    for (let i = 0; i < 3; i++)
      s.box(0.092 * (i - 1), 1.316, -0.44, 0.064, 0.058, 0.018, [ice, orange, gold][i])
    for (const d of sides) band(s, d * 0.246, 1.092, -0.198, 0.18, 0.038, ivory)
  }
  if (k.fun === 1) {
    s.oval(0, 1.148, 0.036, 0.513, 0.837, 0.435, '#ffcb13')
    for (const d of sides)
      s.oval(d * 0.329, 1.202, -0.209, 0.181, 0.71, 0.198, '#ffef64').rotation.z = -d * 0.191
  }
  if (k.fun === 2) {
    s.box(0, 1.231, 0, 0.867, 0.857, 0.832, '#cc8f50')
    s.box(0, 1.18, -0.422, 0.153, 0.8, 0.025, '#e7bd7a')
    s.box(0, 1.372, -0.45, 0.38, 0.19, 0.04, ink)
    for (let i = -1; i < 2; i++)
      s.ball(0.12 * i, 1.38, -0.47, 0.038, 0.038, 0.034, [scarlet, gold, ice][i + 1])
  }
  if (k.fun === 3) {
    s.plate(0, 1.2, 0, ink, [
      [-0.457, 0.308, 0.249],
      [0.26, 0.451, 0.352],
      [0.396, 0.308, 0.328],
    ])
    for (const d of sides)
      s.box(d * 0.117, 1.35, -0.352, 0.126, 0.461, 0.043, ivory, 0.018).rotation.z = d * 0.362
    s.box(0, 1.337, -0.398, 0.09, 0.43, 0.045, scarlet)
    s.box(0, 1.523, -0.409, 0.129, 0.111, 0.066, scarlet).rotation.z = 0.785
  }
  if (k.fun === 4) {
    band(s, 0, 0.878, 0, 0.488, 0.151, '#ffcf21').rotation.x = 1.57
    s.ball(0, 1.072, -0.506, 0.195, 0.197, 0.191, '#ffde28')
    s.ball(0, 1.06, -0.689, 0.133, 0.043, 0.107, orange)
    for (const d of sides) s.ball(0.081 * d, 1.114, -0.672, 0.023, 0.03, 0.021, ink)
  }
}
function backpack(s: Plating, k: Kit, paint: string, trim: string) {
  if (k.back === 1)
    for (const d of sides)
      for (let i = 0; i < 5; i++) {
        const feather = s.oval(
          d * (0.555 + 0.054 * i),
          1.334 + i * 0.109,
          0.556,
          0.509,
          0.108,
          0.061,
          i % 2 ? trim : ivory,
        )
        feather.rotation.z = d * (0.37 + 0.079 * i)
      }
  if (k.back === 2 || k.back === 5)
    for (const d of sides) {
      const x = 0.264 * d
      s.cylinder(x, 1.247, 0.623, 0.152, 0.642, k.back === 2 ? trim : ivory)
      s.ball(x, 1.57, 0.623, 0.151, 0.124, 0.151, paint)
      for (const y of [0.943, 1.463]) s.cylinder(x, y, 0.623, 0.169, 0.074, ink)
      s.cylinder(x, 0.878, 0.623, 0.127, 0.097, k.back === 2 ? ice : trim)
    }
  if (k.back === 3) {
    s.box(0, 1.07, 0.682, 0.389, 0.136, 0.293, ink)
    s.cylinder(0, 1.281, 0.69, 0.072, 0.336, gold)
    s.cylinder(0, 1.562, 0.69, 0.281, 0.365, gold, 0.13)
    for (const d of sides) band(s, 0.237 * d, 1.57, 0.688, 0.118, 0.031, gold)
  }
  if (k.back === 4) {
    s.oval(0, -0.117, 0, 0.141, 0.184, 0.117, paint)
    for (const d of sides) {
      s.ball(0.125 * d, 0.112, 0, 0.077, 0.081, 0.066, trim)
      s.ball(0.128 * d, 0.119, -0.039, 0.041, 0.045, 0.039, '#ed958a')
      s.ball(0.148 * d, -0.142, -0.087, 0.049, 0.048, 0.067, ivory)
    }
    s.ball(0, 0, 0, 0.18, 0.151, 0.17, '#e5a056')
    s.ball(0, 0.048, 0, 0.189, 0.136, 0.181, paint)
    s.oval(0, 0.031, -0.102, 0.179, 0.079, 0.114, ink)
    s.oval(0, 0.039, -0.14, 0.154, 0.054, 0.084, lenses[k.visor])
    for (const d of sides) s.ball(0.049 * d, -0.072, -0.145, 0.066, 0.048, 0.056, ivory)
    s.ball(0, -0.044, -0.19, 0.025, 0.02, 0.018, '#ee8980')
  }
}
function emblem(torso: T.Group, k: Kit, trim: string) {
  if (!k.crest || typeof document === 'undefined') return
  const c = canvas(128)
  c.translate(64, 64)
  const map = texture(c)
  const panel = new T.Mesh(
    new T.PlaneGeometry(0.246, 0.246),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  panel.rotation.y = Math.PI
  panel.position.set(
    0,
    1.359,
    k.fun === 1 || k.fun === 2 || k.suit === 7 ? -0.51 : k.fun === 3 ? -0.445 : -0.389,
  )
  torso.add(panel)
  let previous: string | undefined
  return (name: string) => {
    if (previous !== undefined && (k.crest !== 5 || previous === name)) return
    previous = name
    const words = name.trim().split(/\s+/u)
    const letter =
      (words.length > 1
        ? words.slice(0, 2).map((word) => Array.from(word)[0])
        : Array.from(words[0]).slice(0, 2)
      )
        .join('')
        .toUpperCase() || 'H'
    c.clearRect(-64, -64, 128, 128)
    c.beginPath()
    c.arc(0, 0, 57, 0, Math.PI * 2)
    c.fillStyle = ink
    c.fill()
    c.lineWidth = 7
    c.strokeStyle = trim
    c.stroke()
    c.fillStyle = k.crest === 6 ? gold : ivory
    if (k.crest === 3) {
      c.save()
      c.scale(46, 46)
      paw(c, ivory)
      c.restore()
    } else {
      c.font = '900 72px sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(['', '☠', 'ϟ', '', '★', letter, '☀'][k.crest], 0, 4, 91)
    }
    map.needsUpdate = true
  }
}
export function regalia(
  head: T.Group,
  torso: T.Group,
  detail: number,
  k: Kit,
  paint: string,
  trim: string,
) {
  const s = new Plating(detail, { [gold]: 'polished', [ink]: 'graphite' })
  headgear(s, k, trim)
  if (s.pieces.length > 0) s.armor(head).name = 'Headgear'
  if (k.helm === 5) {
    const dome = new T.Mesh(
      new T.SphereGeometry(0.672, 24, 16),
      new T.MeshStandardMaterial({
        color: '#b8eeff',
        transparent: true,
        opacity: 0.2,
        metalness: 0.16,
        roughness: 0.08,
        depthWrite: false,
      }),
    )
    head.add(dome)
  }
  const halo = k.fun === 6 ? pivot(head, 0, 0.74) : undefined
  if (halo) {
    band(s, 0, 0, 0, 0.492, 0.048, gold).rotation.x = 1.57
    s.lights(halo)
  }
  const flame = k.helm === 7 ? pivot(head, 0, 0.752) : undefined
  if (flame) {
    for (let i = 0; i < 12; i++)
      s.cylinder(
        Math.sin(i * 0.524) * 0.377,
        0.028,
        Math.cos(i * 0.524) * 0.377,
        0.005,
        0.22 + 0.15 * (i % 2),
        i % 2 ? orange : gold,
        0.088,
        6,
      )
    s.lights(flame)
  }
  costume(s, k, paint, trim)
  if (s.pieces.length > 0) s.armor(torso).name = 'Costume'
  const pack = k.back ? pivot(torso) : undefined
  if (pack) {
    backpack(s, k, paint, trim)
    s.armor(pack).name = 'Accessory'
    if (k.back === 4) pack.position.set(-0.516, 1.822, 0.095)
  }
  const crest = emblem(torso, k, trim)
  const glow = k.finish === 5 || k.finish === 6 ? pivot(torso) : undefined
  if (glow) {
    for (const d of sides)
      for (let i = 0; i < 4; i++)
        s.box(
          d * (0.225 + i * 0.029),
          1.182 + i * 0.116,
          -0.324,
          0.099,
          0.034,
          0.04,
          k.finish === 5 ? ice : gold,
        ).rotation.z = d * 0.43
    s.lights(glow)
  }
  return (t: number, ride: boolean, dead: number, name: string) => {
    crest?.(name)
    if (halo) {
      halo.rotation.z = dead ? 1.3 : 0.105 * Math.sin(t * 2)
      halo.position.set(dead ? 0.74 : 0, dead ? -0.15 : 0.74 + 0.047 * Math.sin(t * 3), 0)
    }
    if (flame) {
      flame.scale.y = 1 + 0.25 * Math.sin(t * 15)
      flame.rotation.y = t * 0.81
    }
    if (glow) glow.position.y = 0.044 * Math.sin(t * 5)
    if (pack) {
      pack.visible = !ride || k.back === 4
      if (k.back === 4) {
        pack.rotation.set(0.052 * Math.sin(t * 6), 0.37 * Math.sin(t * 2.7), 0.12 * Math.sin(t * 4))
        pack.position.y = 1.805 + 0.018 * Math.sin(t * 5)
      } else if (k.back === 1) pack.rotation.x = 0.114 * Math.sin(t * 4)
    }
  }
}
