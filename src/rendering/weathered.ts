import * as T from 'three'

export interface Weathering {
  /** Tiles per metre. */
  scale: number
  /** Brings the mid-grey scan up to a neutral tint. */
  gain: number
  /** Depth of the relief in metres. */
  relief: number
  roughness: number
  metalness: number
  /** Blend all three projections. Boxes only need the one they face. */
  blend?: boolean
  /** Turns the floor plane into standing water. */
  puddles?: { mirror: T.Texture; transform: T.Matrix4; strength: { value: number } }
}
type Variant = {
  STANDARD: string
  RELIEF?: string
  BLEND_SIDES?: string
  PUDDLES?: string
}
export interface Cover {
  map: T.Texture
  /** Half extents of the baked area. */
  size: T.Vector2
}

export function scan(path: string) {
  const map = new T.TextureLoader().load('art/' + path + '.webp')
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

const helpers = `
      uniform sampler2D scanMap, coverMap, mirrorMap;
      uniform vec2 coverSize;
      uniform vec3 scan;
      uniform mat4 mirrorVP;
      uniform float stormClock, mirrorStrength;
      float hash21(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float drift(vec2 p){
        vec2 i=floor(p),f=smoothstep(0.,1.,fract(p));
        return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
          mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
      }
      float level(vec3 c){ return dot(c,vec3(.33)); }
      vec3 facet(vec3 N,vec2 slope){
        vec3 at=-vViewPosition,sx=dFdx(at),sy=dFdy(at);
        vec3 r1=cross(sy,N),r2=cross(N,sx);
        float det=dot(sx,r1)*(gl_FrontFacing?1.:-1.);
        return normalize(abs(det)*N-sign(det)*(slope.x*r1+slope.y*r2));
      }
      // Expanding rings, one drop per cell, each on its own clock.
      vec2 rings(vec2 p){
        vec2 cell=floor(p),push=vec2(0.);
        float seed=hash21(cell);
        float age=fract(stormClock*(.9+seed*.5)+seed*7.);
        vec2 d=fract(p)-(.3+.4*vec2(hash21(cell+3.1),hash21(cell+8.7)));
        float r=length(d);
        float wave=sin((r-age*.34)*62.)*smoothstep(.075,0.,abs(r-age*.34))*(1.-age);
        return d/max(r,.01)*wave;
      }
      `

// Project a tiling scan in world space, so merged boxes need no UVs. Relief
// comes from the scan itself. The baked cover map dims skylight below a roof
// and keeps the rain off sheltered stone.
export function weathered(
  map: T.Texture,
  cover: Cover,
  clock: { value: number },
  { scale, gain, relief, roughness, metalness, blend, puddles }: Weathering,
) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness })
  const defines: Variant = {
    STANDARD: '',
    RELIEF: '',
    ...(blend && { BLEND_SIDES: '' }),
    ...(puddles && { PUDDLES: '' }),
  }
  material.defines = defines
  // Variants differ by defines and uniforms only.
  material.customProgramCacheKey = () => 'weathered'
  material.addEventListener('dispose', () => map.dispose())
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      scanMap: { value: map },
      coverMap: { value: cover.map },
      coverSize: { value: cover.size },
      scan: { value: new T.Vector3(scale, gain, relief) },
      stormClock: clock,
      mirrorMap: { value: puddles?.mirror ?? null },
      mirrorVP: { value: puddles?.transform ?? new T.Matrix4() },
      mirrorStrength: puddles?.strength ?? { value: 0 },
    })
    const varyings = 'varying vec3 wPos;\nvarying vec3 wNormal;\n'
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        wPos=(modelMatrix*vec4(position,1.)).xyz;
        wNormal=mat3(modelMatrix)*normal;`,
      )
    shader.fragmentShader =
      varyings +
      shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + helpers)
        .replace(
          '#include <map_fragment>',
          `
          vec3 axis=abs(normalize(wNormal));
          vec2 slope=vec2(0.);
          vec3 tilt=vec3(0.);
          vec3 tex;
          float ground=smoothstep(.6,.9,wNormal.y);
          #ifdef BLEND_SIDES
            vec3 share=axis*axis*axis*axis;
            share/=share.x+share.y+share.z;
            vec3 q=wPos*scan.x;
            tex=texture2D(scanMap,q.zy).rgb*share.x+texture2D(scanMap,q.xz).rgb*share.y
              +texture2D(scanMap,q.xy).rgb*share.z;
            slope=vec2(dFdx(level(tex)),dFdy(level(tex)))*scan.z;
          #else
            vec2 st=(axis.y>.6?wPos.xz:axis.x>axis.z+.12?wPos.zy:wPos.xy)*scan.x;
            tex=texture2D(scanMap,st).rgb;
            #ifdef RELIEF
              // Step a fixed distance along the projected axes. Screen derivatives
              // turn into blocks once a wall fills the view.
              const float reach=2.5/1024.;
              float base=level(texture2D(scanMap,st,.6).rgb);
              vec2 rise=vec2(level(texture2D(scanMap,st+vec2(reach,0.),.6).rgb),
                level(texture2D(scanMap,st+vec2(0.,reach),.6).rgb))-base;
              rise*=scan.z*scan.x/reach;
              tilt=axis.y>.6?vec3(rise.x,0.,rise.y):axis.x>axis.z+.12?vec3(0.,rise.y,rise.x):vec3(rise,0.);
            #endif
          #endif
          // Large soft stains hide the repeat. Walls darken towards their footing.
          float stain=drift(wPos.xz*.23+wPos.y*.31)*.6+drift(wPos.zx*.9-wPos.y*.12)*.4;
          diffuseColor.rgb*=tex*scan.y*(.66+.62*stain);
          diffuseColor.rgb*=mix(mix(.6,1.,smoothstep(-.1,1.5,wPos.y)),1.,ground);
          // Step off the wall before sampling, so an outer face is never indoors.
          vec4 shelter=texture2D(coverMap,(wPos.xz+wNormal.xz*.7)/coverSize*.5+.5);
          float roofed=(1.-shelter.r)*step(wPos.y,shelter.b*16.-.3);
          float rain=1.-roofed;
          float pool=0.;
          #ifdef PUDDLES
            float low=drift(wPos.xz*.34)*.62+drift(wPos.xz*1.3)*.24+.3-level(tex)*.9;
            pool=smoothstep(.4,.54,low)*rain;
            tilt*=1.-.95*pool;
          #endif
          diffuseColor.rgb*=1.-rain*(.2+.18*ground)-.2*pool;
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          float roughnessFactor=roughness*(1.25-.7*level(tex));
          roughnessFactor=mix(roughnessFactor,roughnessFactor*.62,rain*(.45+.55*ground));
          roughnessFactor=mix(clamp(roughnessFactor,.12,1.),.1,pool);
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #ifdef BLEND_SIDES
            normal=facet(normal,slope);
          #else
            normal=normalize(normal-mat3(viewMatrix)*tilt);
          #endif
          vec2 ripple=vec2(0.);
          #if defined(PUDDLES) && defined(RELIEF)
            float near=1.-smoothstep(9.,24.,length(vViewPosition));
            if(near*rain>.01){
              ripple=(rings(wPos.xz*2.6)+rings(wPos.xz*3.7+4.3))*near*rain*(.25+.75*pool);
              normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)*.3);
            }
          #endif
          `,
        )
        .replace(
          '#include <aomap_fragment>',
          `
          float sky=mix(1.,.34,roofed)*mix(1.,shelter.g,ground);
          reflectedLight.indirectDiffuse*=sky;
          reflectedLight.indirectSpecular*=mix(sky,sky*sky,roofed);
          reflectedLight.directDiffuse*=mix(1.,.55+.45*shelter.g,ground);
          `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          #ifdef PUDDLES
            if(mirrorStrength>0.){
              vec4 at=mirrorVP*vec4(wPos,1.);
              vec2 spot=at.xy/at.w*.5+.5;
              spot+=ripple*.035+tilt.xz*.004;
              float facing=clamp(dot(normalize(cameraPosition-wPos),vec3(0.,1.,0.)),0.,1.);
              float fresnel=pow(1.-facing,4.);
              float shine=mix(.06+.34*fresnel,.2+.78*fresnel,max(pool,roofed*.35));
              vec3 image=texture2D(mirrorMap,clamp(spot,.003,.997)).rgb;
              outgoingLight=mix(outgoingLight,image,shine*mirrorStrength);
            }
          #endif
          #include <opaque_fragment>
          `,
        )
  }
  return {
    material,
    setRelief(active: boolean) {
      if (active === 'RELIEF' in defines) return
      if (active) defines.RELIEF = ''
      else delete defines.RELIEF
      material.needsUpdate = true
    },
  }
}
