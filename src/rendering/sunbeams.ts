import * as T from 'three'
import type { Block } from '../arena'

// Taper two shafts towards openings in Canopy's crown. Fade the grazing
// edges and the near plane so a launch through the light never washes out aim.
export function sunbeams(scene: T.Scene, blocks: Block[]) {
  const lamps = blocks.filter((b) => b.kind === 'board' && b.launch)
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight)
  if (lamps.length === 0 || !sun) return
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(0.86, 2.45, 1, 16, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying float glow;
        void main(){
          vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
          vec3 n=normalMatrix*vec3(normal.x,0.,normal.z);
          float angle=max(0.,dot(normalize(n),normalize(-p.xyz)));
          glow=angle*angle*(1.-smoothstep(.42,1.,uv.y))*smoothstep(1.,4.,-p.z);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying float glow;
        void main(){
          gl_FragColor=vec4(1.,.74,.34,glow*.095);
          #include <colorspace_fragment>
        }`,
    }),
    lamps.length,
  )
  const ray = sun.position.clone().multiplyScalar(11 / sun.position.y)
  const matrix = new T.Matrix4()
  matrix.makeBasis(new T.Vector3(1, 0, 0), ray, new T.Vector3(0, 0, 1))
  lamps.forEach((b, i) =>
    mesh.setMatrixAt(i, matrix.setPosition(b.x + ray.x * 0.5, ray.y * 0.5, b.z + ray.z * 0.5)),
  )
  scene.add(mesh)
  return (_time: number, decorated: boolean) => {
    mesh.visible = decorated
    return undefined
  }
}
