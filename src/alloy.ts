import * as T from 'three'
import { paint, randomSequence } from './surface'

// Inset maintenance covers and rolled seams, with a second channel of
// independent brushed grain to break up specular highlights.
export function alloy() {
  const c = paint(1024),
    rng = randomSequence(4866)
  c.fillStyle = '#888'
  c.fillRect(0, 0, 1024, 1024)
  function seam(x: number, y: number, w: number, h: number, cut: number) {
    const path = new Path2D()
    path.moveTo(x + cut, y)
    path.lineTo(x + w - cut, y)
    path.lineTo(x + w, y + cut)
    path.lineTo(x + w, y + h - cut)
    path.lineTo(x + w - cut, y + h)
    path.lineTo(x + cut, y + h)
    path.lineTo(x, y + h - cut)
    path.lineTo(x, y + cut)
    path.closePath()
    c.save()
    c.shadowBlur = 9
    c.shadowColor = '#080a1090'
    c.fillStyle = rng() > 0.5 ? '#919191' : '#7e7e7e'
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill draws a Path2D.
    c.fill(path)
    c.translate(0, 2)
    c.lineWidth = 3
    c.strokeStyle = '#c2c2c2'
    c.stroke(path)
    c.translate(0, -2)
    c.strokeStyle = '#2e2e2e'
    c.stroke(path)
    c.restore()
    for (const u of [x + 12, x + w - 12])
      for (const v of [y + 13, y + h - 13]) {
        c.fillStyle = '#d2d2d2'
        c.fillRect(u - 3, v - 2, 6, 6)
        c.fillStyle = '#373737'
        c.fillRect(u - 3, v - 3, 6, 6)
      }
  }
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 512,
      y = (i >> 1) * 512
    seam(x + 2, y + 2, 508, 508, 16)
    seam(x + 32, y + 38, 448, i === 2 ? 192 : 324, 31)
    if (i === 2) seam(x + 32, y + 248, 448, 114, 10)
    for (let j = 0; j < 10; j++) {
      c.fillStyle = '#484848'
      c.fillRect(x + 48 + j * 13, y + 401, 7, 43)
      c.fillStyle = '#afafaf'
      c.fillRect(x + 48 + j * 13, y + 444, 7, 2)
    }
    c.fillStyle = '#646464'
    c.fillRect(x + 195, y + 420, 276, 2)
    c.fillStyle = '#b9b9b9'
    for (let j = 0; j < 6; j++) c.fillRect(x + 367 + j * 17, y + 390, 11, 6)
  }
  for (let i = 0; i < 7000; i++) {
    const x = rng() * 1024,
      y = rng() * 1024,
      angle = rng() * Math.PI
    const l = 2 + Math.pow(rng(), 6) * 80
    c.strokeStyle = i % 2 ? '#ffffff4d' : '#11111165'
    c.lineWidth = 0.25 + rng()
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + l * Math.cos(angle), y + l * Math.sin(angle))
    c.stroke()
  }
  const image = c.getImageData(0, 0, 1024, 1024)
  for (let i = 0; i < image.data.length; i += 4) {
    const brush = rng()
    image.data[i] += Math.round(30 * brush - 15)
    image.data[i + 1] = 255 * brush
    image.data[i + 2] = 255 * rng()
  }
  c.putImageData(image, 0, 0)
  const metal = new T.CanvasTexture(c.canvas)
  metal.wrapS = metal.wrapT = T.RepeatWrapping
  metal.anisotropy = 4
  return metal
}

// Box projection keeps a consistent texel size on both flat sides and treads.
export function cladBase(
  mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  metal: T.CanvasTexture,
) {
  const mat = mesh.material
  mat.map = metal
  const p = mesh.geometry.attributes['position'],
    n = mesh.geometry.attributes['normal']
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const wall = Math.abs(n.getX(i)) > 0.65
    uv[2 * i] = (wall ? p.getZ(i) : p.getX(i)) * 0.17
    uv[2 * i + 1] = (Math.abs(n.getY(i)) > 0.65 ? p.getZ(i) : p.getY(i)) * 0.17
  }
  mesh.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const armor = mat.onBeforeCompile.bind(mat)
  mat.customProgramCacheKey = () => 'sunspire-cladding'
  mat.onBeforeCompile = (shader, renderer) => {
    armor(shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', 'vec3 panel=texture2D(map,vMapUv).rgb;')
      .replace(
        '#include <lights_physical_fragment>',
        `
      float dust=1.-smoothstep(.0,1.1,local.y);
      diffuseColor.rgb*=clamp(.17+panel.r*1.52,.26,1.34);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.145,.07),dust*(.23+.36*panel.g));
      roughnessFactor=mix(roughnessFactor+(panel.g-.5)*.16,.85,dust*.72);
      metalnessFactor*=1.-dust*.7;
      #include <lights_physical_fragment>
    `,
      )
  }
}
