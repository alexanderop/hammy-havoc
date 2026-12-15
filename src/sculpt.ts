import { isMesh } from './mesh'
import * as T from 'three'
import { Shapes } from './shapes'

export type XYZ = [number, number, number]
export const ink = '#392032',
  navy = '#252440'

// Studio key, cool bounce, warm rim and a narrow ink edge in view space.
// Character colours stay readable on the sunlit arenas and the night map.
export function finishMaterial(gloss: number, face?: T.CanvasTexture) {
  return new T.ShaderMaterial({
    uniforms: { gloss: { value: gloss }, paint: { value: face }, blink: { value: 1 } },
    defines: face ? { FACE: 1 } : {},
    vertexColors: !face,
    vertexShader: `
    varying vec3 n;
    varying vec3 base;
    varying vec2 coord;
    varying vec3 eye;
    void main(){
      n=normalMatrix*normal;
      #ifdef FACE
        coord=uv;
      #else
        base=color;
      #endif
      vec4 p=modelViewMatrix*vec4(position,1.);
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 n;
    varying vec3 base;
    varying vec2 coord;
    varying vec3 eye;
    uniform sampler2D paint;
    uniform float blink;
    uniform float gloss;
    void main(){
      vec3 normal=normalize(n);
      vec3 col=base;
      #ifdef FACE
        col=texture2D(paint,coord).rgb;
        vec2 st=vec2((abs(coord.x-.5)-.137)/.155+.5,(coord.y-.422)/(.211*blink)+.5);
        if(st.x>0. && st.x<1. && st.y>0. && st.y<1.){
          vec4 iris=texture2D(paint,vec2(st.x*.25,.75+.25*st.y));
          col=mix(col,iris.rgb,iris.a);
        }
      #endif
      vec3 v=normalize(eye);
      vec3 key=normalize(vec3(-.57,.79,.64));
      float diffuse=dot(normal,key);
      float facing=max(0.,dot(normal,v));
      float rim=1.-facing;
      float shade=smoothstep(-.255,.56,diffuse);
      vec3 light=mix(vec3(.395,.26,.38),vec3(1.05,1.,.945),shade);
      light+=.17*max(0.,normal.y)+vec3(.17,.115,.115)*max(0.,-normal.y);
      vec3 rgb=col*light;
      vec3 halfDir=normalize(v+key);
      float spec=max(0.,dot(normal,halfDir));
      rgb+=gloss*(.115*pow(spec,12.)+.45*pow(spec,86.)+.36*smoothstep(.994,.999,spec))*vec3(1.,.87,.63);
      float sun=smoothstep(.25,.97,dot(normal,normalize(vec3(-.79,.65,-.22))));
      rgb+=pow(rim,2.)*(vec3(1.4,.85,.39)*sun+vec3(.1,.17,.28)*max(0.,normal.x));
      rgb*=.52+.48*smoothstep(.015,.25,facing);
      #ifdef FACE
        rgb=mix(rgb,col,.48);
        rgb*=.72+.28*smoothstep(0.,.19,facing);
      #endif
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`,
  })
}
export class Sculpt extends Shapes {
  constructor(readonly detail: number) {
    super()
  }
  override ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    count = 16,
  ) {
    return super.ball(x, y, z, w, h, d, c, Math.max(7, Math.round(count * this.detail)))
  }
  // Bend a solid into the pear-shaped hood, padded clothing or tapered accessories.
  oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    taper = 0.13,
    segments = 32,
  ) {
    segments = Math.max(9, Math.ceil(segments * this.detail))
    const g = new T.SphereGeometry(1, segments, Math.ceil(segments * 0.75))
    const pos = g.attributes['position']
    for (let i = 0; i < pos.count; i++) {
      const k = 1 - taper * pos.getY(i)
      pos.setXYZ(i, pos.getX(i) * k * w, pos.getY(i) * h, pos.getZ(i) * d * k)
    }
    g.computeVertexNormals()
    return this.piece(g, x, y, z, c)
  }
  stroke(path: XYZ[], width: number, c: string, end = width, closed = false) {
    const curve = new T.CatmullRomCurve3(
      path.map((p) => new T.Vector3(...p)),
      closed,
    )
    const steps = Math.max(4, Math.ceil(Math.max(8, path.length * 2) * this.detail))
    const sides = Math.max(5, Math.round(8 * this.detail))
    const g = new T.TubeGeometry(curve, steps, width, sides, closed)
    if (end !== width) {
      const pos = g.attributes['position']
      for (let i = 0; i <= steps; i++) {
        const center = curve.getPointAt(i / steps)
        const k = 1 + ((end / width - 1) * i) / steps
        for (let n = 0; n <= sides; n++) {
          const j = i * (sides + 1) + n
          pos.setXYZ(
            j,
            center.x + (pos.getX(j) - center.x) * k,
            center.y + (pos.getY(j) - center.y) * k,
            center.z + (pos.getZ(j) - center.z) * k,
          )
        }
      }
      g.computeVertexNormals()
    }
    return this.piece(g, 0, 0, 0, c)
  }
  bake(parent: T.Object3D, gloss = 0.48) {
    const baked = super.finish(parent)
    parent.remove(baked)
    baked.material.dispose()
    const mesh = new T.Mesh(baked.geometry, finishMaterial(gloss))
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
}
export function pivot(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function disposeMaterial(material: T.Material) {
  if ('map' in material && material.map instanceof T.Texture) material.map.dispose()
  if (material instanceof T.ShaderMaterial) {
    const paint: unknown = material.uniforms['paint']?.value
    if (paint instanceof T.Texture) paint.dispose()
  }
  material.dispose()
}

export function dispose(obj: T.Object3D) {
  obj.traverse((child) => {
    if (isMesh(child)) {
      const { geometry, material } = child
      if (child instanceof T.InstancedMesh) child.dispose()
      geometry.dispose()
      if (Array.isArray(material)) {
        for (const part of material) disposeMaterial(part)
      } else disposeMaterial(material)
    }
    if (child instanceof T.DirectionalLight) child.shadow.dispose()
  })
}
