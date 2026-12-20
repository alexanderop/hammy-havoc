import * as T from 'three'
import type { Block } from './arena'
import { cloudField, pennantMounts, tuftSpots, Wind, type Biome, type MoteLayer } from './ambient'

type Mount = ReturnType<typeof pennantMounts>[number]
import { randomSequence } from './surface'

/** Shared wind uniforms. Scenery shaders read these so grass, flags and motes gust together. */
export function breeze() {
  return {
    clock: { value: 0 },
    gust: { value: 0 },
    heading: { value: new T.Vector2(1, 0) },
    travel: { value: new T.Vector2() },
  }
}
export type Breeze = ReturnType<typeof breeze>

const swayGlsl = `
uniform float clock,gust;
uniform vec2 heading;
vec2 sway(vec2 at,float weight,float reach){
  float front=.5+.5*sin(dot(at,heading)*.33-clock*1.6);
  float flutter=sin(clock*3.3+at.x*1.7+at.y*1.3)*.22;
  return heading*weight*reach*(.25+gust*front*1.1+flutter);
}
`

/**
 * Bend vertices downwind after instancing. `weight` is a GLSL float expression that may use
 * `position` and `mvPosition` (model space); `reach` is the tip travel in metres at full gust.
 * The mesh must sit unrotated at the world origin, as batched scenery does.
 * `upright` keeps the geometry's normal on both faces so thin blades light like the ground.
 */
