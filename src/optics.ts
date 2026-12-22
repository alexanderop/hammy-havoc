import * as T from 'three'
import { colorTable, tableSize, type Look } from './rendering/grade'
import { supportsHDR } from './lighting'

// Keep the HUD and Nova's separate camera outside the scene's exposure and glare.
const vertexShader = `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }`

// Pre-filter highlights before generating the smaller, softer glow levels.
// Threshold each tap separately so narrow lamps survive downsampling.
const highlights = `
  varying vec2 coord;
  uniform sampler2D image;
  uniform vec2 texel;
  vec3 bright(vec2 offset) {
    vec3 c = texture2D(image,coord + texel * offset).rgb;
    float peak = max(c.r, max(c.g,c.b));
    return c * smoothstep(.4,.96,peak) / max(1.,peak*.5);
  }
  void main(){
    vec2 d=vec2(1.,1.);
    vec3 light=bright(d)+bright(-d)+bright(vec2(1.,-1.))+bright(vec2(-1.,1.));
    gl_FragColor=vec4(light*.25,1.);
  }`

const composite = `
  varying vec2 coord;
  uniform sampler2D image, lights, depthMap;
  uniform vec2 texel, clip;
  uniform float focus, lowRes;
  uniform vec3 grade, hazeColor, contactTint;
  uniform vec3 haze;
  uniform float contact;
  uniform highp sampler3D lut;
  uniform float shelter;
  uniform bool smoothEdges;
  uniform bool reduced;
  // x: subject distance, y: blur radius in pixels. y is 0 outside the finale.
  uniform vec2 dof;
  float viewDepth(vec2 at) {
    return clip.x/(1.-textureLod(depthMap,at,0.).x*(1.-clip.x/clip.y));
  }
  // Opposite pairs cancel the slope of a flat surface. Fade out at depth
  // discontinuities to avoid outlines around the hands and distant scenery.
  float horizon(vec2 offset,float z,float radius) {
    float gap=(z-viewDepth(coord+offset))/radius;
    return gap*inversesqrt(1.+gap*gap)*(1.-smoothstep(2.,6.,abs(gap)));
  }
  float cavity(vec2 axis, float z) {
    float radius=length(axis)*z*focus;
    vec2 stepUV=texel*axis;
    return max(0.,horizon(stepUV,z,radius)+horizon(-stepUV,z,radius)-.065);
  }
  // Background only: anything at or in front of the subject stays sharp.
  float defocus(float z) {
    return smoothstep(dof.x*1.25,dof.x*3.5,z);
  }
  // Each tap counts by its own defocus, so the sharp subject never bleeds a
  // halo into the soft backdrop behind it.
  vec3 backdrop(vec3 sharp, float amount) {
    vec3 sum=sharp*amount;
    float weight=amount;
    for(int i=0;i<12;i++){
      float r=sqrt((float(i)+.5)/12.);
      float a=float(i)*2.39996;
      vec2 at=coord+vec2(cos(a),sin(a))*r*amount*dof.y*texel;
      float w=defocus(viewDepth(at));
      sum+=texture2D(image,at).rgb*w;
      weight+=w;
    }
    return weight>.001?sum/weight:sharp;
  }
  void main(){
    vec3 base=texture2D(image,coord).rgb;
    float z=viewDepth(coord);
    float span=clamp(.15/(z*focus),3.,15.);
    float shade=0.;
    if(z<45.){
      shade=cavity(vec2(2.,0.),z)+cavity(vec2(0.,2.),z);
      if(!reduced && lowRes<.3){
        shade+=cavity(vec2(.49,.49)*span,z)+cavity(vec2(.49,-.49)*span,z)
          +cavity(vec2(.38,1.08)*span,z)+cavity(vec2(1.08,-.38)*span,z);
      }
      shade*=1.-smoothstep(14.,45.,z);
    }
    vec3 glow=textureLod(lights,coord,.55).rgb*.42
      +textureLod(lights,coord,1.8).rgb*.36+textureLod(lights,coord,3.3).rgb*.32;
    vec3 c=base;
    if(lowRes>.0 || smoothEdges){
      vec2 d=texel*.75;
      vec3 a=texture2D(image,coord+d).rgb,b=texture2D(image,coord-d).rgb;
      vec3 e=texture2D(image,coord+vec2(d.x,-d.y)).rgb,f=texture2D(image,coord+vec2(-d.x,d.y)).rgb;
      vec3 around=(a+b+e+f)*.25;
      // Blend along diagonal edges, keeping thin highlights and flat areas intact.
      vec3 luma=vec3(.25,.65,.1);
      float slash=abs(dot(a-b,luma)),back=abs(dot(e-f,luma));
      float edge=smoothEdges?smoothstep(.04,.32,abs(slash-back)):0.;
      c=mix(c,(slash<back?a+b:e+f)*.5,edge*.44);
      c+=clamp((c-around)*lowRes,-.13*c,vec3(.065))*(1.-edge);
    }
    if(dof.y>0.){
      float amount=defocus(z);
      if(amount>.01) c=mix(c,backdrop(c,amount),amount);
    }
    c*=grade;
    c*=mix(vec3(1.),vec3(.87,.97,1.07),shelter);
    c+=shelter*.045*(1.-smoothstep(.0,.32,dot(c,vec3(.25,.65,.1))));
    // Tinted contact shading grounds feet and props in the theme's shadow colour.
    c*=1.-min(.6,shade*contact)*contactTint;
    // Aerial tint behind the play space separates near players from the backdrop.
    c=mix(c,hazeColor,haze.z*smoothstep(haze.x,haze.y,z));
    c*=mix(vec3(.89,.94,1.02),vec3(1.06,1.02,.985),smoothstep(.0,.52,dot(c,vec3(.25,.65,.1))));
    c+=glow*.105*max(1.-c*.75,vec3(0.));
    vec2 d=coord-.5;
    c*=1.04-dot(d,d)*.46;
    // Roll off the peak as a unit so coloured highlights keep their hue.
    // Leave shadows and midtones alone, then gently desaturate intense glints.
    float peak=max(c.r,max(c.g,c.b));
    if(peak>.64){
      float mapped=1.-.36*.36/(peak-.64+.36);
      c*=mapped/peak;
      c=mix(c,vec3(mapped),1.-1./(1.+.16*(peak-mapped)));
    }
    // The table is indexed and stored in square-root space to keep shadow steps.
    c=texture(lut,sqrt(clamp(c,0.,1.))*((LUT_SIZE-1.)/LUT_SIZE)+.5/LUT_SIZE).rgb;
    c*=c;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

export function optics(renderer: T.WebGLRenderer, grade: T.Vector3, look: Look) {
  const lut = colorTable(look)
  const hdr = supportsHDR(renderer)
  const gl = renderer.getContext()
  // Some devices allow a floating-point scene buffer only without MSAA.
  const sampleCounts: unknown =
    hdr && gl instanceof WebGL2RenderingContext
      ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
      : null
  const multisample = !hdr || (sampleCounts instanceof Int32Array && sampleCounts.length > 0)
  const full = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace: hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1),
    samples: multisample ? 2 : 0,
  })
  const halo = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const texel = new T.Vector2(),
    clip = new T.Vector2(),
    dof = new T.Vector2()
  const common = { image: { value: full.texture }, texel: { value: texel } }
  const haze = new T.Vector3(look.haze.start, look.haze.end, look.haze.amount)
  const down = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: highlights,
    uniforms: common,
    depthTest: false,
    depthWrite: false,
  })
  const finish = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: composite,
    defines: { LUT_SIZE: tableSize.toFixed(1) },
    uniforms: {
      ...common,
      depthMap: { value: full.depthTexture },
      lights: { value: halo.texture },
      clip: { value: clip },
      focus: { value: 1 },
      lowRes: { value: 0 },
      grade: { value: grade },
      lut: { value: lut },
      haze: { value: haze },
      hazeColor: { value: new T.Color(look.haze.color) },
      contact: { value: look.contact.strength },
      contactTint: { value: new T.Vector3(...look.contact.tint) },
      shelter: { value: 0 },
      smoothEdges: { value: false },
      reduced: { value: false },
      dof: { value: dof },
    },
    depthTest: false,
    depthWrite: false,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), down)
  screen.frustumCulled = false
  const camera = new T.OrthographicCamera()
  let prepared: T.Texture | null | undefined
  return {
    /** Haze is for distance outdoors. In a dark room it would look like fog. */
    clear(share: number) {
      haze.z = look.haze.amount * (1 - share)
    },
    render(
      scene: T.Scene,
      lens: T.PerspectiveCamera,
      scale: number,
      reduced: boolean,
      shelter = 0,
      focus = 0,
      focusBlend = 0,
    ) {
      finish.uniforms['shelter'].value = reduced ? 0 : shelter
      const { width, height } = renderer.domElement
      // When dynamic resolution drops, reduce bandwidth on the scene pass too.
      const samples = !multisample || reduced || scale < 0.9 ? 0 : 2
      if (full.samples !== samples) {
        full.dispose()
        full.samples = samples
      }
      full.setSize(width, height)
      halo.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2))
      texel.set(1 / width, 1 / height)
      clip.set(lens.near, lens.far)
      finish.uniforms['focus'].value = 2 / (height * lens.projectionMatrix.elements[5])
      finish.uniforms['smoothEdges'].value = samples === 0
      finish.uniforms['reduced'].value = reduced
      finish.uniforms['lowRes'].value = (1 - scale) * 1.12
      // Finale depth of field. The radius tracks screen height so it reads the
      // same on every display, and stays off on reduced profiles.
      const blur = reduced || focus <= 0 ? 0 : Math.min(1, focusBlend) * height * 0.0065
      dof.set(focus, blur)
      renderer.setRenderTarget(full)
      if (prepared !== scene.environment) {
        // Include hidden equipment and effect variants in the scene pass.
        renderer.compile(scene, lens)
        prepared = scene.environment
      }
      renderer.render(scene, lens)
      renderer.setRenderTarget(halo)
      screen.material = down
      renderer.render(screen, camera)
      renderer.setRenderTarget(null)
      screen.material = finish
      renderer.render(screen, camera)
    },
    dispose() {
      full.dispose()
      halo.dispose()
      down.dispose()
      finish.dispose()
      lut.dispose()
      screen.geometry.dispose()
    },
  }
}
