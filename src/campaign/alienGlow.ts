import * as T from 'three'

// Light only the silhouette, so a hit flares around the body instead of hiding it.
export function shieldGlow() {
  const uniforms = { strength: { value: 0 } }
  const material = Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec3 n, eye;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal;
          eye = -p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n, eye;
        uniform float strength;
        void main() {
          float rim = pow(1. - abs(dot(normalize(n), normalize(eye))), 3.);
          gl_FragColor = vec4(vec3(.3, .82, 1.) * rim * strength, rim * strength);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
  return new T.Mesh(new T.SphereGeometry(1, 32, 20), material)
}

// A curved field of cells between four clamps. It cools from cyan to red as it
// weakens, so its strength is readable without a bar.
export function carriedShield(group: T.Object3D) {
  const uniforms = { power: { value: 1 }, flare: { value: 0 }, time: { value: 0 } }
  const material = Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 at; varying vec3 n, eye;
        void main() {
          at = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal; eye = -p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 at; varying vec3 n, eye;
        uniform float power, flare, time;
        float hexEdge(vec2 p) {
          p = abs(p);
          return max(dot(p, vec2(.5, .8660254)), p.x);
        }
        void main() {
          vec2 q = (at - .5) * vec2(7., 10.);
          vec2 s = vec2(1., 1.7320508);
          vec4 cell = floor(vec4(q, q - vec2(.5, 1.)) / s.xyxy) + .5;
          vec4 h = vec4(q - cell.xy * s, q - (cell.zw + .5) * s);
          vec2 local = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
          float line = smoothstep(.40, .49, hexEdge(local));
          float rim = pow(1. - abs(dot(normalize(n), normalize(eye))), 2.);
          float oval = length((at - .5) * 2.);
          float mask = 1. - smoothstep(.93, 1., oval);
          float border = smoothstep(.82, .96, oval);
          vec3 hue = mix(vec3(1., .12, .06), vec3(.06, .85, 1.), smoothstep(.1, .75, power));
          float flicker = power < .3 ? .7 + .3 * sin(time * 40.) : 1.;
          float glow = .16 + line * .5 + border * .75 + rim * .35 + flare * (.5 + line);
          gl_FragColor = vec4(hue * (1. + flare) + line * .25, glow * mask * flicker);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
  const panel = new T.PlaneGeometry(1.42, 2.15, 12, 16)
  const { position } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / 0.71,
      y = position.getY(i) / 1.075
    position.setZ(i, (x * x + y * y) * 0.2 - 0.14)
  }
  panel.computeVertexNormals()
  const field = new T.Mesh(panel, material)
  group.add(field)
  return { field, uniforms }
}

// Every heavy attack gathers light at the muzzle before it leaves.
export function chargeGlow(parent: T.Object3D, color: string) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(1, 14, 10),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.visible = false
  parent.add(mesh)
  return mesh
}

/** Two lamps where the eyes used to be. In the dark they are all the player sees. */
export function eyeGlow(head: T.Object3D) {
  const lamps = new T.Mesh(
    new T.SphereGeometry(0.115, 12, 9),
    new T.MeshBasicMaterial({ color: '#ff5ad0', fog: false }),
  )
  const other = lamps.clone()
  lamps.position.set(-0.26, 0.58, -0.3)
  other.position.set(0.26, 0.58, -0.3)
  head.add(lamps, other)
}

/** A sniper's sight line. It lives in the scene because it spans the arena. */
export function sightBeam() {
  const beam = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 6, 1, true),
    new T.MeshBasicMaterial({
      color: '#ff3d6e',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  beam.visible = false
  return beam
}
