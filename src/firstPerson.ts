import { handleWeapon } from './handling'
import { weaponTraces } from './weaponTraces'
import { throwMotion } from './grenadeMotion'
import { reach as hookReach } from './grappleView'
import * as T from 'three'
import { sound, tone } from './audio'
import { armory, paws } from './models'
import { heated, gear, canPair, heatsUp, weapons, type Weapon } from './equipment'
import { dispose } from './sculpt'
import { ventPose } from './prism'
import { ventLift } from './fluxPistol'
import { muzzle } from './muzzle'
import {
  stroke,
  drawMotion,
  SwapMotion,
  popcornMotion,
  bashMotion,
  carbineReload,
  pipMotion,
  pipSeat,
  recoilMotion,
} from './gearMotion'
import { fireflyMotion, sealAt } from './fireflyMotion'
import { novaMotion } from './novaMotion'
import { sights } from './zoom'
import { charging, shieldPercent } from './vitals'
import { handCell, type Pilot, type Shot } from './arena'
import type { DeckMotion } from './motion'

// Framing and support-hand contact are authored independently for each rig.
interface Pose {
  x: number
  y: number
  z: number
  tilt: number
  turn: number
  roll: number
  palm: [number, number, number]
}
const poses: Record<Weapon, Pose> = {
  aurora: {
    x: 0.168,
    y: -0.133,
    z: -0.42,
    tilt: 0.067,
    turn: 0.22,
    roll: 0.07,
    palm: [-0.152, -0.15, -0.54],
  },
  meteor: {
    x: 0.223,
    y: -0.151,
    z: -0.524,
    tilt: 0.065,
    turn: 0.235,
    roll: 0.04,
    palm: [-0.18, -0.23, -0.54],
  },
  dragon: {
    x: 0.154,
    y: -0.154,
    z: -0.472,
    tilt: 0.074,
    turn: 0.188,
    roll: 0.116,
    palm: [-0.16, -0.14, -0.54],
  },
  rocket: {
    x: 0.246,
    y: -0.131,
    z: -0.538,
    tilt: 0.042,
    turn: 0.231,
    roll: 0.022,
    palm: [-0.249, -0.266, -0.71],
  },
  flux: {
    x: 0.132,
    y: -0.113,
    z: -0.385,
    tilt: 0.055,
    turn: 0.242,
    roll: 0.08,
    palm: [-0.108, -0.21, 0.013],
  },
  bloom: {
    x: 0.181,
    y: -0.128,
    z: -0.49,
    tilt: -0.072,
    turn: 0.22,
    roll: 0.052,
    palm: [-0.135, -0.174, -0.433],
  },
  arc: {
    x: 0.19,
    y: -0.158,
    z: -0.46,
    tilt: 0.08,
    turn: 0.2,
    roll: 0.04,
    palm: [-0.17, -0.18, -0.55],
  },
  thorn: {
    x: 0.118,
    y: -0.12,
    z: -0.38,
    tilt: 0.085,
    turn: 0.21,
    roll: 0.075,
    palm: [-0.11, -0.24, 0.04],
  },
  striker: {
    x: 0.181,
    y: -0.15,
    z: -0.434,
    tilt: 0.081,
    turn: 0.214,
    roll: 0.052,
    palm: [-0.165, -0.18, -0.56],
  },
  pulse: {
    x: 0.168,
    y: -0.142,
    z: -0.411,
    tilt: 0.097,
    turn: 0.217,
    roll: 0.066,
    palm: [-0.165, -0.18, -0.56],
  },
  pistol: {
    x: 0.108,
    y: -0.1,
    z: -0.357,
    tilt: 0.087,
    turn: 0.217,
    roll: 0.093,
    palm: [-0.101, -0.241, 0.047],
  },
  shotgun: {
    x: 0.178,
    y: -0.149,
    z: -0.417,
    tilt: 0.092,
    turn: 0.232,
    roll: 0.119,
    palm: [-0.19, -0.168, -0.574],
  },
  sniper: {
    x: 0.17,
    y: -0.134,
    z: -0.425,
    tilt: 0.1,
    turn: 0.205,
    roll: 0.042,
    palm: [-0.133, -0.173, -0.515],
  },
  sword: {
    x: 0.237,
    y: -0.126,
    z: -0.38,
    tilt: -1.19,
    turn: 0.095,
    roll: -0.155,
    palm: [0, 0, 0],
  },
}

