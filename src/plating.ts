import { lenses } from './wardrobe'
import * as T from 'three'
import type { Palette } from './materials'
import { Sculpt } from './sculpt'

// Horizontal sections of a chamfered plate. Width and depth are half-extents.
type Section = [y: number, width: number, depth: number, centerZ?: number]
export class Plating extends Sculpt {
  constructor(
    detail: number,
    readonly palette: Palette = {},
  ) {
    super(detail)
  }

  plate(x: number, y: number, z: number, color: string, rows: Section[], cut = 0.31) {
    const verts: number[] = [],
      indices: number[] = []
    // Roll the exposed top and bottom edges into a narrow metal highlight.
    const bevel = (end: Section, next: Section): Section => {
      const [y, w, d, z = 0] = end
      const r = Math.min(0.012, w * 0.14, d * 0.14, Math.abs(y - next[0]) * 0.25)
      return [y + Math.sign(next[0] - y) * r, w + r * 0.65, d + r * 0.65, z]
    }
    const lastRow = rows.length - 1
    const profile = [
      rows[0],
      bevel(rows[0], rows[1]),
      ...rows.slice(1, -1),
      bevel(rows[lastRow], rows[lastRow - 1]),
      rows[lastRow],
    ]
    for (const [h, w, d, offset = 0] of profile) {
      const a = w * (1 - cut),
        b = d * (1 - cut)
      for (const [u, v] of [
        [-a, d],
        [a, d],
        [w, b],
        [w, -b],
        [a, -d],
        [-a, -d],
        [-w, -b],
        [-w, b],
      ])
        verts.push(u, h, v + offset)
    }
    const last = 8 * (profile.length - 1)
    for (let i = 0; i < last; i++) {
      const j = i % 8 === 7 ? i - 7 : i + 1
      indices.push(i, j, i + 8, j, j + 8, i + 8)
    }
    for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    shape.setIndex(indices)
    const flat = shape.toNonIndexed()
    flat.computeVertexNormals()
    return this.piece(flat, x, y, z, color)
  }

  // Baked vertex colours keep each articulated section to one draw call.
  armor(parent: T.Object3D) {
    const mesh = this.pbr(parent, this.palette)
    const surface = mesh.material.onBeforeCompile.bind(mesh.material)
    mesh.material.onBeforeCompile = (shader, renderer) => {
      surface(shader, renderer)
      shader.vertexShader =
        'varying vec3 local;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n local=position;',
        )
      shader.fragmentShader =
        'varying vec3 local;\n' +
        shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `
        vec3 q=fract(floor(local*vec3(248.,550.,248.))*.1031);
        q+=dot(q,q.yzx+33.33);
        float grain=fract((q.x+q.y)*q.z)-.5;
        roughnessFactor+=grain*.10;
        vec3 base=diffuseColor.rgb;
        diffuseColor.rgb*=1.+grain*.13;
        if(base.b>.78&&base.g>.8&&base.r<.38)totalEmissiveRadiance+=base;
        #include <lights_physical_fragment>
      `,
        )
    }
    return mesh
  }
}

// A curved wraparound lens. The reflected skyline and light cards move across
// the visor with the viewer, even in the transparent locker scene.
export function visor(parent: T.Group, sealed = false, style = 0) {
  const shape = new T.PlaneGeometry(1, 1, 40, 14)
  const pos = shape.attributes['position']
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2,
      v = pos.getY(i) * 2
    const a = 1.22 * u * (1 - 0.09 * v * v)
    const bottom = sealed
      ? -0.158 + 0.14 * u * u + 0.032 * Math.exp(-u * u * 60)
      : -0.104 + 0.082 * Math.pow(u, 4) + 0.04 * Math.exp(-u * u * 50)
    const top = sealed ? 0.187 - 0.043 * u * u : 0.184 - 0.064 * u * u
    pos.setXYZ(
      i,
      (sealed ? 0.511 : 0.532) * Math.sin(a),
      bottom + (top - bottom) * (0.5 + 0.5 * v),
      -0.074 - 0.509 * Math.cos(a) + (sealed ? 0.023 : 0.045) * v * v,
    )
    // Keep the reflection continuous across the angular jaw cutout.
    if (sealed) {
      const tilt = v * 0.315
      shape.attributes['normal'].setXYZ(
        i,
        Math.sin(a) * Math.cos(tilt),
        Math.sin(tilt),
        -Math.cos(a) * Math.cos(tilt),
      )
    }
  }
  // Facing the pilot's local forward direction (-Z).
  const idx = shape.index!
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i)
    idx.setX(i, idx.getX(i + 1))
    idx.setX(i + 1, a)
  }
  if (!sealed) shape.computeVertexNormals()
  const glass = new T.Mesh(
    shape,
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(lenses[style]) }, style: { value: style } },
      vertexShader: `
      varying vec3 n,v; varying vec2 st;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        v=-eye.xyz; n=normalMatrix*normal; st=uv;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `uniform vec3 tint;uniform float style;
      varying vec3 n,v; varying vec2 st;
      void main(){
        vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
        float horizon=R.y+.09+.045*sin(R.x*16.)+.016*sin(R.x*37.);
        vec3 sea=mix(vec3(.115,.019,.012),vec3(.84,.24,.013),smoothstep(-.56,.04,horizon));
        vec3 sky=mix(vec3(1.65,.85,.132),vec3(.65,.12,.012),smoothstep(.02,.58,horizon));
        vec3 col=mix(sea,sky,smoothstep(-.02,.025,horizon));
        float sun=max(0.,dot(R,normalize(vec3(-.48,.29,.88))));
        col+=vec3(1.6,1.22,.84)*(pow(sun,28.)+.8*pow(sun,230.));
        col+=vec3(.92,.44,.08)*smoothstep(.85,1.,abs(R.x));
        col+=vec3(1.,.91,.54)*.64*smoothstep(.945,.99,sin(R.x*9.+R.y*4.))*smoothstep(.15,.43,R.y);
        vec2 rim=min(st,1.-st);
        col*=.22+.78*smoothstep(0.,.095,min(rim.y,rim.x*2.7));
        col+=vec3(.98,.59,.19)*.66*(1.-smoothstep(.0,.012,abs(st.y-.087)))*smoothstep(.02,.08,rim.x);
        if(style>0.){
          vec3 hue=style==3. ? .55+.45*cos(vec3(0.,2.1,4.2)+st.x*6.+R.x*1.6) : tint;
          col=hue*(.09+col.r*.98)+vec3(pow(sun,28.));
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  parent.add(glass)
}
