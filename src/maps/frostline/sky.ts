import type * as T from 'three'

// Wrap one panorama around the arena. The narrow blend is at the glacier
// edge, keeping both the sunset and the northern lights unique.
export function polarSky(backdrop: T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>) {
  backdrop.rotation.y = 1.99
  backdrop.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 st=vec2(.055+.945*vMapUv.x,vMapUv.y);
      vec3 sky=texture2D(map,st).rgb;
      if(st.x>.945)sky=mix(sky,texture2D(map,st-vec2(.945,0.)).rgb,smoothstep(.945,1.,st.x));
      // A backlit ice moon above Solar. Attenuate its lower limb through the haze.
      if(vMapUv.x>.58 && vMapUv.x<.75) {
        vec2 p=(vMapUv-vec2(.659,.661))*vec2(34.,8.);
        float d=length(p);
        float edge=abs(d-1.);
        float haze=smoothstep(.52,.67,vMapUv.y)*(1.-smoothstep(.42,.86,sky.g));
        float sun=max(0.,dot(p/max(.001,d),vec2(.84,.54)));
        vec3 limb=mix(vec3(.24,.74,1.),vec3(1.,.75,.39),sun*sun);
        vec3 planet=vec3(.029,.035,.126)+vec3(.094,.034,.05)*smoothstep(-.86,.5,-p.y);
        planet+=limb*sun*pow(max(0.,1.-edge),18.)*.56;
        sky=mix(sky,planet,haze*(1.-smoothstep(.994,1.005,d))*.91);
        sky+=limb*haze*(.33+sun)*(exp(-edge*67.)+.24*exp(-edge*7.));
        sky+=vec3(1.,.62,.29)*exp(-length(p-vec2(.84,.54))*10.);
      }
      diffuseColor.rgb*=sky;
    `,
    )
  }
}
