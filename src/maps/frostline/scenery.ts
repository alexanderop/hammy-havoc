import { seracs } from './cliffs'
import { power } from './power'
import { machinery } from './machinery'
import { capacitor, station } from './station'
import { cloudBank, deckPlates, icicles } from './glacier'
import { auroraEngine } from './engine'
import * as T from 'three'
import type { Block, State } from '../../arena'
import { Shapes } from '../../shapes'
import { randomSequence } from '../../surface'

const frame = '#233249',
  alloy = '#556a81',
  plate = '#8294a5',
  frost = '#d7e9f2'
const blue = '#63efff',
  amber = '#ffae57'
const sides = [-1, 1]
const beacon = (z: number) => (z > 0 ? amber : blue)

// The collision volumes extend down past the fall limit. Taper the pylons
// below the playable ledges so they disappear into the cloud bank.
function foundations(s: Shapes, lights: Shapes) {
  const rand = randomSequence(732)
  for (const [x, z, r] of [
    [0, 0, 5],
    [0, 23, 5],
    [0, -23, 5],
    [18, 0, 4],
    [-18, 0, 4],
  ]) {
    s.cylinder(x, -5, z, r, 9, alloy, r * 0.68, 8)
    s.cylinder(x, -16, z, r * 0.67, 15, frame, r * 0.26, 8)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      const length = 8 + rand() * 16
      const dx = Math.cos(a),
        dz = Math.sin(a)
      s.box(x + r * dx, -length / 2 - 0.65, z + r * dz, 0.94, length, 1.3, frame).rotation.y = -a
      lights.box(x + (r + 0.49) * dx, -3, z + (r + 0.49) * dz, 0.06, 2.4, 0.15, blue).rotation.y =
        -a
    }
  }
  for (const k of sides) {
    // Suspended power lines and needle arrays outside the arena boundary.
    for (const offset of [0, 0.5]) {
      const cable = new T.CatmullRomCurve3([
        new T.Vector3(21.4 * k, 13 + offset, 0),
        new T.Vector3(24 * k, 8 + offset, -9 * k),
        new T.Vector3(20 * k, 15 + offset, -19 * k),
      ])
      s.piece(new T.TubeGeometry(cable, 24, 0.059, 5, false), 0, 0, 0, frame)
    }
    for (const [x, y, z] of [
      [21.4, 14.5, 2],
      [20, 16.3, -19],
      [6, 10.6, 19],
    ]) {
      for (let j = 0; j < 3; j++) {
        const h = (j === 0 ? 5 : 2) + rand() * 2
        const at = k * (z + j * 0.32)
        s.cylinder(x * k, y + h / 2, at, 0.042, h, frame, 0.11, 6)
        lights.ball(x * k, y + h, at, 0.073, 0.1, 0.073, beacon(at), 6)
      }
    }
  }
}

function slab(s: Shapes, l: Shapes, b: Block) {
  const { x, z, w, h, d, kind } = b
  const step = kind === 'step'
  const low = kind === 'hull' ? -1.32 : (b.bottom ?? -0.35)
  const cap = step ? 0.09 : 0.16
  s.box(x, (h + low - cap) / 2, z, w - 0.016, h - low - cap, d - 0.016, frame)
  s.box(x, h - cap / 2, z, w - 0.024, cap, d - 0.024, step ? plate : '#44556f')
  if (step) {
    if (w > d) l.box(x, h - 0.16, z + (Math.sign(x) * d) / 2, w * 0.68, 0.03, 0.025, blue)
    else l.box(x + (Math.sign(x) * w) / 2, h - 0.16, z, 0.025, 0.03, d * 0.68, blue)
    return
  }
  const along = d > w
  const length = along ? d : w,
    width = along ? w : d
  const rail = (
    cross: number,
    y: number,
    alongAxis: number,
    a: number,
    height: number,
    b: number,
    color: string,
    lit = false,
  ) =>
    (lit ? l : s).box(
      x + (along ? cross : alongAxis),
      y,
      z + (along ? alongAxis : cross),
      along ? a : b,
      height,
      along ? b : a,
      color,
    )
  const narrow = width <= 4.6 && length > 5
  const count = Math.ceil(length / 2)
  for (let i = 0; i < count; i++) {
    const at = length * ((i + 0.5) / count - 0.5)
    if (!narrow) continue
    for (const k of sides) {
      rail(k * (width / 2 - 0.23), h + 0.018, at, 0.23, 0.036, length / count - 0.05, frame)
      rail(
        k * (width / 2 - 0.23),
        h + 0.041,
        at,
        0.066,
        0.015,
        length / count - 0.25,
        kind === 'hull' ? amber : blue,
        true,
      )
      rail(k * (width / 2 - 0.05), h - 0.33, at, 0.14, 0.12, length / count - 0.1, alloy)
    }
  }
  if (kind === 'hull') {
    s.box(x, -1.45, z, w * 0.94, 0.27, d * 0.94, alloy)
    s.box(x, -1.8, z, w * 0.87, 0.46, d * 0.87, frame)
  }
}

