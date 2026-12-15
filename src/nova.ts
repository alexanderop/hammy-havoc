import * as T from 'three'
import { gear } from './equipment'
import { Prop, both, black, graphite, steel, copper, ice } from './prop'

// The Nova guard carries a floating, split aurora with a hollow crest.
export function nova(s: Prop) {
  const light = '#92f7ff'
  const guardAngle = (side: number) => (side === 1 ? -0.57 : 0.69)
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
    const tilt = guardAngle(k)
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
    for (let j = 0; j < 4; j++) {
      const t = 0.11 + j * 0.058
      // Copper light channels on the inside face of each ivory fin.
      const x = k * 0.055 - t * Math.sin(tilt) - k * 0.052
      const y = 0.091 + t * Math.cos(tilt) - 0.025
      s.box(x, y, 0.078, 0.018, 0.041, 0.017, j === 0 ? copper : steel, 0.003).rotation.z = tilt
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
  s.light.ball(0, 0.161, 0.186, 0.033, 0.033, 0.013, light, 16)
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
    s.light.box(0, 0.256 + i * 0.025, 0.103 - i * 0.007, 0.115 - 0.022 * i, 0.01, 0.014, light)
  // Each tick belongs to the guard, so remaining charge is legible even as
  // the blade banks away from the camera.
  const sockets = new T.Group()
  sockets.name = 'Nova charge'
  const jewel = new T.BoxGeometry(0.042, 0.023, 0.012)
  const lit = new T.MeshBasicMaterial({ color: light })
  for (let i = 0; i < gear.sword.size; i++) {
    const k = i % 2 ? 1 : -1
    const pip = new T.Mesh(jewel, lit)
    const t = 0.16 + Math.floor(i / 2) * 0.051
    const tilt = guardAngle(k)
    pip.position.set(k * 0.055 - t * Math.sin(tilt), 0.091 + t * Math.cos(tilt), 0.138)
    pip.rotation.z = tilt
    sockets.add(pip)
  }
  s.group.add(sockets)
  const verts: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  // The wide, asymmetric foil curls around a free strip of light. Join the
  // two banks at the crown while preserving the negative space in between.
  function foil(rows: number[][]) {
    const facets = [
      [-1, 0],
      [-0.74, 0.61],
      [-0.19, 1],
      [0.68, 0.71],
      [1, 0],
      [0.68, -0.71],
      [-0.19, -1],
      [-0.74, -0.61],
    ]
    rows.forEach(([h, x, w, d], i) => {
      const start = verts.length / 3
      facets.forEach(([u, z], j) => {
        verts.push(x + w * u, h, d * z)
        uv.push(u, h / 1.94)
        if (!i) return
        const a = start + j,
          b = start + ((j + 1) % facets.length)
        indices.push(a - 8, b - 8, a, b - 8, b, a)
      })
    })
  }
  foil([
    [0, 0.039, 0.047, 0.026],
    [0.16, 0.133, 0.096, 0.05],
    [0.36, 0.223, 0.13, 0.074],
    [0.56, 0.263, 0.14, 0.077],
    [0.8, 0.244, 0.132, 0.072],
    [1.08, 0.179, 0.133, 0.06],
    [1.32, 0.092, 0.137, 0.053],
    [1.52, -0.004, 0.117, 0.039],
    [1.77, -0.139, 0.062, 0.021],
    [1.94, -0.256, 0.001, 0.001],
  ])
  foil([
    [0, -0.052, 0.04, 0.029],
    [0.23, -0.16, 0.099, 0.046],
    [0.36, -0.211, 0.096, 0.053],
    [0.53, -0.226, 0.086, 0.044],
    [0.77, -0.196, 0.063, 0.038],
    [1.05, -0.121, 0.039, 0.029],
    [1.32, -0.062, 0.022, 0.019],
    [1.5, -0.039, 0.001, 0.001],
  ])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  g.dispose()
  const blade = new T.Group()
  blade.name = 'Nova light'
  blade.position.y = 0.235
  s.group.add(blade)
  const uniforms = { phase: { value: 0 }, flash: { value: 0 }, power: { value: 1 } }
  const core = new T.Mesh(
    flat,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `
      varying vec2 p;
      varying float glint;
      void main(){
        p=uv;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        glint=abs(dot(normalize(normalMatrix*normal),normalize(-eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 p;
      varying float glint;
      uniform float phase,flash,power;
      void main(){
        float x=p.x,y=p.y;
        float wave=sin(y*14.-phase*4.)*.24+sin(y*35.+phase*2.)*.09;
        float line=abs(x+.16+wave+.037*sin(y*123.+phase*12.));
        float flow=pow(.5+.5*cos(y*25.-phase*6.+wave*3.+x*3.),4.);
        float edge=smoothstep(.71,.99,abs(x));
        float facet=pow(1.-clamp(glint,0.,1.),1.8);
        vec3 ice=vec3(.09,.84,1.);
        vec3 aura=mix(vec3(.39,.014,.92),vec3(.013,.32,.94),smoothstep(.0,.7,y));
        vec3 rgb=aura*(.39+.52*flow+.21*glint);
        rgb+=ice*(.08+facet+exp(-6.*line)*.64);
        rgb+=vec3(.91,.97,1.)*(exp(-67.*line)+edge*1.35);
        rgb+=vec3(.77,.14,.56)*smoothstep(.1,.8,-x)*(.2+.9*flow)*(1.-y);
        rgb+=vec3(.39,.81,1.)*pow(.5+.5*cos(y*84.-phase*8.+x*3.),16.)*.14;
        rgb*=.52+.48*power;
        rgb+=vec3(.44,.67,.95)*flash;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  blade.add(core)
  if (s.hero) {
    const haze = new T.Mesh(
      flat,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
        varying vec2 p;
        uniform float flash;
        void main(){
          p=uv;
          vec3 pos=position;
          pos.x+=p.x*(.09+.13*flash)*sin(3.14159*p.y);
          pos.z*=1.33;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
        fragmentShader: `
        varying vec2 p;
        uniform float flash;
        void main(){
          float strength=(1.-smoothstep(.32,1.,abs(p.x)))*sin(3.14159*p.y);
          gl_FragColor=vec4(.26,.55,1.,strength*(.26+flash*.34));
        }`,
      }),
    )
    blade.add(haze)
  }
  s.motion((time, kick, _reload, ammo, _age, swapTime) => {
    uniforms.phase.value = time
    uniforms.flash.value = Math.abs(kick)
    uniforms.power.value = ammo / gear.sword.size
    sockets.children.forEach((lamp, i) => (lamp.visible = i < ammo))
    const ignite = 1 - T.MathUtils.smoothstep(swapTime, 0.025, 0.208)
    // Let the last charge finish its sweep before collapsing into the guard.
    const length = ammo ? ignite : Math.min(1, Math.abs(kick) * 1.3)
    blade.visible = length > 0
    blade.scale.set(0.46 + 0.54 * length, length, 1)
  })
}
