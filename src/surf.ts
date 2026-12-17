import * as T from 'three'
import { randomSequence } from './surface'

// A mirrored view of just the headlands, vegetation and sky. Ripples refract its
// projected coordinates and the wet edge follows the same contour as the sand.
export function surf(scene: T.Scene, radius: number) {
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(1)
  const target = new T.WebGLRenderTarget(640, 360)
  // Filter short ripples in the distance to keep sun glints from flickering.
  // One repeating channel replaces sixteen hash evaluations per water pixel.
  const rand = randomSequence(3901)
  const values = Uint8Array.from({ length: 256 * 256 }, () => rand() * 256)
  const waves = new T.DataTexture(values, 256, 256, T.RedFormat)
  waves.wrapS = waves.wrapT = T.RepeatWrapping
  waves.magFilter = T.LinearFilter
  waves.minFilter = T.LinearMipmapLinearFilter
  waves.generateMipmaps = true
  waves.needsUpdate = true
  const transform = new T.Matrix4()
  const clock = { value: 0 }
  let cached = false
  const geometry = new T.PlaneGeometry(336, 336)
  geometry.rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms: {
      radius: { value: radius },
      reflection: { value: target.texture },
      waves: { value: waves },
      mirrorVP: { value: transform },
      clock,
    },
    vertexShader: `
    uniform mat4 mirrorVP;
    varying vec4 projected;
    varying vec3 pos;
    void main(){
      pos=position;
      projected=mirrorVP*vec4(pos,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader: `
    uniform sampler2D reflection;
    uniform float clock;
    uniform float radius;
    varying vec4 projected;
    varying vec3 pos;
    uniform sampler2D waves;
    float noise(vec2 p){
      vec2 uv=(floor(p)+smoothstep(vec2(0.),vec2(1.),fract(p))+.5)/256.;
      return textureGrad(waves,uv,dFdx(p)/256.,dFdy(p)/256.).r;
    }
    void main(){
      vec2 p=pos.xz;
      float away=length(p-cameraPosition.xz);
      float t=clock;
      float edge=radius-10.+1.8*sin(p.x*.4)+1.2*sin(p.x*.83+.9);
      float sides=radius*.76-abs(p.x)+2.5*sin(p.y*.23)+sin(p.y*.71);
      float inlet=min(edge-p.y,min(sides,radius*.79+p.y+2.7*sin(p.x*.32)));
      float tide=inlet+.47*sin(p.x*1.1-t*1.4)+.44*sin(t*1.2);
      float outer=max(abs(p.x),abs(p.y))-radius-1.;
      float depth=max(tide,outer);
      if(depth<-.38) discard;
      vec2 w=p*vec2(3.1,8.6);
      float a=noise(w+vec2(t*.48,-t*1.12));
      float b=noise(w*2.7+vec2(-t,.64*t));
      float c=noise(w*.31+vec2(.4*t,-t*.47));
      float slope=(a-.5)*.49+(b-.5)*.27+(c-.5)*.55;
      vec3 V=normalize(cameraPosition-pos);
      vec3 N=normalize(vec3((b-.5)*.22,1.,slope*.43));
      vec2 uv=projected.xy/projected.w*.5+.5;
      uv+=vec2((b-.5)*.021,slope*.115)*smoothstep(0.,2.,depth);
      vec3 reflected=texture2D(reflection,clamp(uv,.004,.996)).rgb;
      float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec3 water=mix(vec3(.055,.48,.41),vec3(.009,.128,.18),smoothstep(.0,13.,depth));
      float caustic=pow(1.-abs(sin(a*4.+b*1.3+c*6.)),6.);
      water+=vec3(.24,.33,.29)*caustic*(1.-smoothstep(0.,6.,depth));
      water=mix(water,reflected,.12+.61*fresnel);
      vec3 sun=normalize(vec3(-.59,.18,-1.));
      float spot=max(dot(reflect(-V,N),sun),0.);
      water+=vec3(1.,.91,.73)*(pow(spot,65.)*.19+pow(spot,880.)*3.);
      float wet=depth+.32*(a+b+c-1.5)+.19*(noise(p*2.7+t*.18)-.5);
      float wave=sin(tide*3.-t*2.5+c*4.);
      float foam=(1.-smoothstep(.0,.42,abs(wet-.18)))+smoothstep(.82,1.,wave)*.68;
      water=mix(water,vec3(.92,.97,.99),foam*smoothstep(.2,1.02,a+b*.71)*(1.-smoothstep(0.,3.,depth)));
      water=mix(water,vec3(.72,.74,.8),smoothstep(radius*1.9,165.,away)*.7);
      gl_FragColor=vec4(water,smoothstep(-.19,.46,wet)*mix(.49,1.,smoothstep(.0,2.4,wet)));
      #include <colorspace_fragment>
    }`,
    transparent: true,
    depthWrite: false,
  })
  const water = new T.Mesh(geometry, material)
  water.position.y = 0.018
  water.renderOrder = -2
  scene.add(water)
  const direction = new T.Vector3()
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4()
  function update(
    time: number,
    camera: T.PerspectiveCamera,
    renderer: T.WebGLRenderer,
    reflect: boolean,
  ) {
    clock.value = time
    if (cached && !reflect) return
    // Only the static coast is reflected. Reuse its view while the waves move.
    if (
      cached &&
      lastView.equals(camera.matrixWorld) &&
      lastProjection.equals(camera.projectionMatrix)
    )
      return
    lastView.copy(camera.matrixWorld)
    lastProjection.copy(camera.projectionMatrix)
    cached = true
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    camera.getWorldDirection(direction)
    direction.y *= -1
    mirror.up.copy(camera.up)
    mirror.up.y *= -1
    mirror.lookAt(direction.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    transform.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    const shadows = renderer.shadowMap.autoUpdate
    try {
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
    }
  }
  return {
    update,
    resize(width: number) {
      if (target.width === width) return
      target.setSize(width, Math.round((width * 9) / 16))
      cached = false
    },
    dispose: () => {
      waves.dispose()
      target.dispose()
    },
    invalidate: () => {
      cached = false
    },
  }
}