function wall(s: Shapes, l: Shapes, b: Block, insets: ReturnType<typeof machinery>) {
  const { x, z, w, h, d, bottom = 0 } = b
  const size = h - bottom
  const wide = w > d
  const len = wide ? w : d
  const thick = wide ? d : w
  const tower = b.kind === 'station' || b.kind === 'tower'
  const tint = tower ? beacon(z || x) : blue
  s.box(x, bottom + size / 2, z, w, size, d, frame, b.kind === 'screen' ? 0.07 : 0)
  const panels = Math.ceil(len / 2.6)
  for (const side of sides) {
    const panel = (
      a: number,
      y: number,
      offset: number,
      width: number,
      height: number,
      depth: number,
      color: string,
      lit = false,
    ) => {
      const face = side * (thick / 2 + offset)
      return (lit ? l : s).box(
        x + (wide ? a : face),
        bottom + y,
        z + (wide ? face : a),
        wide ? width : depth,
        height,
        wide ? depth : width,
        color,
      )
    }
    for (let j = 0; j < panels; j++) {
      const a = len * ((j + 0.5) / panels - 0.5),
        span = len / panels
      panel(a, size * 0.5, 0, span - 0.075, size - 0.29, 0.06, tower ? plate : alloy)
      if (size < 1.6) {
        if (b.kind === 'screen') {
          panel(a, 0.49, 0.035, span - 0.21, 0.55, 0.033, frame)
          for (const k of sides)
            panel(a + k * (span * 0.5 - 0.25), 0.5, 0.06, 0.085, 0.41, 0.035, amber, true)
          for (let t = -1; t <= 1; t++)
            panel(a, 0.49 + t * 0.14, 0.06, span - 0.85, 0.065, 0.044, plate)
        }
        continue
      }
      panel(a, size * 0.46, 0.033, span - 0.26, size * 0.62, 0.026, frame)
      panel(a, size * 0.46, 0.053, span - 0.32, size * 0.62 - 0.09, 0.02, tower ? alloy : '#425970')
      panel(a, size * 0.83, 0.04, span * 0.7, 0.135, 0.04, frame)
      panel(a, size * 0.83, 0.066, span * 0.5, 0.056, 0.02, tint, true)
      insets.panel(b, side, j, panels)
      if (tower) {
        panel(a, size * 0.52, 0.085, span * 0.29, size * 0.76, 0.12, frame)
        panel(a, size * 0.57, 0.15, 0.095, size * 0.5, 0.018, tint, true)
      }
    }
  }
  if (b.kind === 'screen' && !wide && bottom > 0 && size > 2) capacitor(s, l, x, bottom, z, d)
  else if (b.kind === 'screen' && !wide && size > 2) {
    for (const k of sides) {
      const end = z + (k * d) / 2
      s.box(x, bottom + size / 2, end, w - 0.22, size - 0.23, 0.12, alloy, 0.05)
      s.box(x, bottom + size / 2, end + k * 0.07, w * 0.51, size - 0.4, 0.1, frame)
      for (const side of sides) {
        l.box(x + 0.34 * side, bottom + size / 2, end + k * 0.13, 0.035, size - 0.67, 0.025, blue)
        for (const y of [1.32, 1.7])
          l.box(x + 0.135 * side, bottom + y, end + k * 0.13, 0.37, 0.075, 0.026, blue).rotation.z =
            side * 0.65
      }
    }
  }
  s.box(x, h - 0.055, z, w + 0.035, 0.12, d + 0.035, frost)
}

function corridors(s: Shapes, l: Shapes) {
  for (const k of sides) {
    // Paired girders carry the cantilevered flights between the towers.
    for (const side of sides) {
      s.box(k * (16.6 + side * 1.52), 6.02, -10.59 * k, 0.31, 0.41, 10.05, alloy).rotation.x =
        k * Math.atan(0.24 / 0.54)
      s.box(-10.6 * k, 6.02, (20 + side * 1.52) * k, 7.88, 0.41, 0.31, alloy).rotation.z =
        -k * Math.atan(0.24 / 0.4)
      s.box(k * (16.6 + side * 1.52), 1.69, 10.59 * k, 0.31, 0.41, 10.05, alloy).rotation.x =
        k * Math.atan(0.24 / 0.54)
    }
    const x = -5.1 * k
    for (let i = 0; i < 5; i++) {
      const z = (6.3 + 2.85 * i) * k
      s.box(x, 3.55, z, 3.16, 0.41, 0.26, frame)
      l.box(x, 3.33, z, 1.48, 0.038, 0.12, amber)
      for (const side of sides) {
        s.box(x + side * 1.41, 1.72, z, 0.19, 3.43, 0.25, frame)
        s.box(x + side * 1.13, 3.1, z, 0.23, 1.12, 0.27, alloy).rotation.z = -side * 0.78
        l.box(x + side * 1.303, 0.57, z, 0.038, 0.84, 0.09, amber)
      }
    }
    for (const side of sides) {
      l.box(x + 1.18 * side, 0.026, k * 12, 0.054, 0.024, 11.9, amber)
      s.cylinder(x + side * 0.88, 3.54, k * 12, 0.105, 11.95, alloy, 0.105, 8).rotation.x =
        Math.PI / 2
    }
    for (const z of [-3.6, 0, 3.6]) {
      s.box(17.65 * k, 7.88, z, 5.9, 0.28, 0.52, frame)
      l.box(17.65 * k, 7.73, z, 3, 0.04, 0.14, blue)
    }
    // Bands visible from the opposite base distinguish the ends in a turn.
    for (const y of [4.94, 5.24, 5.54])
      l.box(-3.35 * k, y, 17.91 * k, 1.85, 0.115, 0.045, beacon(k))
  }
}

