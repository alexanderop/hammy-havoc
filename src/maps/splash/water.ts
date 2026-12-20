import * as T from 'three'
import { pool } from './definition'
import { basinFloor } from '../../wading'
import { clearWater } from '../../rendering/water'

export function swimmingPool(scene: T.Scene) {
  const water = clearWater(scene, pool.x * 2, pool.z * 2)
  // Sample both sides of each riser. Uniform subdivisions alone turn
  // the entrance stairs into ramps and waste triangles in the flat lanes.
  const rows: number[] = []
  for (let z = -pool.z; z <= pool.z; z += 0.25) {
    if (z >= pool.z - 1) rows.push(z - 0.008)
    rows.push(z)
    if (z <= -pool.z + 1) rows.push(z + 0.008)
  }
  const columns = pool.x * 8
  const bed = new T.PlaneGeometry(pool.x * 2, pool.z * 2, columns, rows.length - 1)
  const pos = bed.attributes['position']
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = rows[Math.floor(i / (columns + 1))]
    pos.setXYZ(i, x, basinFloor(pool, x, z), z)
  }
  bed.computeVertexNormals()
  const tile = new T.MeshPhongMaterial({ shininess: 24, specular: 0x173546 })
  tile.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, water.uniforms)
    shader.fragmentShader =
      water.wave +
      `
 float caustic(vec2 p,float t){
 vec2 a=p+.39*sin(p.yx*1.7+t)+.22*sin(p*2.4-t*.93);
 float s=sin(a.x*3.1+t*.9)+cos(a.y*3.4-t*.71)+.64*sin(3.2*(a.x+a.y));
 return 1.-smoothstep(.0,.32,abs(s));
 }
 ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
 float depth=max(0.,-p.y);
 vec3 eye=normalize(cameraPosition-p);
 vec2 entry=p.xz+eye.xz*depth/max(.25,eye.y);
 vec2 tilt=reflected?swell(entry).xy:.042*sin(entry.yx*3.1+waterTime);
 vec3 ray=refract(-eye,normalize(vec3(tilt.x,1.,tilt.y)),.75);
 vec2 uv=mix(p.xz,entry+ray.xz*depth/max(.25,-ray.y),.46*smoothstep(.0,.42,cameraPosition.y));
 // Keep the pool walls tiled even when seen from directly above.
 uv+=vec2(.0,depth*.53)*smoothstep(11.,12.8,abs(p.z))*sign(p.z);
 vec2 cell=uv*3.;
 vec2 f=abs(fract(cell)-.5);
 vec2 aa=max(fwidth(cell),vec2(.001));
 vec2 grout=smoothstep(.462-aa,.48+aa,f);
 float band=abs(mod(uv.x+2.,4.)-2.);
 float stripe=min(max(band-.10,abs(uv.y)-10.85),max(band-.72,abs(abs(uv.y)-10.85)-.12));
 float fleck=fract(sin(dot(floor(cell),vec2(12.45,87.36)))*581.26);
 vec3 color=mix(vec3(.27,.85,.85),vec3(.012,.43,.65),smoothstep(.15,1.5,depth));
 color=mix(color,vec3(.005,.07,.19),1.-smoothstep(-.02,.04,stripe));
 color*=.92+.12*fleck-.26*max(grout.x,grout.y);
 float lamp=length(vec2(abs(p.x)-7.04,min(abs(abs(p.z)-9.),min(abs(abs(p.z)-4.),abs(p.z)))));
 color+=vec3(.11,.47,.42)*(1.-smoothstep(.0,1.28,lamp));
 color*=1.-.18*smoothstep(.72,.99,fract((13.-abs(p.z))*2.)) * smoothstep(11.45,11.6,abs(p.z));
 float t=waterTime*.58;
 float light=caustic(uv,t)*.63+caustic(uv.yx*1.2,-t)*.37;
 diffuseColor.rgb=color+vec3(.28,.55,.49)*light;
 `,
      )
  }
  const floor = new T.Mesh(bed, tile)
  floor.receiveShadow = true
  scene.add(floor)
  return water
}
