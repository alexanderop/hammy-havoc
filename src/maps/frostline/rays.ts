import * as T from 'three'

// Sweep closed cross sections from wingtip to wingtip. UVs follow the leading
// edge and the chord so the markings travel with the fin as it flexes.
function rayBody() {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  function sweep(rows: number, segments: number, point: (u: number, angle: number) => number[]) {
    const start = vertices.length / 3
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < segments; j++) {
        const [x, y, z, s, t] = point(i / rows, (j * 2 * Math.PI) / segments)
        vertices.push(x, y, z)
        uv.push(s, t)
        if (!i) continue
        const a = start + i * segments + j,
          b = start + i * segments + ((j + 1) % segments)
        indices.push(a, b, b - segments, a, b - segments, a - segments)
      }
    }
  }
  sweep(52, 16, (u, angle) => {
    const x = 2 * u - 1,
      w = Math.abs(x)
    const chord = 0.5 - 0.5 * Math.cos(angle)
    const nose = -0.39 + 0.65 * w ** 1.72
    const rear = 0.19 + 0.42 * Math.exp(-w * w * 14) + 0.07 * w ** 5
    const thickness = (0.12 * Math.exp(-w * w * 15) + 0.061) * (1 - w ** 2)
    return [x, thickness * Math.sin(angle), nose + (rear - nose) * chord, x, chord]
  })
  // Each pair of cephalic fins curls in towards the mouth. The streamers and
  // tail use the same deformation as the body at their points of attachment.
  for (const k of [-1, 1]) {
    sweep(10, 8, (u, a) => {
      const r = 0.055 * (1 - u * 0.97)
      return [
        k * (0.12 + 0.05 * Math.sin(u * 3.7)) + r * Math.cos(a),
        0.06 * u * u + r * Math.sin(a),
        -0.25 - 0.34 * u,
        2,
        u,
      ]
    })
    sweep(26, 5, (u, a) => {
      const r = 0.012 * (1 - u * 0.92)
      return [
        k * (0.73 + 0.07 * Math.sin(u * 6)) + r * Math.cos(a),
        r * Math.sin(a),
        0.09 + 1.23 * u,
        3,
        u,
      ]
    })
  }
  sweep(30, 8, (u, a) => {
    const r = 0.069 * (1 - u) ** 5 + 0.011 * (1 - u * 0.95)
    return [r * Math.cos(a), r * Math.sin(a) + 0.11 * u, 0.39 + 1.61 * u, 2, u]
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  // Include maximum excursion of the fins and tail.
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0.7), 1.65)
  return geometry
}

export function skyRays(scene: T.Scene) {
  const clock = { value: 0 }
  const geometry = rayBody()
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    side: T.DoubleSide,
    vertexShader: `
      uniform float clock;
      varying vec3 worldPos;
      varying vec2 st;
      varying float phase;
      void main(){
        st=uv;
        vec3 p=position;
        float w=abs(p.x);
        phase=clock*1.35+length(modelMatrix[0].xyz)*.22-.55;
        p.y+=w*w*(.36*sin(phase-2.1*w-p.z*1.6)+.03);
        float trail=max(0.,p.z-.35);
        p.x+=trail*.086*sin(phase-p.z*4.);
        p.y+=trail*.13*cos(phase-p.z*3.);
        vec4 v=modelMatrix*vec4(p,1.);
        worldPos=v.xyz;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 worldPos;
      varying vec2 st;
      varying float phase;
      void main(){
        vec3 normal=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
        float rim=1.-abs(dot(normal,normalize(cameraPosition-worldPos)));
        float sun=max(0.,dot(normal,normalize(vec3(-.6,.59,-.76))));
        float x=abs(st.x), y=st.y;
        vec3 cyan=vec3(.11,1.3,1.45);
        float line=abs(y-.29-.12*cos(9.*x));
        float striation=pow(.5+.5*cos(68.*x+7.*y),8.);
        float veins=striation*smoothstep(.22,.91,y);
        vec3 color=mix(vec3(.015,.021,.085),vec3(.042,.18,.42),y);
        color+=vec3(.94,.49,.28)*sun*(.16+rim*.8);
        color+=cyan*(.68*exp(-line*74.)+exp(-y*32.)+.24*veins+rim*rim*.4);
        float bead=length(vec2(fract(x*12.)-.5,(y-.18-.1*cos(9.*x))*6.));
        color+=cyan*(1.-smoothstep(.06,.18,bead));
        color+=cyan*smoothstep(.83,1.,y)*(.64+.27*sin(phase+x*18.));
        if(x>1.5) color=mix(vec3(.025,.039,.14),cyan,smoothstep(.32,.85,y));
        if(x>2.5) color=cyan*1.37;
        gl_FragColor=vec4(color+vec3(.047,.056,.105),1.);
        #include <colorspace_fragment>
      }`,
  })
  const pod = new T.Group()
  scene.add(pod)
  const members = [
    [10.5, 0, 0],
    [4.5, -0.4, 3.8],
    [3.7, -0.57, -1.7],
  ].map(([span, lag, lift]) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.scale.setScalar(span)
    pod.add(mesh)
    return { mesh, lag, lift }
  })
  const positions = members.map(({ mesh }) => mesh.position)
  let start: number | undefined
  return (time: number, decorated: boolean, motion: boolean) => {
    start ??= time
    pod.visible = decorated
    if (!decorated) return
    const t = motion ? time - start : 0
    clock.value = t
    for (const { mesh, lag, lift } of members) {
      const angle = t * 0.093 - 0.55 + lag
      const r = 31 + lift
      mesh.position.set(
        r * Math.sin(angle),
        28 + lift + 4 * Math.sin(angle * 2),
        -r * Math.cos(angle),
      )
      mesh.rotation.set(
        0.19 * Math.cos(angle * 2),
        -Math.PI / 2 - angle,
        -0.99 + 0.21 * Math.sin(t * 0.56 + lag * 8),
        'YXZ',
      )
    }
    return positions
  }
}