export function sway(
  material: T.Material,
  wind: Breeze,
  weight: string,
  reach: number,
  upright = false,
) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind)
    if (upright)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=normalize(vNormal);',
      )
    shader.vertexShader =
      swayGlsl +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
      #endif
      float swayWeight=${weight};
      vec2 bend=sway((modelMatrix*mvPosition).xz,swayWeight,${reach.toFixed(3)});
      mvPosition.xz+=bend;
      mvPosition.y-=dot(bend,bend)*.6;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
      `,
      )
  }
  // Different weights compile to different programs.
  material.customProgramCacheKey = () => `sway:${weight}:${reach}:${upright}`
}

const moteShape: Record<MoteLayer['kind'], string> = {
  leaf: 'LEAF',
  petal: 'LEAF',
  confetti: 'CARD',
  glow: 'GLOW',
  fluff: 'GLOW',
  streak: 'STREAK',
}

// Motes wrap inside a box around the camera, so one small batch fills any map size.
const span = 34

function motes(layer: MoteLayer, wind: Breeze, seed: number) {
  const rand = randomSequence(seed)
  const shape = moteShape[layer.kind]
  const [low, high] = layer.band
  const capacity = Math.ceil(layer.count * 1.25)
  const defines = layer.follow ? { [shape]: 1, FOLLOW: 1 } : { [shape]: 1 }
  const material = new T.ShaderMaterial({
    defines,
    uniforms: {
      ...wind,
      size: { value: layer.size },
      lift: { value: layer.lift },
      carry: { value: layer.carry },
      band: { value: new T.Vector2(low, high) },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: layer.kind === 'glow' ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
      uniform float clock,gust,size,lift,carry;
      uniform vec2 heading,travel,band;
      varying vec3 tint;
      varying vec2 st;
      varying float fade;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        float seed=fract(sin(dot(base.xz,vec2(12.9898,78.233)))*43758.5453);
        float t=clock*(.7+.6*seed)+seed*40.;
        vec3 p=base;
        p.xz+=travel*carry*(.8+.4*seed);
        p+=vec3(sin(t*1.3+seed*6.)*.4,sin(t*.9)*.3,cos(t*1.1)*.4)*(.6+gust*.6);
        p.y+=lift*clock*(.6+.8*seed);
        float bottom=band.x;
        #ifdef FOLLOW
          bottom+=cameraPosition.y;
        #endif
        p.y=bottom+mod(p.y-bottom,band.y-band.x);
        p.xz=mod(p.xz-cameraPosition.xz+${(span / 2).toFixed(1)},${span.toFixed(1)})-${(span / 2).toFixed(1)}+cameraPosition.xz;
        tint=instanceColor;
        st=position.xy*2.;
        #ifdef STREAK
          vec3 along=vec3(heading.x,0.,heading.y);
          vec3 across=normalize(cross(along,normalize(p-cameraPosition)));
          p+=along*position.x*size*(.6+gust*1.4)+across*position.y*size*.09;
        #elif defined(GLOW)
        #else
          float spin=t*(2.+seed*3.)*(.5+gust);
          vec3 c=vec3(position.xy*size*vec2(1.,${shape === 'CARD' ? '.55' : '.62'}),0.);
          float cs=cos(spin),sn=sin(spin);
          c=vec3(c.x,c.y*cs,c.y*sn);
          float yaw=seed*6.28+t*.7;
          c=vec3(c.x*cos(yaw)-c.z*sin(yaw),c.y,c.x*sin(yaw)+c.z*cos(yaw));
          p+=c;
          tint*=.62+.38*abs(cs);
        #endif
        vec4 v=viewMatrix*vec4(p,1.);
        #ifdef GLOW
          v.xy+=position.xy*size;
        #endif
        float d=length(v.xyz);
        // Clear the space around the lens so nothing smears across a target.
        fade=smoothstep(2.2,4.5,d)*(1.-smoothstep(${(span * 0.32).toFixed(1)},${(span * 0.47).toFixed(1)},d));
        #ifdef GLOW
          fade*=.55+.45*sin(t*2.7+seed*9.);
        #endif
        #ifdef STREAK
          fade*=.35+.65*gust;
        #endif
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 st;
      varying float fade;
      void main(){
        #ifdef GLOW
          float a=pow(max(0.,1.-dot(st,st)),2.);
        #elif defined(STREAK)
          float a=(1.-st.x*st.x)*(1.-st.y*st.y)*.7;
        #elif defined(CARD)
          float a=1.;
        #else
          float a=step(dot(st,st),1.);
        #endif
        if(a*fade<.004) discard;
        gl_FragColor=vec4(tint,a*fade);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, capacity)
  const matrix = new T.Matrix4()
  const color = new T.Color()
  for (let i = 0; i < capacity; i++) {
    mesh.setMatrixAt(
      i,
      matrix.makeTranslation(rand() * span, low + rand() * (high - low), rand() * span),
    )
    mesh.setColorAt(i, color.set(layer.colors[i % layer.colors.length] ?? '#ffffff'))
  }
  mesh.count = layer.count
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.renderOrder = 1
  mesh.name = 'ambient-motes'
  return { mesh, capacity, layer }
}

// Multiply the floor by drifting cloud or leaf shade. It never darkens below
// ~80%, so pilots in shade still read against the ground.
function shade(settings: NonNullable<Biome['shade']>, wind: Breeze, radius: number, depth: number) {
  const size = 64
  const bytes = cloudField(size, 9127)
  const rgba = new Uint8Array(size * size * 4)
  for (const [i, v] of bytes.entries()) rgba.fill(v, i * 4, i * 4 + 4)
  const texture = new T.DataTexture(rgba, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  const material = new T.ShaderMaterial({
    uniforms: {
      ...wind,
      cloud: { value: texture },
      cell: { value: settings.cell },
      drift: { value: settings.drift },
      strength: { value: settings.strength },
      tint: { value: new T.Color(settings.tint) },
      bounds: { value: new T.Vector2(radius, depth) },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.ZeroFactor,
    blendDst: T.SrcColorFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 ground;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        ground=w.xz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform sampler2D cloud;
      uniform vec2 travel,bounds;
      uniform float cell,strength,drift,clock,gust;
      uniform vec3 tint;
      varying vec2 ground;
      void main(){
        // Clouds cross at wind speed. Leaf shade barely travels but shivers in gusts.
        vec2 uv=(ground-travel*drift)/cell+vec2(sin(clock*1.7),cos(clock*1.3))*gust*(1.-drift)*.05;
        float n=texture2D(cloud,uv*.25).r*.62+texture2D(cloud,uv*.53+vec2(.31,.17)).r*.38;
        float edge=min(bounds.x-abs(ground.x),bounds.y-abs(ground.y));
        float cover=smoothstep(.5,.66,n)*smoothstep(0.,1.5,edge)*strength;
        gl_FragColor=vec4(mix(vec3(1.),tint,cover),1.);
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(radius * 2, depth * 2), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.012
  mesh.renderOrder = -2
  mesh.castShadow = false
  mesh.name = 'ambient-shade'
  return { mesh, texture }
}

function grass(
  settings: NonNullable<Biome['grass']>,
  wind: Breeze,
  blocks: Block[],
  radius: number,
  depth: number,
) {
  // Three crossed blades per tuft. Upward normals light them like the ground they grow from.
  const positions: number[] = [],
    colors: number[] = []
  const base = new T.Color(settings.base)
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3,
      lean = 0.16 * (i - 1)
    const c = Math.cos(a) * 0.05,
      s = Math.sin(a) * 0.05
    positions.push(-c, 0, -s, c, 0, s, lean * Math.sin(a), 1, lean * Math.cos(a))
    colors.push(...base.toArray(), ...base.toArray(), 1, 1, 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      Array.from({ length: 9 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  sway(material, wind, 'position.y*position.y', settings.height * 0.42, true)
  // Clumps of three read as growth; single blades on paving read as litter.
  const clump = 3
  const spots = tuftSpots(blocks, radius, depth, Math.ceil(settings.count / clump), 4421)
  const mesh = new T.InstancedMesh(geometry, material, Math.max(1, spots.length * clump))
  const rand = randomSequence(3307)
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    scale = new T.Vector3(),
    at = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const tip = new T.Color()
  for (let i = 0; i < spots.length * clump; i++) {
    const spot = spots[Math.floor(i / clump)]
    const height = settings.height * (0.6 + rand() * 0.8)
    rotation.setFromAxisAngle(up, rand() * Math.PI)
    scale.set(1 + rand() * 0.6, height, 1 + rand() * 0.6)
    at.set(spot.x + (rand() - 0.5) * 0.24, 0, spot.z + (rand() - 0.5) * 0.24)
    mesh.setMatrixAt(i, matrix.compose(at, rotation, scale))
    mesh.setColorAt(i, tip.set(settings.tips[i % settings.tips.length] ?? settings.base))
  }
  mesh.count = spots.length * clump
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.name = 'ambient-grass'
  return mesh
}

// Pennants stand on the perimeter scenery and stream downwind.
function pennants(colors: readonly string[], wind: Breeze, spots: readonly Mount[]) {
  const pole = new T.InstancedMesh(
    new T.CylinderGeometry(0.045, 0.06, 4.4, 6).translate(0, 2.2, 0),
    new T.MeshLambertMaterial({ color: '#d8d4cc' }),
    spots.length,
  )
  const cloth = new T.PlaneGeometry(1.3, 0.72, 10, 2).translate(0.65, 0, 0)
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind)
    shader.vertexShader =
      'uniform float clock,gust;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float u=position.x/1.3;
        float phase=instanceMatrix[3].x*.7+instanceMatrix[3].z*.3;
        float pace=clock*(5.+gust*5.)+phase;
        transformed.z+=sin(u*5.5-pace)*u*(.06+gust*.16);
        transformed.y+=sin(u*3.2-pace*.7)*u*.05-u*u*(.3-gust*.24);
        `,
      )
  }
  material.customProgramCacheKey = () => 'pennant'
  const flags = new T.InstancedMesh(cloth, material, spots.length)
  const matrix = new T.Matrix4(),
    color = new T.Color()
  for (const [i, { x, z, base }] of spots.entries()) {
    pole.setMatrixAt(i, matrix.makeTranslation(x, base, z))
    flags.setColorAt(i, color.set(colors[i % colors.length] ?? '#ffffff'))
  }
  for (const mesh of [pole, flags]) {
    mesh.castShadow = false
    mesh.frustumCulled = false
    mesh.name = 'ambient-pennants'
  }
  const rotation = new T.Quaternion(),
    at = new T.Vector3(),
    scale = new T.Vector3(1, 1, 1),
    up = new T.Vector3(0, 1, 0)
  function update(time: number) {
    const heading = wind.heading.value
    // Local +x streams downwind. Each flag hunts a little around the mean.
    for (const [i, { x, z, base }] of spots.entries()) {
      const yaw = -Math.atan2(heading.y, heading.x) + Math.sin(time * 1.3 + i * 1.7) * 0.12
      rotation.setFromAxisAngle(up, yaw)
      flags.setMatrixAt(i, matrix.compose(at.set(x, base + 3.98, z), rotation, scale))
    }
    flags.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { meshes: [pole, flags], update }
}

