import * as T from 'three'
import { Prop, both, black, graphite, steel, copper, ice } from './prop'

// A swept, faceted shard with an animated filament suspended inside the facets.
export function nova(s: Prop) {
  const pink = '#ff75de'
  s.cylinder(0, -0.17, 0, 0.074, 0.58, black, 0.069)
  for (let i = 0; i < 8; i++)
    s.cylinder(0, -0.409 + i * 0.062, 0, 0.078, 0.043, graphite, 0.081, 10)
  s.cylinder(0, -0.473, 0, 0.104, 0.09, copper, 0.074, 8)
  s.plate(0, 0, 0, graphite, [
    [0.016, 0.087, 0.089],
    [0.109, 0.173, 0.108],
    [0.212, 0.163, 0.092],
    [0.297, 0.113, 0.066],
  ])
  for (const k of both) {
    const tilt = k === 1 ? -0.61 : 0.94
    s.plate(0.05 * k, 0.086, 0, black, [
      [0, 0.087, 0.087],
      [0.163, 0.098, 0.095],
      [0.407, 0.044, 0.058],
      [0.509, 0.019, 0.016],
    ]).rotation.z = tilt
    s.plate(0.055 * k, 0.091, 0.028, ice, [
      [0.035, 0.059, 0.089],
      [0.17, 0.071, 0.085],
      [0.337, 0.039, 0.058],
      [0.501, 0.009, 0.011],
    ]).rotation.z = tilt
    for (const [color, y, w, h, z] of [
      [black, 0.202, 0.064, 0.276, 0.119],
      [copper, 0.196, 0.034, 0.227, 0.127],
    ] as const) {
      s.box(
        k * 0.055 - y * Math.sin(tilt),
        0.091 + y * Math.cos(tilt),
        z,
        w,
        h,
        0.014,
        color,
        0.005,
      ).rotation.z = tilt
    }
    for (let j = 0; j < 3; j++) {
      const t = 0.152 + j * 0.048
      s.light.box(
        k * 0.055 - t * Math.sin(tilt),
        0.091 + t * Math.cos(tilt),
        0.137,
        0.016,
        0.029,
        0.006,
        pink,
      ).rotation.z = tilt
    }
    s.stud(k * 0.055 - 0.314 * Math.sin(tilt), 0.091 + 0.314 * Math.cos(tilt), 0.124, 0.016, 'back')
    s.stud(0.131 * k, 0.139, 0.109, 0.013, 'back')
  }
  for (const [z, r, c] of [
    [0.102, 0.109, black],
    [0.12, 0.096, copper],
    [0.136, 0.081, steel],
    [0.151, 0.072, black],
  ] as const)
    s.band(c, 0, 0.161, z, r, 0.034, r, 8)
  s.band('#6a227c', 0, 0.161, 0.172, 0.051, 0.016, 0.047, 8)
  s.light.ball(0, 0.161, 0.186, 0.033, 0.033, 0.013, pink, 16)
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * Math.PI * 2
    s.box(
      0.079 * Math.sin(a),
      0.161 + 0.079 * Math.cos(a),
      0.161,
      0.013,
      0.012,
      0.007,
      copper,
    ).rotation.z = -a
  }
  for (let i = 0; i < 3; i++)
    s.light.box(0, 0.256 + i * 0.025, 0.103 - i * 0.007, 0.115 - 0.022 * i, 0.01, 0.014, pink)
  const verts: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const rows = [
    [0.213, 0.037, 0],
    [0.354, 0.113, -0.016],
    [0.532, 0.139, -0.043],
    [0.847, 0.133, -0.049],
    [1.271, 0.105, -0.027],
    [1.626, 0.059, 0.032],
    [1.904, 0.001, 0.137],
  ]
  const sides = [
    [-1, 0],
    [-0.69, 0.67],
    [-0.17, 1],
    [0.57, 0.72],
    [1, 0],
    [0.57, -0.72],
    [-0.17, -1],
    [-0.69, -0.67],
  ]
  rows.forEach(([y, w, x], i) => {
    sides.forEach(([u, d], j) => {
      verts.push(x + w * u, y, w * d * 0.422)
      uv.push(u, (y - 0.213) / 1.691)
      if (!i) return
      const a = i * 8 + j,
        b = i * 8 + ((j + 1) % 8)
      indices.push(a - 8, b - 8, a, b - 8, b, a)
    })
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  g.dispose()
  const phase = { value: 0 },
    flash = { value: 0 }
  const crystal = new T.Mesh(
    flat,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { phase, flash },
      vertexShader: `varying vec2 p; varying float glint;
   void main(){
     p=uv;vec4 eye=modelViewMatrix*vec4(position,1.);
     glint=dot(normalize(normalMatrix*normal),normalize(-eye.xyz));
     gl_Position=projectionMatrix*eye;
   }`,
      fragmentShader: `varying vec2 p; varying float glint;
   uniform float phase,flash;
   void main(){
     float x=p.x,y=p.y;
     float f=sin(y*35.-phase*4.)*.044+sin(y*13.+phase*2.)*.098;
     float arc=exp(-40.*abs(x+.16+f));
     float core=exp(-7.*abs(x+.15));
     float edge=smoothstep(.82,.99,abs(x));
     float crest=pow(.5+.5*cos(y*18.-phase*5.),7.);
     float facet=abs(glint);
     vec3 metal=mix(vec3(.013,.005,.066),vec3(.35,.008,.156),facet*facet);
     float vein=abs(fract(x*4.+sin(y*11.+phase*1.7)+sin(y*18.-phase)*.31)-.5);
     metal+=vec3(.26,.021,.43)*pow(1.-vein,14.)*.57;
     metal*=.53+.47*smoothstep(-.19,-.15,x);
     metal+=vec3(.077,.035,.23)*step(.57,x);
     metal+=vec3(.1,.02,.28)*step(x,-.69);
     metal+=vec3(.72,.15,.86)*exp(-160.*abs(x+.16));
     metal+=vec3(.54,.18,.94)*(.012+crest*.14+flash*.57)+vec3(1.,.51,.91)*(.41*core+arc);
     metal+=mix(vec3(.46,.79,1.),vec3(1.,.53,.81),step(0.,x))*edge*1.6;
     gl_FragColor=vec4(metal,1.);
     #include <colorspace_fragment>
   }`,
    }),
  )
  s.group.add(crystal)
  if (s.hero) {
    // A narrow light spill follows the same curved profile as the crystal.
    const haze = flat.clone()
    const p = haze.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + haze.attributes.uv.getX(i) * 0.08)
    s.group.add(
      new T.Mesh(
        haze,
        new T.ShaderMaterial({
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
          vertexShader: `varying vec2 p;
     void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 p;
     void main(){gl_FragColor=vec4(.8,.21,1.,.14*(1.-smoothstep(.48,1.,abs(p.x)))*sin(3.14159*p.y));}`,
        }),
      ),
    )
  }
  s.motion((time, kick) => {
    phase.value = time
    flash.value = Math.abs(kick)
  })
}
