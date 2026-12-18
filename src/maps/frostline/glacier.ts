import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, randomSequence, texture } from '../../surface'
import type { Shapes } from '../../shapes'
import type { Block } from '../../arena'

// Pack the three deck heights into RGB. Only visit texels within a metre
// of a wall. This keeps the soft contact shadows even with sun shadows off.
function contactShadows(blocks: Block[]) {
  const size = 512,
    scale = size / 64
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (const [channel, level] of [0, 4.32, 8.64].entries()) {
    for (const { x, z, w, d, h, bottom = 0 } of blocks) {
      if (h <= level || bottom > level) continue
      const u = (x + 32) * scale - 0.5,
        v = (z + 32) * scale - 0.5
      const a = (w * scale) / 2,
        b = (d * scale) / 2
      for (let j = Math.floor(v - b - scale); j <= v + b + scale; j++) {
        for (let i = Math.floor(u - a - scale); i <= u + a + scale; i++) {
          const dx = Math.max(0, Math.abs(i - u) - a),
            dz = Math.max(0, Math.abs(j - v) - b)
          const light = Math.min(1, Math.hypot(dx, dz) / scale)
          const index = (j * size + i) * 4 + channel
          pixels[index] = Math.min(pixels[index], 255 - 176 * (1 - light) ** 3)
        }
      }
    }
  }
  const map = new T.DataTexture(pixels, size, size)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Give each inset its own UV rectangle. A world-space repeat would cut
// screws and seams in half wherever the bridges change direction.
export function deckPlates(scene: T.Scene, blocks: Block[]) {
  const tiles: T.PlaneGeometry[] = []
  for (const { kind, x, z, h, w, d } of blocks) {
    if (
      kind !== 'hull' &&
      kind !== 'walkway' &&
      kind !== 'bridge' &&
      kind !== 'canopy' &&
      kind !== 'hatch'
    )
      continue
    const width = w - (d > w ? 0.65 : 0.05),
      depth = d - (d > w ? 0.05 : 0.65)
    const columns = Math.max(1, Math.round(width / 2.3))
    const rows = Math.max(1, Math.round(depth / 2.3))
    const dx = width / columns,
      dz = depth / rows
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) {
        const tile = new T.PlaneGeometry(dx - 0.022, dz - 0.022)
        tile.rotateX(-Math.PI / 2)
        // Distances to both long edges remain continuous across tile seams.
        const edge = new T.BufferAttribute(new Float32Array(8), 2)
        const points = tile.getAttribute('position')
        for (let n = 0; n < points.count; n++) {
          const offset =
            d > w ? i * dx + dx * 0.5 + points.getX(n) : j * dz + dz * 0.5 + points.getZ(n)
          edge.setXY(n, offset, (d > w ? width : depth) - offset)
        }
        tile.setAttribute('edge', edge)
        tile.translate(x - width / 2 + (i + 0.5) * dx, h + 0.014, z - depth / 2 + (j + 0.5) * dz)
        tiles.push(tile)
      }
  }
  const map = new T.TextureLoader().load('art/frostline-alloy.webp')
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = map.wrapT = T.RepeatWrapping
  const material = new T.MeshStandardMaterial({ map, metalness: 0.35, roughness: 0.48 })
  const contacts = contactShadows(blocks)
  material.addEventListener('dispose', () => contacts.dispose())
  material.onBeforeCompile = (shader) => {
    shader.uniforms['contacts'] = { value: contacts }
    shader.vertexShader =
      'attribute vec2 edge; varying vec2 margins;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      margins=edge;
    `,
      )
    shader.fragmentShader =
      'uniform sampler2D contacts; varying vec2 margins;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      float drift=sin(p.x*.72+sin(p.z*1.6)+sin(p.z*3.1+p.x)*.24)+sin(p.z*1.6+p.x*.45);
      float rime=smoothstep(.15,2.1,drift+diffuseColor.g*.7)*smoothstep(3.9,4.3,p.y);
      float distanceToEdge=min(margins.x,margins.y);
      float driftEdge=1.-smoothstep(.015,.42,distanceToEdge-.094*drift);
      float crust=driftEdge*smoothstep(-.3,1.14,drift+.4+diffuseColor.g)*step(4.,p.y);
      roughnessFactor=mix(.32,.86,max(rime,crust));
      diffuseColor.rgb*=mix(vec3(.69,.79,.96),vec3(1.8,1.9,2.),rime);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 contact=texture2D(contacts,p.xz/64.+.5).rgb;
      float shade=p.y<2.?contact.r:(p.y<6.?contact.g:contact.b);
      outgoingLight=mix(outgoingLight,vec3(.57,.76,.98)*(.75+diffuseColor.g),crust*.61);
      outgoingLight+=vec3(.016,.16,.22)*exp(-9.*distanceToEdge)*step(4.,p.y);
      outgoingLight*=shade;
      // The windowed maintenance halls are sheltered from the sky.
      float hall=1.-smoothstep(1.55,2.,abs(p.x+sign(p.z)*5.1));
      hall*=step(6.,abs(p.z))*step(abs(p.z),18.)*step(p.y,1.);
      float lamp=abs(fract((abs(p.z)-6.3)/2.85+.5)-.5);
      outgoingLight+=vec3(.32,.106,.019)*hall*(.23+.72*exp(-lamp*6.));
      // Broad bounce from the lamp wells, falling into shadow at the walls.
      float vault=1.-smoothstep(5.,6.,max(abs(p.x),abs(p.z)));
      float inside=step(p.y,1.);
      float edge=abs(p.x+sign(p.z)*5.1);
      float sideLight=exp(-abs(edge-1.17)*6.);
      float ceiling=exp(-lamp*9.)*(1.-smoothstep(.42,1.18,edge));
      outgoingLight*=1.-inside*(.39*vault+.4*hall);
      outgoingLight+=hall*vec3(.39,.118,.016)*(sideLight+ceiling);
      outgoingLight+=inside*vec3(.018,.28,.42)*exp(-abs(length(p.xz)-2.34)*1.6);
      outgoingLight+=inside*vec3(.02,.31,.59)*exp(-length(vec2(p.x+sign(p.z)*5.35,abs(p.z)-25.5))*.76);
      #include <opaque_fragment>`,
        )
  }
  const deck = new T.Mesh(mergeGeometries(tiles), material)
  deck.receiveShadow = true
  scene.add(deck)
  return map
}