/**
 * Living layer for one arena: drifting motes, cloud or leaf shade, grass and pennants.
 * Everything is bounded at construction. `update` allocates nothing.
 */
export function livingWorld(
  scene: T.Scene,
  biome: Biome,
  wind: Breeze,
  blocks: Block[],
  radius: number,
  depth: number,
) {
  const model = new Wind(biome)
  const group = new T.Group()
  group.name = 'ambient'
  scene.add(group)
  const layers = biome.motes.map((layer, i) => motes(layer, wind, 811 + i * 97))
  for (const { mesh } of layers) group.add(mesh)
  const floor = biome.shade ? shade(biome.shade, wind, radius, depth) : undefined
  if (floor) group.add(floor.mesh)
  const tufts = biome.grass ? grass(biome.grass, wind, blocks, radius, depth) : undefined
  if (tufts) group.add(tufts)
  const flags = biome.pennants
    ? pennants(biome.pennants, wind, pennantMounts(blocks, radius, depth))
    : undefined
  if (flags) group.add(...flags.meshes)
  const owned: T.Mesh<T.BufferGeometry, T.Material>[] = [
    ...layers.map((l) => l.mesh),
    ...(floor ? [floor.mesh] : []),
    ...(tufts ? [tufts] : []),
    ...(flags?.meshes ?? []),
  ]
  function sync() {
    wind.clock.value = model.clock.time
    wind.gust.value = model.strength
    wind.heading.value.set(model.x, model.z)
    wind.travel.value.set(model.travelX, model.travelZ)
  }
  sync()
  return {
    group,
    wind: model,
    setQuality({ decoration, ultra }: { decoration: boolean; ultra: boolean }) {
      // Lean profiles keep a sparse layer; Ultra adds a quarter.
      const density = decoration ? (ultra ? 1.25 : 1) : 0.4
      for (const { mesh, capacity, layer } of layers)
        mesh.count = Math.min(capacity, Math.round(layer.count * density))
    },
    update(time: number, motion: boolean) {
      model.advance(time, motion)
      sync()
      // Reduced motion: keep the static shade, grass and flags, drop the moving particles.
      for (const { mesh } of layers) mesh.visible = motion && mesh.count > 0
      if (motion) flags?.update(model.clock.time)
    },
    dispose() {
      group.removeFromParent()
      for (const mesh of owned) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      for (const { mesh } of layers) mesh.dispose()
      tufts?.dispose()
      for (const mesh of flags?.meshes ?? []) mesh.dispose()
      floor?.texture.dispose()
    },
  }
}