type Frame = {
  me: Pilot
  time: number
  dt: number
  zoom: number
  pair: number
  aspect: number
  impact: number
  shieldImpact: number
  pitchLag: number
  sway: number
  deck: DeckMotion | undefined
  visible: boolean
}

// Each grip owns its own display, recoil clock and mechanism. Mirror the
// glove and wrist motion only, leaving the lettering and counters readable.
export class FirstPersonRig {
  private hands = armory(true)
  readonly group = this.hands.group
  private gloves: ReturnType<typeof paws>
  private flash = muzzle()
  private traces: ReturnType<typeof weaponTraces>
  readonly glow = { position: new T.Vector3(), color: new T.Color(), intensity: 0 }
  private timeSinceShot = 1
  private lastShot?: Shot['kind']
  private roll = 0
  private recoil = 0
  private previousCool = 0
  private previousReload = 0
  private swap = new SwapMotion()
  private bashHit = false
  private fluxStage = 0
  constructor(
    private paint: string,
    private left: boolean,
  ) {
    this.group.add(this.flash.mesh)
    this.traces = weaponTraces(this.group, left)
    this.gloves = this.attachGloves()
    this.group.visible = false
    // Bake before play so collecting a second item cannot stall a frame.
    for (const kind of weapons) if (!left || canPair('pulse', kind)) this.hands.prepare(kind)
    this.group.traverse((child) => {
      if (child instanceof T.Mesh) child.castShadow = false
    })
  }
  private attachGloves() {
    const gloves = paws(this.paint)
    if (this.left) gloves.group.scale.x = -1
    this.group.add(gloves.group)
    return gloves
  }
  refresh() {
    this.hands.refreshPulse()
    this.group.remove(this.gloves.group)
    dispose(this.gloves.group)
    this.gloves = this.attachGloves()
  }
  get kick() {
    const t = this.timeSinceShot
    return this.recoil * Math.exp(-t * 17) * Math.cos(t * 24)
  }
  get bank() {
    return this.kick * this.roll * (this.left ? -1 : 1)
  }
  shot(shot: Shot) {
    if (shot.extra || shot.kind === 'pop' || shot.kind === 'jelly') return
    this.bashHit = shot.kind === 'melee' && (shot.hit >= 0 || !!shot.chomp)
    this.lastShot = shot.kind
    this.timeSinceShot = 0
    this.flash.fire()
    this.roll = (Math.random() - 0.5) * 0.064
    this.recoil = {
      aurora: 0.32,
      meteor: 1.06,
      dragon: 0.13,
      rocket: 1.75,
      arc: 0.53,
      thorn: 1.31,
      sniper: 1.55,
      shotgun: 1.35,
      pistol: 0.89,
      flux: shot.charged ? 1.26 : 0.48,
      bloom: 0.28,
      striker: 0.35 + 0.18 * (shot.round ?? 1),
      pulse: 0.56,
      sword: 0,
      melee: 0,
    }[shot.kind]
  }