// Soft mist made from a single seamless noise texture. The two drifting
// samples move at different speeds to give depth below a missed crossing.
export function cloudBank(scene: T.Scene) {
  const c = paint(128),
    rand = randomSequence(441)
  const data = c.createImageData(128, 128)
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = rand() * 255
    data.data[i + 3] = 255
  }
  c.putImageData(data, 0, 0)
  const noise = texture(c)
  noise.anisotropy = 1
  noise.colorSpace = T.NoColorSpace
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  const clock = { value: 0 }
  const fog = new T.Mesh(
    new T.PlaneGeometry(205, 205),
    new T.ShaderMaterial({
      uniforms: { paint: { value: noise }, clock },
      depthWrite: false,
      transparent: true,
      vertexShader: `
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D paint;
      uniform float clock;
      varying vec2 ground;
      void main(){
        vec2 st=ground*.001;
        float haze=texture2D(paint,st+clock*.00021).r*.52+
          texture2D(paint,st*2.35-clock*.00032).r*.27+
          texture2D(paint,st*5.7+clock*.00034).r*.14+
          texture2D(paint,st*12.1).r*.07;
        vec3 mist=mix(vec3(.12,.15,.35),vec3(.72,.74,.98),smoothstep(.15,.83,haze));
        mist+=vec3(.23,.05,.01)*smoothstep(0.,35.,ground.y-ground.x);
        gl_FragColor=vec4(mist,(1.-smoothstep(37.,94.,length(ground)))*(.66+haze*.42));
        #include <colorspace_fragment>
      }`,
    }),
  )
  fog.rotation.x = -Math.PI / 2
  fog.position.y = -14
  fog.renderOrder = -2
  scene.add(fog)
  return (time: number) => {
    clock.value = time
  }
}

export function icicles(s: Shapes) {
  const rand = randomSequence(854)
  for (const k of [-1, 1]) {
    for (const [x, y, z, span] of [
      [17.5, 8.48, -21.5, 6.83],
      [18, 4.18, -6, 7.8],
      [10, 4.18, 2.67, 7.8],
      [10, -0.18, -4.91, 7.8],
      [14.5, -0.15, 22.03, 12.7],
      [17.5, 8.48, -15.19, 6.8],
    ]) {
      for (let j = 0; j < 32; j++) {
        const along = rand() - 0.5
        if (Math.abs(along) < 0.19) continue
        const h = (0.17 + rand() ** 3 * 1.65) * (1 + Math.cos(along * 19) * 0.49)
        s.cylinder(
          k * (x + along * span),
          y - h / 2,
          k * z,
          0.075 + h * 0.08,
          h,
          j % 3 ? '#a1ceef' : '#e2f5ff',
          0,
          4,
        )
      }
    }
  }
}
