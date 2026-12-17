import * as T from 'three'
import { tier, type Driver } from './simulation'

// One batch of soft wheel flares, exhaust cores and tyre smoke per visible kart.
export function afterburner(group: T.Group) {
  const effects = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 coord;
        varying vec3 tint;
        void main(){
          coord=uv*2.-1.;
          tint=instanceColor;
          vec4 center=modelViewMatrix*instanceMatrix[3];
          center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 tint;
        void main(){
          float r=dot(coord,coord);
          float haze=pow(max(0.,1.-r),3.);
          gl_FragColor=vec4(tint,haze);
          #include <colorspace_fragment>
        }`,
    }),
    36,
  )
  effects.frustumCulled = false
  group.add(effects)
  const matrix = new T.Matrix4()
  const color = new T.Color()
  const stageColors = ['#dddfff', '#0ebfff', '#ff6609', '#ea1dff']
  function flash(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tint: string,
    amount: number,
  ) {
    matrix.makeScale(w, h, 1).setPosition(x, y, z)
    effects.setMatrixAt(effects.count, matrix)
    color.set(tint).multiplyScalar(amount)
    effects.setColorAt(effects.count++, color)
  }
  return (p: Driver, time: number, rev: number, punch: number, braking: boolean) => {
    effects.count = 0
    const stage = tier(p)
    const drifting = p.drift && !p.hop && !p.air
    const smoke = rev || drifting || braking
    if (braking) flash(0, 0.89, 1.8, 1.87, 1.12, '#ff1904', 0.85)
    for (const k of [-1, 1]) {
      if (p.boost || rev) {
        const flare = p.boost ? 1 + punch * 0.68 : 0.53
        const hue = p.boost ? '#10c9ff' : '#ff8126'
        flash(k * 0.555, 0.83, 2, 1.7 * flare, 1.7 * flare, hue, 1)
        for (let i = 0; i < 5; i++) {
          const a = (i + ((time * 16) % 1)) / 5
          const r = (1 - a) * flare
          flash(
            k * 0.555,
            0.83,
            2 + a * 2.6 * flare,
            r * 0.86,
            r * 0.87,
            i > 2 ? hue : '#fffaab',
            0.89,
          )
        }
      }
      if (smoke) {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7 + time * 2.65) % 1
          const w = 0.36 + a * 1.29
          flash(
            k * (1.16 + 0.22 * Math.sin(i)) + p.drift * a,
            0.21 + a * a * 0.63,
            1.21 + a * 2.85,
            w,
            w * 0.94,
            '#e1ddff',
            0.085 * (1 - a) ** 2,
          )
        }
      }
      if (drifting && stage) {
        const r = 1.47 + stage * 0.3 + Math.sin(time * 38) * 0.18
        flash(k * 1.2, 0.24, 1.4, r, r, stageColors[stage], 1.3)
        flash(k * 1.2, 0.24, 1.42, r * 1.09, 0.17, '#ffffe4', 1)
        flash(k * 1.2, 0.24, 1.42, 0.18, r * 0.78, '#fffaae', 1)
      }
    }
    effects.visible = effects.count > 0
    if (effects.visible) {
      effects.instanceMatrix.needsUpdate = true
      if (effects.instanceColor) effects.instanceColor.needsUpdate = true
    }
  }
}