export function frostlineScenery(scene: T.Scene, blocks: Block[]) {
  const s = new Shapes(),
    lights = new Shapes()
  const energize = power(scene, s, lights, blocks)
  const insets = machinery(scene, s, lights)
  const spin = auroraEngine(scene)
  const mist = cloudBank(scene)
  const metal = deckPlates(scene, blocks)
  icicles(s)
  station(scene, s, lights)
  seracs(scene)
  foundations(s, lights)
  corridors(s, lights)
  for (const b of blocks) {
    if (b.launch) continue
    if (
      b.kind === 'hull' ||
      b.kind === 'walkway' ||
      b.kind === 'bridge' ||
      b.kind === 'step' ||
      b.kind === 'hatch' ||
      b.kind === 'canopy'
    )
      slab(s, lights, b)
    else wall(s, lights, b, insets)
  }
  insets.finish()
  const structure = s.finish(scene)
  // Draw the inset plates first so the covered caps underneath them fail
  // the depth test before running the more expensive weathering shader.
  structure.renderOrder = 1
  // Project the alloy onto the broad side of each wall panel.
  const geometry = structure.geometry
  const positions = geometry.getAttribute('position'),
    normals = geometry.getAttribute('normal')
  const uv = new T.BufferAttribute(new Float32Array(positions.count * 2), 2)
  for (let i = 0; i < positions.count; i++) {
    const u = Math.abs(normals.getX(i)) > 0.5 ? positions.getZ(i) : positions.getX(i)
    uv.setXY(i, u * 0.34, positions.getY(i) * 0.27)
  }
  geometry.setAttribute('uv', uv)
  structure.material.map = metal
  // World-space grain across merged panels. Snow collects on exposed upward
  // faces and the service galleries borrow warm light from their ceiling ribs.
  structure.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec3 titanium=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=.53+titanium*1.12;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
      vec3 q=fract(floor(p*34.)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      float grain=fract((q.x+q.y)*q.z);
      float drift=sin(p.x*1.7+sin(p.z*1.3)+sin(p.z*2.8+p.x))+sin(p.z*3.+p.x*.73);
      float snow=smoothstep(.35,2.5,drift+grain)*smoothstep(3.9,4.3,p.y)*max(0.,n.y);
      outgoingLight*=.83+.24*grain;
      outgoingLight+=vec3(.155,.19,.23)*snow;
      float hall=1.-smoothstep(1.6,2.,abs(p.x+sign(p.z)*5.1));
      hall*=step(6.,abs(p.z))*step(abs(p.z),18.)*step(p.y,3.8)*step(0.,p.y);
      float lamp=abs(fract((abs(p.z)-6.3)/2.85+.5)-.5);
      outgoingLight*=1.-hall*.52;
      float base=abs(fract((p.y+.04)/4.32)-.5);
      outgoingLight*=1.-.4*smoothstep(.38,.51,base)*(1.-abs(n.y));
      float vault=1.-smoothstep(4.6,6.,max(abs(p.x),abs(p.z)));
      outgoingLight+=vec3(.02,.18,.28)*vault*step(p.y,3.8)*exp(-abs(p.y-2.9)*1.5);
      outgoingLight+=vec3(.017,.28,.46)*exp(-length(vec3(p.x+sign(p.z)*5.35,p.y,abs(p.z)-25.5))*.65);
      outgoingLight+=vec3(.76,.198,.019)*hall*(.016+.57*exp(-lamp*10.))*(.22+.48*abs(p.y-1.6));
      outgoingLight+=vec3(.013,.18,.24)*hall*exp(-abs(p.y-1.16)*3.)*step(abs(p.x),4.6);
      outgoingLight=mix(outgoingLight,vec3(.38,.4,.68),1.-smoothstep(-15.,-.8,p.y));
      #include <opaque_fragment>`,
      )
  }
  lights.lights(scene)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  return (time: number, state?: State) => {
    const t = motion ? time : 0
    energize(t, state)
    spin(t)
    mist(t)
  }
}