  private audio(me: Pilot, active: Weapon, remaining: number, ammo: number) {
    const ride = me.ride >= 0
    const pan = this.left ? -0.46 : me.dual ? 0.46 : 0
    const stage =
      active === 'flux' && !ride && !me.dead
        ? Math.floor(handCell(me, 'flux', this.left).charge * 6)
        : 0
    if (stage > this.fluxStage) {
      tone(220 + stage * 80, 0.16, 360 + stage * 80, 0.034, 'triangle')
      if (stage === 6) sound('shield', 0.28, pan || 0.14, 1.53)
    }
    this.fluxStage = stage
    if (!me.dead && !ride) {
      if (remaining > this.previousReload) {
        sound('latch', 0.32, pan || -0.32, 0.68)
        sound('bolt', 0.28, pan || -0.27, 0.83, 0.085)
      }
      const duration = gear[active].reload
      const snap =
        duration *
        (active === 'rocket'
          ? 1 - sealAt
          : active === 'pistol'
            ? 1 - pipSeat
            : active === 'sniper'
              ? 0.45
              : 0.31)
      if (
        active === 'pistol' &&
        remaining &&
        this.previousReload > duration * 0.23 &&
        remaining <= duration * 0.23 &&
        !ammo
      )
        sound('latch', 0.32, pan || 0.18, 1.36)
      if (
        active === 'bloom' &&
        remaining &&
        this.previousReload > duration * 0.56 &&
        remaining <= duration * 0.56
      ) {
        tone(410, 0.31, 1080, 0.046)
        sound('bloom', 0.28, pan || 0.14, 1.43, 0.19)
      }
      if (active === 'rocket' && remaining) {
        if (this.previousReload > duration * 0.73 && remaining <= duration * 0.73)
          sound('latch', 0.42, -0.47, 0.54)
        if (this.previousReload > snap && remaining <= snap) {
          sound('impact', 0.19, -0.12, 1.52)
          tone(320, 0.18, 720, 0.024)
        }
      }
      if (
        (active === 'sniper' || active === 'pulse' || active === 'striker') &&
        remaining &&
        this.previousReload > duration * 0.145 &&
        remaining <= duration * 0.145
      )
        sound('latch', 0.42, pan || -0.2, 1.28)
      if (this.previousReload > snap && remaining <= snap && remaining && active !== 'shotgun') {
        sound('latch', 0.45, pan || -0.26, 0.83)
        sound('bolt', 0.29, pan || 0.22, 1.23, 0.14)
      }
    }
    this.previousReload = remaining
  }
  draw(frame: Frame) {
    const { me, time, dt, zoom, pair, aspect, impact, shieldImpact, pitchLag, deck, visible } =
      frame
    this.glow.intensity = 0
    const fp = this.group
    const age = this.timeSinceShot
    this.timeSinceShot += dt
    if (this.left && !me.dual) {
      this.flash.mesh.visible = false
      // Lower the previous item, even if a swap already changed both slots.
      fp.visible = fp.visible && visible && pair > 0 && !me.throwTime
      if (fp.visible) {
        fp.position.y -= dt * 2.45
        fp.rotation.z -= dt * 2.6
      }
      this.previousReload = this.fluxStage = 0
      return
    }
    const main = me.slots[this.left ? 1 - me.slot : me.slot]
    if (!this.left) this.swap.advance(main, me.dead || me.ride >= 0 ? 0 : me.swapTime, dt)
    const slot = this.swap.outgoing ?? main
    const { kind: active, ammo, reserve } = slot
    const remaining = this.left ? me.offhand.reload : me.reload
    const swap = this.swap.drawTime
    if (
      active === 'sniper' &&
      this.previousCool &&
      !me.cool &&
      !remaining &&
      ammo &&
      !me.dead &&
      me.ride < 0 &&
      !me.swapTime
    )
      sound('bolt', 0.37, 0.19, 1.48)
    this.previousCool = active === 'sniper' ? me.cool : 0
    this.audio(me, active, remaining, ammo)
    fp.visible = visible
    const restore = charging(me)
    const afterglow = me.recoverAfter > 0 ? 0.38 * (1 - me.sinceHit / me.recoverAfter) : 0
    this.gloves.shield(
      restore ? 0.68 : Math.max(shieldImpact, afterglow),
      !me.shield && !restore,
      restore ? shieldPercent(me) / 100 : -1,
    )
    const sight = sights[active]
    const nova = active === 'sword' ? novaMotion(me.nova) : undefined
    const punch = bashMotion(active, me.meleeTime)
    const cut = nova?.cut ?? 0
    const sprint = deck?.sprint ?? 0
    const sway = this.left ? -frame.sway : frame.sway
    const phase = (deck?.phase ?? 0) + (this.left ? Math.PI : 0)
    const slide = deck?.slide ?? 0
    const lean = (deck?.lean ?? 0) * (this.left ? -1 : 1)
    const lift = deck?.lift ?? 0
    fp.scale.setScalar(0.24)
    const reload = remaining ? 1 - remaining / gear[active].reload : 0
    const shotAge = this.lastShot === active ? age : Infinity
    this.flash.draw(active, shotAge, zoom)
    const { push, climb } = recoilMotion(active, shotAge)
    const recoil = this.recoil * climb
    const carbine =
      (active === 'pulse' || active === 'striker') && remaining ? carbineReload(reload) : undefined
    const launcher = active === 'rocket' ? fireflyMotion(reload, shotAge) : undefined
    const pip = active === 'pistol' ? pipMotion(reload, shotAge, ammo === 0, swap) : undefined
    const customReload =
      launcher ||
      pip ||
      carbine ||
      active === 'sniper' ||
      active === 'shotgun' ||
      active === 'bloom'
    const cant = customReload ? 0 : Math.sin(Math.PI * reload) ** 0.72
    const drawWeight = pip?.draw ?? drawMotion(swap)
    const lower =
      0.048 * cant +
      (customReload ? 0 : 0.045 * Math.sin(reload * Math.PI * 2)) +
      drawWeight * (pip ? 0.178 : 0.21)
    const cell = handCell(me, heatsUp(active) ? active : 'flux', this.left)
    if (visible) {
      this.glow.color.set(gear[active].color)
      this.glow.position.set(this.left ? 0.31 : -0.31, 0.31, -0.5)
      if (active === 'bloom') this.glow.intensity = 0.11 * stroke(reload, 0.21, 0.465, 0.93)
      if (active === 'sword') {
        this.glow.position.set(-0.15, 0.64, 0.14)
        this.glow.intensity = ammo ? 0.035 + 0.12 * (nova?.flash ?? 0) : 0
      }
    }
    this.hands.show(
      active,
      ammo,
      time,
      (nova?.flash ?? 0) + (nova && !ammo ? 0 : punch.drive),
      reload,
      shotAge,
      swap,
      cell,
      reserve,
    )
    const pistol = active === 'thorn' || active === 'pistol' || active === 'flux',
      sword = active === 'sword'
    const pose = poses[active],
      portrait = Math.max(0, 1 - aspect)
    const { grip, support } = this.gloves
    grip.rotation.set(sword ? 0.52 : -0.12, sword ? -0.61 : 0, sword ? 0.65 : 0.35)
    grip.position.set(
      sword ? 0.017 : pistol ? 0.061 : 0.115,
      sword ? -0.15 : -0.22,
      sword ? -0.007 : pistol ? 0.112 : 0.18,
    )
    support.visible = !this.left && pair < 0.44
    support.rotation.set(-0.29 - 0.62 * cant, 0.16, -0.55 - 0.22 * cant)
    support.position.set(
      pose.palm[0] - 0.24 * cant,
      pose.palm[1] - (customReload ? 0 : 0.14 * Math.sin(Math.PI * reload * 2)),
      pose.palm[2] + (pistol ? 0.18 : 0.61) * cant,
    )
    if (launcher) {
      const { reach, x, y, z, twist } = launcher
      grip.position.y = -0.365
      support.position.set(
        pose.palm[0] - 0.235 * reach + x,
        pose.palm[1] + 0.292 * reach + y,
        pose.palm[2] + 0.565 * reach + z,
      )
      support.rotation.set(
        -0.36 - 0.055 * reach,
        0.16 - 0.26 * reach,
        -0.55 - 0.025 * reach + twist * 0.52,
      )
    }
    if (pip) {
      const { reach, pull, flip, seat } = pip
      support.position.set(
        pose.palm[0] - 0.078 * pull - 0.09 * flip,
        pose.palm[1] -
          0.209 * reach -
          0.64 * pull +
          0.013 * seat +
          0.269 * flip -
          0.78 * punch.drive,
        pose.palm[2] + 0.072 * reach + 0.11 * pull + 0.124 * flip,
      )
      support.rotation.set(
        -0.29 - 0.15 * pull,
        0.16 - 0.22 * reach,
        -0.55 - 0.13 * pull + 0.34 * flip,
      )
    }
    const run = (deck?.stride ?? 0) * (1 - zoom)
    const rest = (1 - run) * (1 - zoom)
    const breath = Math.sin(time * 1.94) * 0.0021 * rest
    const drift = Math.sin(time * 0.97 + 0.7) * rest
    // Bring single rifles into the shoulder without crowding portrait or the sights.
    const shoulder =
      active === 'pulse' ||
      active === 'striker' ||
      active === 'shotgun' ||
      active === 'sniper' ||
      pistol
        ? Math.min(1, Math.max(0, (aspect - 1) * 1.9)) * (1 - zoom) * (1 - pair)
        : 0
    const handRecoil = launcher?.recoil ?? pip?.kick ?? recoil
    const travel = launcher?.recoil ?? pip?.kick ?? push * this.recoil
    fp.position.set(
      Math.min(pose.x, (launcher ? 0.225 : sword ? 0.167 : 0.143) * aspect) -
        cut * 0.298 +
        0.021 * shoulder +
        0.0022 * drift +
        (0.007 + 0.006 * sprint) * run * Math.sin(phase) -
        0.039 * sprint -
        0.012 * lean -
        0.018 * slide -
        0.026 * sway -
        0.047 * cant +
        recoil * this.roll * 0.17,
      pose.y -
        0.054 * portrait -
        lower +
        0.004 * run * Math.cos(phase * 2) -
        0.029 * slide -
        0.033 * sprint -
        0.012 * lift -
        0.026 * impact +
        breath -
        0.17 * pitchLag +
        0.007 * recoil +
        0.007 * shoulder,
      pose.z +
        travel * (launcher ? 0.076 : 0.043) +
        shoulder * (pistol ? 0.024 : 0.038) +
        0.035 * cant +
        0.025 * slide,
    )
    fp.rotation.set(
      pose.tilt +
        handRecoil * (launcher ? 0.113 : pistol ? 0.213 : 0.105) +
        0.008 * run * Math.sin(2 * phase - 0.65) -
        lower * 2.2 +
        0.04 * lift -
        0.06 * slide +
        0.12 * sprint +
        cant * 0.09 -
        pitchLag * 0.59,
      pose.turn +
        0.028 * shoulder -
        0.004 * drift -
        0.15 * portrait +
        cut * 0.11 -
        0.112 * sway +
        cant * 0.21 +
        recoil * this.roll,
      cut * 0.95 -
        pose.roll -
        0.026 * run * Math.sin(phase - 0.4) +
        0.76 * cant +
        0.19 * slide +
        0.3 * sprint -
        0.06 * lean +
        recoil * this.roll * 1.6 -
        0.23 * impact,
    )
    if (carbine) {
      const { turn, reach, pull, seat, x, y, z } = carbine
      fp.position.x += 0.043 * turn - 0.011 * seat
      fp.position.y += 0.02 * turn - 0.022 * pull + 0.014 * seat
      fp.position.z -= 0.069 * turn
      fp.rotation.x += 0.76 * turn - 0.08 * seat
      fp.rotation.y += 0.33 * turn
      fp.rotation.z -= 0.53 * turn - 0.09 * seat
      support.position.x += x - 0.028 * reach
      support.position.y += y - 0.14 * reach
      support.position.z += z + 0.414 * reach
      support.rotation.x -= 0.66 * reach
      support.rotation.z += 0.28 * reach
    }
    if (heatsUp(active)) {
      const vent = ventPose(active, cell.vent)
      const heavy = active === 'meteor'
      const plume = active === 'dragon'
      const phase = 1 - cell.vent / heated[active].ventTime
      const jet = stroke(phase, 0, 0.105, 0.37)
      const close = stroke(phase, 0.81, 0.916, 1)
      const unseat = stroke(phase, 0.03, 0.32, 0.73)
      const weight = 1 - 0.65 * zoom
      const spin = cell.charge
      this.glow.intensity = visible ? 0.09 * vent + 0.06 * jet + (plume ? 0.088 : 0.035) * spin : 0
      const lift = vent * weight
      // Unload the support wrist as the hot port opens, then slap it shut.
      fp.rotation.x += (heavy ? 0.26 : plume ? 0.35 : 0.5) * lift + 0.15 * jet - 0.121 * close
      fp.rotation.y += (heavy ? 0.32 : 0.28) * lift - 0.15 * jet
      fp.rotation.z -= (heavy ? 0.43 : plume ? 0.73 : 0.89) * lift + 0.28 * jet - 0.19 * close
      fp.position.x += (0.037 + 0.036 * portrait) * vent - 0.044 * unseat
      fp.position.y += (0.02 - 0.06 * zoom) * vent - 0.035 * jet + 0.019 * close
      fp.position.z -= (heavy ? 0.084 : 0.062) * lift - 0.023 * jet
      support.position.x -= (heavy ? 0.46 : 0.663) * vent + 0.224 * unseat
      support.position.y -= (plume ? 0.47 : heavy ? 0.16 : 0.6) * vent + 0.29 * jet
      support.position.z += 0.23 * vent
      support.rotation.z += 0.75 * vent
      if (heavy) {
        fp.position.z += 0.036 * recoil
        fp.rotation.z += 0.205 * stroke(shotAge, 0, 0.126, 0.43)
      } else if (plume) {
        fp.rotation.y += (0.032 + 0.011 * Math.sin(time * 31)) * spin
        fp.position.z += spin * (0.039 + 0.005 * Math.sin(time * 47))
        fp.rotation.z += spin * (0.14 + 0.023 * Math.cos(time * 28))
      } else {
        fp.rotation.z += spin * (ammo % 2 ? 1 : -1) * 0.096 * climb
        fp.rotation.x += 0.065 * spin * climb
      }
    }
    if (active === 'flux') {
      const lift = ventLift(cell.vent)
      const hum = cell.charge
      this.glow.intensity = visible ? 0.109 * hum + 0.055 * lift : 0
      // Keep the growing core outside the sight, including portrait zoom.
      fp.position.y += 0.018 * lift - hum * (0.008 + 0.038 * portrait + 0.021 * zoom)
      fp.position.x += 0.028 * lift + hum * (0.057 * portrait + 0.032 * zoom)
      fp.rotation.x += 0.19 * lift + 0.006 * hum * Math.sin(time * 47)
      const discharge = stroke(shotAge, 0, 0.1, 0.38) * this.recoil
      fp.rotation.z -= 0.78 * lift - 0.24 * hum + 0.19 * discharge
      fp.rotation.x += 0.17 * lift + 0.107 * discharge
      fp.rotation.y += 0.32 * lift + 0.089 * hum
      fp.position.z += 0.04 * hum - 0.058 * lift
      fp.position.x += 0.032 * hum
      support.position.x -= 0.49 * lift
      support.position.y -= 0.46 * lift
      support.rotation.z += 0.9 * lift
    }
    if (launcher) {
      const { recoil: push, lift: brace, snap } = launcher
      // Roll out to expose the pod. Keep the nose below the reticle.
      fp.rotation.x += -0.17 * brace + 0.047 * snap
      fp.rotation.y += 0.08 * brace - 0.038 * push
      fp.rotation.z += -0.39 * brace - 0.072 * push + 0.092 * snap
      fp.position.x += 0.011 * push + 0.016 * brace - 0.022 * snap
      fp.position.y += 0.017 * push + 0.026 * brace - 0.02 * snap
      fp.position.z += 0.043 * brace
    }
    if (pip) {
      const { turn, kick, flip, seat, draw } = pip
      fp.position.x += -0.007 * turn - 0.005 * flip + 0.009 * kick + 0.055 * draw
      fp.position.y += 0.107 * turn + 0.014 * seat + 0.007 * kick
      fp.position.z += -0.041 * turn - 0.015 * flip
      fp.rotation.x += 0.49 * turn + 0.115 * flip - 0.095 * seat
      fp.rotation.y += 0.39 * turn - 0.43 * flip
      fp.rotation.z += -0.55 * turn + 0.69 * flip + 0.039 * kick - 0.54 * draw
    }
    handleWeapon(fp, support, grip, slot, shotAge, reload, swap, zoom)
    if (nova) {
      const { coil, drop, block } = nova
      fp.position.x += 0.069 * coil - 0.09 * drop + 0.07 * block + 0.041 * portrait * (1 - cut)
      fp.position.y += 0.055 * coil + 0.106 * cut - 0.151 * drop
      fp.position.z += 0.045 * coil - 0.096 * cut + 0.022 * drop
      fp.rotation.x += 0.42 * cut + 0.19 * coil - 0.54 * drop
      fp.rotation.z +=
        -0.49 * coil + 0.24 * drop - 0.38 * sprint + 0.21 * cut - 0.46 * portrait * (1 - cut)
      const arc = stroke(me.nova?.age ?? Infinity, 0.111, 0.253, 0.44) * (1 - block)
      const lunge = me.nova?.opponent !== undefined
      if (lunge) {
        fp.position.y += 0.083 * arc - 0.12 * coil
        fp.position.z -= 0.106 * cut
        fp.rotation.z -= 0.81 * arc
        fp.rotation.x += 0.27 * arc
      }
      fp.position.x -= 0.112 * arc
      fp.position.y += 0.03 * coil - 0.055 * arc
      fp.rotation.y += 0.41 * arc - 0.27 * coil
      fp.rotation.x -= 0.34 * arc
      fp.rotation.z += 0.79 * arc - 0.23 * coil
      grip.rotation.z -= 0.94 * cut + 0.28
    }
    if (active === 'shotgun' && !me.dead && me.ride < 0) {
      const cross = (time: number) => shotAge < time && shotAge + dt >= time
      if (cross(0.26)) sound('latch', 0.44, -0.27, 0.69)
      if (cross(0.49)) sound('latch', 0.54, -0.17, 1.08)
      if (
        remaining &&
        popcornMotion(shotAge, reload, ammo, reserve).rounds >
          popcornMotion(shotAge, reload - dt / gear.shotgun.reload, ammo, reserve).rounds
      )
        sound('latch', 0.37, -0.3, 1.38)
    }
    if (me.meleeTime) {
      const { wind, drive, follow, pitch, yaw, roll } = punch
      fp.position.x +=
        0.062 * wind - (pistol ? 0.153 : sword ? 0.068 : 0.102) * drive - 0.08 * follow
      fp.position.y +=
        -0.084 * wind + (pistol ? 0.12 : sword ? 0.073 : 0.097) * drive + 0.041 * follow
      fp.position.z += 0.038 * wind - (pistol ? 0.16 : 0.106) * drive
      // A hit checks the hands sharply. A miss completes the full sweep.
      const stop = this.bashHit ? Math.exp(-age * 18) * Math.sin(38 * age) : 0
      fp.position.z += 0.063 * stop
      fp.rotation.x += pitch - 0.089 * stop
      fp.rotation.y += yaw
      fp.rotation.z += roll
      // Counter-rotate the wrists so the forearms still lead off the bottom edge.
      grip.rotation.x -= pitch * 0.77
      grip.rotation.z -= roll * 0.65
      support.rotation.z -= roll * 0.65
    }
    if (zoom && heatsUp(active)) {
      // Retain a little offset for the wide receiver and its raised display.
      fp.position.x *= 1 - 0.38 * zoom
      fp.position.z -= 0.055 * zoom
      fp.rotation.y -= 0.081 * zoom
      fp.rotation.x -= 0.04 * zoom
      fp.rotation.z *= 1 - 0.5 * zoom
    } else if (zoom && pistol) {
      fp.position.x -= zoom * 0.041
      fp.position.y += zoom * 0.027
      fp.position.z -= zoom * 0.122
      fp.rotation.y -= zoom * 0.072
    } else if (zoom) {
      // Shoulder the carbine and shotgun. Lift the other rigs into the sight
      // line, then clear the glass as the visor takes over.
      const rise = Math.sin(zoom * Math.PI)
      fp.position.x *= 1 - zoom
      fp.rotation.y *= 1 - zoom
      fp.rotation.z *= 1 - zoom
      fp.position.y += rise * 0.028
      if (sight.open) {
        fp.position.y += zoom * (active === 'pulse' || active === 'striker' ? 0.008 : 0.004)
        fp.position.z -= zoom * 0.038
      } else {
        fp.position.y -= zoom * zoom * 0.3
        fp.rotation.x -= zoom * zoom * 0.38
      }
    }
    if (nova) {
      // The free gauntlet balances the swing independently of the blade.
      const undo = fp.quaternion.clone().invert()
      support.position
        .set(
          -Math.min(0.135, 0.135 * aspect) + 0.014 * run * Math.sin(phase),
          -0.172 - 0.106 * sprint - 0.068 * cut - 0.112 * punch.drive + 0.042 * nova.coil + breath,
          -0.401 - 0.06 * nova.coil,
        )
        .sub(fp.position)
        .applyQuaternion(undo)
        .multiplyScalar(1 / fp.scale.x)
      support.rotation.set(-0.49, 0.12, -0.56 + 0.07 * run)
      support.quaternion.premultiply(undo)
    }

    if (pair > 0) {
      // Let the support hand leave the fore-end before the second grip rises.
      support.position.y -= 2.4 * pair
      const spread = Math.min(1, aspect / 1.5)
      fp.position.x += pair * spread * (pistol ? 0.089 : 0.061)
      fp.position.y -= pair * (pistol ? 0.022 : 0.01)
      fp.position.z -= pair * (0.025 + portrait * 0.135)
      fp.rotation.y += pair * (spread * 0.06 - portrait * 0.18)
      fp.rotation.z -= 0.08 * pair
      // Bring the knuckles around the exposed grip once the other palm lifts.
      grip.position.x -= pair * (pistol ? 0.042 : 0.121)
      grip.position.z -= pair * (pistol ? 0.055 : 0.126)
      grip.rotation.y += pair * 0.26
      // Paired reloads roll outwards so the sight line stays open.
      fp.position.x += pair * spread * (0.068 * cant + 0.055 * (pip?.turn ?? 0))
      fp.rotation.y -= pair * (0.14 * cant + 0.37 * (pip?.turn ?? 0))
      fp.position.y -= pair * 0.053 * (pip?.turn ?? 0)
    }
    if (deck) {
      const airborne = Math.abs(deck.lift) * (1 - zoom)
      const inertia = (1 - zoom) * (1 - 0.8 * drawWeight)
      fp.position.y -= 0.018 * airborne + 0.013 * deck.impact * inertia
      fp.rotation.x -= 0.055 * airborne
      fp.rotation.z += 0.11 * deck.lift * (drawWeight + reload) * (1 - zoom)
      fp.position.x -= deck.inertia * 0.022 * inertia
      fp.rotation.y += deck.inertia * 0.087 * inertia
    }
    // Sweep the old muzzle down and out before the next grip comes up.
    // Keep this after sight alignment so swapping out of ADS also clears the glass.
    const tuck = this.swap.lower
    const draw = Math.max(0, drawWeight)
    fp.position.x += 0.083 * tuck + 0.048 * draw
    fp.position.y -= 0.245 * tuck + 0.035 * draw * draw
    fp.position.z += 0.062 * tuck + 0.049 * draw
    fp.rotation.x -= 0.385 * tuck
    fp.rotation.z -= 0.41 * tuck
    fp.rotation.y += 0.19 * tuck
    const hook = hookReach(me.grapple)
    if (hook) {
      const lower = hook * (this.left || (!me.cool && !me.reload) ? 1 : 0.18)
      fp.position.y -= 0.32 * lower
      fp.rotation.x -= 0.47 * lower
      fp.rotation.z -= 0.22 * lower
      support.visible = false
    }
    if (!this.left && me.throwTime) {
      const { lower, reach, drive } = throwMotion(me.throwTime)
      fp.position.x += (0.13 + 0.032 * drive) * lower
      fp.position.y -= 0.107 * lower
      fp.position.z += 0.048 * lower
      fp.rotation.x -= 0.29 * lower
      fp.rotation.z -= 0.35 * lower
      support.position.y -= 1.94 * reach
      support.position.x -= 0.54 * reach
      support.visible = support.visible && reach < 0.96
    }
    if (this.left) {
      const draw = 1 - pair
      fp.position.x = -fp.position.x - draw * 0.081
      fp.position.y -= draw * 0.34
      fp.rotation.x -= draw * 0.42
      fp.rotation.y *= -1
      fp.rotation.z = -fp.rotation.z - draw * 0.66
    }
    this.traces(
      active,
      shotAge,
      dt,
      active === 'sword' && ammo ? (me.nova?.age ?? Infinity) : Infinity,
      zoom,
    )
  }
}
