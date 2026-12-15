import { fluxBolt, ventLift } from './fluxPistol'
import { CrystalField } from './starbloom'
import { details } from './valleyDetails'
import { skyEvents } from './skyEvents'
import { wildlifeView } from './wildlifeView'
import { landmarks } from './landmarks'
import { sandBlocks } from './valley'
import { syncLift, valleySites } from './valleySites'
import { parade } from './parade'
import { chompView } from './chompView'
import { objectives, type Marker } from './objectiveView'
import { syncWalls } from './basinSystems'
import { RenderScale } from './performance'
import { Zoom, sights } from './zoom'
import { optics } from './optics'
import { ship, podZ, overGap } from './shipLayout'
import { novaCamera } from './princess'
import type { NovaSpeech } from './novaSpeech'
import { CampaignView } from './campaignView'
import { ridgeGates, type RidgeGate } from './basinLayout'
import { wingAngle } from './kestrelView'
import { distantVehicle, vehicleModel, cometTrail } from './motors'
import { rides, openSeat, seatNames, boardingRange } from './vehicles'
import { charging, flashDuration, healthPercent, shieldPercent } from './vitals'
import { arenaRadius, arenaDepth } from './roster'
import { novaMotion } from './novaMotion'
import { bashMotion, pipMotion, pipSeat } from './gearMotion'
import { fireflyMotion, sealAt } from './fireflyMotion'
import { rangerFit } from './rangerFit'
import { danceCamera } from './dance'
import { footfall } from './footfall'
import { prepareRanger } from './rangerAssets'
import { dispose } from './sculpt'
import { animate, DeckMotion, Motion } from './motion'
import * as T from 'three'
import { hamster, distantPilot } from './hamster'
import { armory, padModel, paws, orbModel } from './models'
import { gear, weapons, type Weapon } from './equipment'
import { makePads } from './combat'
import { world } from './world'
import {
  camera,
  detectionRange,
  terrain,
  trace,
  pt,
  add,
  type State,
  type Shot,
  type Point,
  type Input,
} from './game'
import { basin, coast, ctfMode, armorColor, type Options } from './catalog'
import { sound, tone } from './audio'
import { Effects } from './effects'
import { inlet } from './cove'

const vec = (p: Point) => new T.Vector3(p.x, p.y, p.z)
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
    x: 0.165,
    y: -0.163,
    z: -0.411,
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
export class View {
  scene = new T.Scene()
  zoom = new Zoom()
  lens = new T.PerspectiveCamera(67, 1, 0.05, 190)
  renderer: T.WebGLRenderer
  pilots = new Map<
    number,
    ReturnType<typeof hamster> & {
      armorTeam: number
      skin: number
      motion: Motion
      contact: ReturnType<typeof footfall>
      distant: ReturnType<typeof distantPilot> | undefined
    }
  >()
  gates: RidgeGate[] = []
  arena: ReturnType<typeof world>
  blocks
  private readonly optics: ReturnType<typeof optics>
  private effects: Effects
  speaker: number | undefined
  private campaign?: CampaignView
  private details?: ReturnType<typeof details>
  private skyEvents?: ReturnType<typeof skyEvents>
  private wildlife?: ReturnType<typeof wildlifeView>
  private landmarks?: ReturnType<typeof landmarks>
  private parade?: ReturnType<typeof parade>
  private chomp?: ReturnType<typeof chompView>
  private markers?: ReturnType<typeof objectives>
  objectives: Marker[] = []
  private link?: ReturnType<typeof novaCamera>
  private scale = new RenderScale()
  private lastShadow = -Infinity
  private lastReflection = -Infinity
  get highRefresh() {
    return this.scale.highRefresh
  }
  private chaseDistance = 0
  private dash = 0
  private jet = false
  private timeSinceShot = 1
  private lastShot?: Shot['kind']
  private roll = 0
  private lastPitch = 0
  private pitchLag = 0
  private previousReload = 0
  private readonly crowded: boolean
  private readonly sceneryCount: number
  private readonly aboard: boolean
  private readonly deck = new DeckMotion()
  private readonly coastal: boolean
  recoil = 0
  hands = armory(true)
  private gloves: ReturnType<typeof paws>
  private destroyed = false
  fleet: ReturnType<typeof vehicleModel>[] = []
  private distant: T.Group[] = []
  pads: ReturnType<typeof padModel>[] = []
  private crystals = new CrystalField()
  orbs = new Map<number, ReturnType<typeof orbModel>>()
  padLabels: { name: string; x: number; y: number; color: string }[] = []
  private previousMelee = 0
  private lastNovaAge = Infinity
  private fluxStage = 0
  private lastGear?: Weapon
  private bashHit = false
  constructor(
    public canvas: HTMLCanvasElement,
    config: Options,
    public id: number,
  ) {
    this.effects = new Effects(
      this.scene,
      id,
      config.map === coast ? arenaRadius(config.players) : 0,
    )
    this.crowded = !config.campaign && config.map === basin && config.players >= 6
    this.coastal = config.map === coast
    this.aboard = config.map === ship
    if (this.aboard) {
      this.link = novaCamera()
    }
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.optics = optics(this.aboard, this.renderer)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    const radius = arenaRadius(config.players, config.map)
    if (config.map === basin) {
      this.lens.far = 520
      this.gates = ridgeGates(radius)
    }
    this.blocks = terrain(config.map, radius, !!config.campaign)
    this.arena = world(this.scene, config.map, this.blocks, config.mode, radius)
    this.sceneryCount = this.scene.children.length
    if (config.campaign)
      this.campaign = new CampaignView(
        this.scene,
        config.map,
        radius,
        arenaDepth(radius, config.map),
        this.blocks,
        this.effects,
        config.campaign.mission,
      )
    this.pads = makePads(this.blocks, config.map, radius).map((pad) => padModel(pad))
    for (const pad of this.pads) this.scene.add(pad.base)
    this.scene.add(this.lens, this.crystals.mesh)
    const paint = armorColor(config.skin, config.mode === ctfMode ? id % 2 : -1)
    this.gloves = paws(paint)
    this.hands.group.add(this.gloves.group)
    prepareRanger(() => {
      if (this.destroyed) return
      this.hands.refreshPulse()
      this.hands.group.remove(this.gloves.group)
      dispose(this.gloves.group)
      this.gloves = paws(paint)
      this.hands.group.add(this.gloves.group)
    })
    this.lens.add(this.hands.group)
    // Bake the detailed models before play. First swaps and pickups used to
    // build their geometry and vertex occlusion inside the frame callback.
    for (const kind of weapons) this.hands.prepare(kind)
    this.hands.group.traverse((child) => {
      if (child instanceof T.Mesh) child.castShadow = false
    })
    this.resize()
    window.addEventListener('resize', this.resize)
  }
  resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas
    // Reserve headroom for the full team and valley scenery on high-refresh screens.
    const pixels = this.crowded && this.highRefresh ? 940_000 : this.scale.pixelBudget
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.5, Math.sqrt(pixels / (w * h))) * this.scale.value,
    )
    this.renderer.setSize(w, h, false)
    this.lens.aspect = w / h
    this.lens.updateProjectionMatrix()
  }
  shot(shot: Shot) {
    this.effects.push(shot)
    if (shot.id !== this.id || shot.extra || shot.kind === 'pop' || shot.kind === 'jelly') return
    this.bashHit = shot.kind === 'melee' && (shot.hit >= 0 || !!shot.chomp)
    this.lastShot = shot.kind
    this.timeSinceShot = 0
    this.roll = (Math.random() - 0.5) * 0.064
    this.recoil = {
      rocket: 1.75,
      sniper: 1.55,
      shotgun: 1.35,
      pistol: 0.89,
      flux: shot.charged ? 1.26 : 0.48,
      bloom: 0.28,
      pulse: 0.56,
      sword: 0,
      melee: 0,
    }[shot.kind]
  }
  draw(
    state: State,
    view: Input,
    dt: number,
    time: number,
    speech?: NovaSpeech,
    frame?: HTMLElement,
  ) {
    if (state.valley) syncLift(this.blocks, state.valley.clock, valleySites(state.radius).mine.y)
    if (state.systems) syncWalls(this.blocks, state.systems)
    if (this.scale.advance(dt)) this.resize()
    const me = state.players[this.id]
    const ride = state.vehicles[me.ride]
    const active = me.slots[me.slot].kind
    const sight = sights[active]
    const wasAiming = this.zoom.aiming
    const dance =
      me.dance && !ride && !me.dead && !state.campaign?.rescued
        ? danceCamera(me, view.yaw, this.blocks, this.lens.aspect)
        : undefined
    const disabled = !!(dance || ride || me.dead || state.campaign?.rescued || state.winner >= 0)
    this.zoom.advance(active, me.zoom, dt, disabled)
    const zoom = this.zoom.amount
    if (this.zoom.aiming !== wasAiming && !disabled && sight.pitch) {
      if (this.zoom.aiming) tone(sight.pitch * 0.48, sight.enter, sight.pitch, 0.033, 'triangle')
      else tone(sight.pitch, sight.exit, sight.pitch * 0.45, 0.02)
    }
    // Keep the road visible over the rear rider. Only the driver has a centered chase view.
    const driving = ride?.kind === 'buggy' && me.seat === 'driver'
    const pitch = driving ? T.MathUtils.clamp(view.pitch - 0.14, -1.15, 0.18) : view.pitch
    const airframe = ride?.airframe
    const speed = airframe ? Math.hypot(ride.v.x, ride.v.z) : 0
    // Keep the crosshair on the live look ray. Ease the boom out after
    // clearing a wall, but pull it in immediately if cover blocks the view.
    const desired = airframe
      ? Math.max(9.2, 5.95 / this.lens.aspect) +
        Math.min(1.25, speed * 0.031) +
        airframe.boost * 0.72
      : 7.3
    if (!airframe) this.chaseDistance = 0
    const boom = this.chaseDistance
      ? this.chaseDistance + (desired - this.chaseDistance) * (1 - Math.exp(-7 * dt))
      : desired
    const { eye, focus, boomLength } = camera(
      { ...me, yaw: view.yaw, pitch, zoom: zoom === 1 },
      this.blocks,
      driving ? ride.p : undefined,
      boom,
    )
    if (airframe) this.chaseDistance = boomLength ?? 0
    if (zoom && zoom < 1 && !me.first) {
      eye.x += (focus.x - eye.x) * zoom
      eye.y += (focus.y - eye.y) * zoom
      eye.z += (focus.z - eye.z) * zoom
    }
    const movement = this.pilots.get(me.id)?.motion
    this.deck.advance(me, dt, view.yaw)
    const deck = ride ? undefined : this.deck
    const impact = airframe
      ? 0
      : (deck?.impact ?? (movement ? Math.sin(movement.landing * Math.PI) * movement.landing : 0))
    const sway = movement?.turn ?? 0
    const phase = deck?.phase ?? movement?.phase ?? 0
    const slide = deck?.slide ?? 0
    const lean = deck?.lean ?? 0
    const lift = deck?.lift ?? 0
    this.lens.position.copy(vec(eye))
    this.lens.position.y += (deck?.offset ?? -impact * 0.115) * (1 - zoom)
    const rescueTime = state.campaign?.rescued ?? 0
    const reveal = T.MathUtils.smoothstep(rescueTime, 0, 0.87)
    const boost = driving
      ? Math.min(10, Math.hypot(ride.v.x, ride.v.z) * 0.36)
      : airframe
        ? Math.min(5, speed * 0.18) + 7 * airframe.boost
        : (deck?.fovBoost ?? (me.dash > 2 ? 14 : me.jet ? 5 : 0))
    const nova = active === 'sword' ? novaMotion(me.nova) : undefined
    const surge = me.nova && (me.nova.x || me.nova.z) ? (nova?.coil ?? 0) * 4 : 0
    const targetFov = dance
      ? Math.max(52, Math.min(96, (2 * Math.atan2(1.92, dance.distance) * 180) / Math.PI))
      : surge + (this.lens.aspect < 1 ? 86 : this.coastal && me.first ? 59 : 72) + boost
    this.lens.zoom = this.zoom.power
    this.lens.fov +=
      (targetFov - this.lens.fov) * (airframe ? 1 - Math.exp(-6 * dt) : Math.min(1, dt * 10))
    this.lens.updateProjectionMatrix()
    // Place the main kick in the hand rig. Keep the camera close to the aim ray.
    const age = this.timeSinceShot,
      strength = this.recoil
    const recoil = strength * Math.exp(-age * 17) * Math.cos(age * 24)
    const settle = strength * Math.sin(age * 31) * Math.exp(-age * 12)
    this.timeSinceShot += dt
    this.pitchLag = T.MathUtils.clamp(
      (this.pitchLag + view.pitch - this.lastPitch) * Math.exp(-dt * 13),
      -0.07,
      0.07,
    )
    this.lastPitch = view.pitch
    this.lens.rotation.order = 'YXZ'
    this.lens.rotation.set(
      pitch + recoil * (0.007 - 0.005 * zoom) - (deck ? 0 : impact * 0.015 * (1 - zoom)),
      -view.yaw,
      airframe
        ? -airframe.bank * 0.061
        : (1 - zoom) * (-0.024 * sway + recoil * this.roll * 0.23 - lean * (0.012 + slide * 0.01)),
    )

    if (dance) {
      this.lens.position.copy(vec(dance.eye))
      this.lens.lookAt(vec(dance.focus))
    }
    // Keep the first-person perspective while lowering the hands to see Nova.
    if (this.aboard && state.campaign?.stage === 3 && state.campaign.roomTime < 0.72) {
      const t = state.campaign.roomTime
      const jolt = Math.exp(-5 * t)
      this.lens.rotation.z += Math.sin(t * 46) * 0.045 * jolt
      this.lens.position.y += Math.sin(t * 33) * 0.15 * jolt
    }
    if (reveal) {
      const offset = new T.Vector3(0, 1.96, podZ + 0.38).sub(this.lens.position)
      const yaw = Math.atan2(offset.x, -offset.z) - me.yaw
      const pitch = Math.atan2(offset.y, Math.hypot(offset.x, offset.z))
      this.lens.rotation.set(
        T.MathUtils.lerp(me.pitch, pitch, reveal),
        -me.yaw - reveal * Math.atan2(Math.sin(yaw), Math.cos(yaw)),
        0,
      )
    }
    const fp = this.hands.group
    const punch = bashMotion(active, me.meleeTime)
    const cut = nova?.cut ?? 0
    if (!ride && !me.dead && nova) {
      if (this.lastGear !== 'sword' && me.slots[me.slot].ammo) {
        tone(215, 0.22, 945, 0.047, 'triangle')
        sound('latch', 0.28, 0.27, 1.52)
      }
      if (me.nova && me.nova.age < this.lastNovaAge) sound('boost', 0.32, 0.25, 1.33)
    }
    const stage = active === 'flux' && !ride && !me.dead ? Math.floor(me.flux.charge * 6) : 0
    if (stage > this.fluxStage) {
      tone(220 + stage * 80, 0.16, 360 + stage * 80, 0.034, 'triangle')
      if (stage === 6) sound('shield', 0.28, 0.14, 1.53)
    }
    this.fluxStage = stage
    this.lastGear = active
    this.lastNovaAge = me.nova?.age ?? Infinity
    const sprint = deck?.sprint ?? 0
    if (me.meleeTime > this.previousMelee && !ride && !me.dead) sound('boost', 0.17, 0.22, 1.58)
    this.previousMelee = me.meleeTime
    fp.visible = !dance && !ride && me.first && (sight.open || zoom < 1) && !me.dead && reveal < 1
    if (fp.visible) {
      const restore = charging(me)
      this.gloves.shield(
        restore ? 0.69 : Math.max(0, 1 - me.sinceHit / flashDuration),
        !me.shield && !restore,
        restore ? shieldPercent(me) / 100 : -1,
      )
    }
    if (!me.dead && !ride) {
      if (me.dash > this.dash || (me.jet && !this.jet)) sound('boost', 0.32)
      if (deck) {
        const wet = this.coastal && me.p.y < 0.15 && inlet(me.p.x, me.p.z, state.radius) > 0
        if (deck.takeoff) {
          sound('step', 0.21, 0, 1.06)
          sound('boost', 0.09, 0, 1.9)
        }
        if (deck.landing) {
          sound(wet ? 'splash' : 'step', 0.38 * deck.landing, 0, 0.72)
          sound('impact', 0.26 * deck.landing, 0, 0.72, 0.024)
        }
        if (deck.footstep)
          sound(
            wet ? 'splash' : 'step',
            0.14 + deck.sprint * 0.042,
            phase < Math.PI ? 0.21 : -0.21,
            0.93 + Math.random() * 0.1,
          )
      }
      if (me.reload > this.previousReload) sound('latch', 0.32, -0.32, 0.68)
      const duration = gear[active].reload
      const snap =
        duration * (active === 'rocket' ? 1 - sealAt : active === 'pistol' ? 1 - pipSeat : 0.31)
      if (
        active === 'pistol' &&
        me.reload &&
        this.previousReload > duration * 0.23 &&
        me.reload <= duration * 0.23 &&
        !me.slots[me.slot].ammo
      )
        sound('latch', 0.32, 0.18, 1.36)
      if (
        active === 'bloom' &&
        me.reload &&
        this.previousReload > duration * 0.56 &&
        me.reload <= duration * 0.56
      ) {
        tone(410, 0.31, 1080, 0.046)
        sound('bloom', 0.28, 0.14, 1.43, 0.19)
      }
      if (active === 'rocket' && me.reload) {
        if (this.previousReload > duration * 0.73 && me.reload <= duration * 0.73)
          sound('latch', 0.42, -0.47, 0.54)
        if (this.previousReload > snap && me.reload <= snap) {
          sound('impact', 0.19, -0.12, 1.52)
          tone(320, 0.18, 720, 0.024)
        }
      }
      if (this.previousReload > snap && me.reload <= snap && me.reload)
        sound('latch', 0.45, -0.26, 0.83)
    }
    this.previousReload = me.reload
    this.jet = me.jet
    this.dash = me.dash
    fp.scale.setScalar(0.24)
    const reload = me.reload ? 1 - me.reload / gear[active].reload : 0
    const shotAge = this.lastShot === active ? age : Infinity
    const launcher = active === 'rocket' ? fireflyMotion(reload, shotAge) : undefined
    const ammo = me.slots[me.slot].ammo
    const pip =
      active === 'pistol' ? pipMotion(reload, shotAge, ammo === 0, me.swapTime) : undefined
    const cant = launcher || pip ? 0 : Math.sin(Math.PI * reload) ** 0.72
    const lower =
      0.33 * reveal +
      0.048 * cant +
      (launcher || pip ? 0 : 0.045 * Math.sin(reload * Math.PI * 2)) +
      (pip ? pip.draw * 0.178 : me.swapTime * 0.56)
    this.hands.show(
      active,
      ammo,
      time,
      (nova?.flash ?? 0) + (nova && !ammo ? 0 : punch.drive),
      reload,
      shotAge,
      me.swapTime,
      me.flux,
    )
    const pistol = active === 'pistol' || active === 'flux',
      sword = active === 'sword'
    const pose = poses[active],
      portrait = Math.max(0, 1 - this.lens.aspect)
    const { grip, support } = this.gloves
    grip.rotation.set(sword ? 0.52 : -0.12, sword ? -0.61 : 0, sword ? 0.65 : 0.35)
    grip.position.set(
      sword ? 0.017 : pistol ? 0.061 : 0.115,
      sword ? -0.15 : -0.22,
      sword ? -0.007 : pistol ? 0.112 : 0.18,
    )
    support.visible = true
    support.rotation.set(-0.29 - 0.62 * cant, 0.16, -0.55 - 0.22 * cant)
    support.position.set(
      pose.palm[0] - 0.24 * cant,
      pose.palm[1] - 0.14 * Math.sin(Math.PI * reload * 2),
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
    const breath = Math.sin(time * 2.15) * 0.0017
    const handRecoil = launcher?.recoil ?? pip?.kick ?? recoil
    fp.position.set(
      Math.min(pose.x, (launcher ? 0.225 : sword ? 0.167 : 0.143) * this.lens.aspect) -
        cut * 0.298 +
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
        0.17 * this.pitchLag +
        0.005 * settle,
      pose.z +
        handRecoil * (launcher ? 0.076 : 0.036) +
        settle * 0.01 +
        0.035 * cant +
        0.025 * slide,
    )
    fp.rotation.set(
      pose.tilt +
        handRecoil * (launcher ? 0.113 : pistol ? 0.213 : 0.105) +
        settle * 0.045 -
        lower * 2.2 +
        0.04 * lift -
        0.06 * slide +
        0.12 * sprint +
        cant * 0.09 -
        this.pitchLag * 0.59,
      pose.turn - 0.15 * portrait + cut * 0.11 - 0.112 * sway + cant * 0.21 + recoil * this.roll,
      cut * 0.95 -
        pose.roll -
        0.026 * run * Math.sin(phase) +
        0.76 * cant +
        0.19 * slide +
        0.3 * sprint -
        0.06 * lean +
        recoil * this.roll * 1.6 -
        0.23 * impact,
    )
    if (active === 'flux') {
      const lift = ventLift(me.flux.vent)
      const hum = me.flux.charge
      // Keep the growing core outside the sight, including portrait zoom.
      fp.position.y += 0.018 * lift - hum * (0.008 + 0.038 * portrait + 0.021 * zoom)
      fp.position.x += 0.028 * lift + hum * (0.057 * portrait + 0.032 * zoom)
      fp.rotation.x += 0.19 * lift + 0.006 * hum * Math.sin(time * 47)
      fp.rotation.z -= 0.36 * lift + 0.085 * hum
      support.position.x -= 0.49 * lift
      support.position.y -= 0.078 * lift
      support.rotation.z += 0.9 * lift
    }
    if (active === 'bloom') {
      const snap = Math.max(0, 1 - shotAge / 0.125)
      fp.position.y += 0.079 * cant + 0.003 * snap
      fp.rotation.z += -0.51 * cant + (ammo % 2 ? 1 : -1) * 0.037 * snap
      fp.rotation.x += 0.093 * cant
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
    if (nova) {
      const { coil, drop, block } = nova
      fp.position.x += 0.069 * coil - 0.09 * drop + 0.07 * block + 0.041 * portrait * (1 - cut)
      fp.position.y += 0.055 * coil + 0.106 * cut - 0.151 * drop
      fp.position.z += 0.045 * coil - 0.096 * cut + 0.022 * drop
      fp.rotation.x += 0.42 * cut + 0.19 * coil - 0.54 * drop
      fp.rotation.z +=
        -0.49 * coil + 0.24 * drop - 0.38 * sprint + 0.21 * cut - 0.46 * portrait * (1 - cut)
      grip.rotation.z -= 0.74 * cut + 0.28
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
    if (zoom && pistol) {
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
        fp.position.y += zoom * (active === 'pulse' ? 0.008 : 0.004)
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
          -Math.min(0.135, 0.135 * this.lens.aspect) + 0.014 * run * Math.sin(phase),
          -0.172 - 0.106 * sprint - 0.068 * cut - 0.112 * punch.drive + 0.042 * nova.coil + breath,
          -0.401 - 0.06 * nova.coil,
        )
        .sub(fp.position)
        .applyQuaternion(undo)
        .multiplyScalar(1 / fp.scale.x)
      support.rotation.set(-0.49, 0.12, -0.56 + 0.07 * run)
      support.quaternion.premultiply(undo)
    }
    this.lens.updateMatrixWorld()
    if (state.systems || state.ctf) {
      this.markers ??= objectives(this.scene, state)
      this.objectives = this.markers(state, this.id, this.lens, time)
    }
    if (state.valley && state.chomp) {
      this.parade ??= parade(this.scene)
      this.parade(state)
      this.landmarks ??= landmarks(this.scene, state.radius)
      this.landmarks(state, this.id, this.lens)
      this.details ??= details(this.scene, state.radius)
      this.details(state, this.id)
      this.skyEvents ??= skyEvents(this.scene, state.radius)
      this.skyEvents(state)
      this.wildlife ??= wildlifeView(this.scene, state.radius)
      this.wildlife(state, this.id)
    }
    if (state.chomp) {
      this.chomp ??= chompView(this.scene)
      this.chomp(state.chomp, time, vec(state.chomp.p).distanceTo(vec(me.p)))
    }
    this.effects.update(dt, this.lens, fp, view.yaw)
    this.padLabels = []
    if (!ride && !me.dead && !me.zoom)
      for (const { entry } of this.gates) {
        const here = vec(me.p).distanceTo(vec(entry))
        if (here > 26 || here < 2) continue
        const screen = vec(add(entry, pt(0, 2.25))).project(this.lens)
        if (Math.abs(screen.z) < 1 && Math.abs(screen.x) < 0.88 && Math.abs(screen.y) < 0.8)
          this.padLabels.push({
            name: 'Ridge gate',
            color: '#94ffeb',
            x: 50 + 50 * screen.x,
            y: 50 - 50 * screen.y,
          })
      }
    state.vehicles.forEach((v, index) => {
      let model = this.fleet[index]
      if (!model) {
        model = vehicleModel(v.kind)
        this.fleet[index] = model
        this.scene.add(model.group)
      }
      if (v.wait && model.group.visible && v.wait > 9.6) {
        const center = add(v.p, pt(0, 1.04))
        this.effects.push({
          kind: v.kind === 'skimmer' ? 'jelly' : 'pop',
          start: center,
          end: center,
          id: -1,
          hit: -1,
          ko: false,
        })
      }
      // Parked planes have no active flight effects or moving surfaces.
      const detailRange = v.airframe && !v.airframe.clearance && !v.boost ? 52 : 86
      const far =
        !!state.valley &&
        this.lens.position.distanceToSquared(v.p) > (detailRange * this.zoom.power) ** 2
      const hidden = sandBlocks(state, me.p, v.p)
      if (far && !this.distant[index]) {
        this.distant[index] = distantVehicle(v.kind)
        this.distant[index].traverse((o) => (o.castShadow = false))
        this.scene.add(this.distant[index])
      }
      const proxy = this.distant[index]
      if (proxy) proxy.visible = far && !hidden && !v.wait
      if (far) {
        model.group.visible = false
        proxy.position.copy(v.p)
        if (v.airframe) {
          proxy.position.y += 0.965
          proxy.rotation.set(v.airframe.pitch, -v.yaw, wingAngle(v.airframe), 'YXZ')
        } else proxy.rotation.y = -v.yaw
        return
      }
      model.update(v, state, index, this.id, view, dt, time)
      if (hidden || (airframe && me.ride === index && this.chaseDistance < 3.2)) {
        model.group.visible = false
        return
      }
      if (v.wait || me.dead || ride || me.zoom) return
      const d = vec(v.p).distanceTo(vec(me.p))
      if (d < boardingRange || d > (v.kind === 'plane' ? 50 : 22)) return
      const point = add(v.p, pt(0, v.kind === 'buggy' ? 3.06 : 2.56))
      const dir = vec(point).sub(this.lens.position)
      if (trace(eye, dir.clone().normalize(), this.blocks, dir.length()) < dir.length() - 0.05)
        return
      const screen = vec(point).project(this.lens)
      if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 0.88 || Math.abs(screen.y) > 0.82) return
      const seat = openSeat(state, index)
      const title =
        v.kind === 'buggy'
          ? seat
            ? seat === 'driver'
              ? 'Drive'
              : seatNames[seat]
            : 'Full'
          : seat
            ? 'Pilot'
            : 'Piloted'
      this.padLabels.push({
        name: rides[v.kind].name + ' · ' + title,
        color: rides[v.kind].color,
        x: 50 + 50 * screen.x,
        y: 50 - 50 * screen.y,
      })
    })
    state.pads.forEach((pad, i) => {
      const { base, model, halo } = this.pads[i]
      base.visible =
        !state.valley ||
        !this.highRefresh ||
        this.lens.position.distanceToSquared(pad.p) < (65 * this.zoom.power) ** 2
      if (!base.visible) return
      model.visible = halo.visible = !pad.wait
      if (pad.wait) return
      model.rotation.y = time * 1.35 + i
      model.position.y = 0.95 + 0.1 * Math.sin(time * 3 + i)
      const dist = vec(pad.p).distanceTo(vec(me.p))
      if (dist < 1.6 && me.first) model.visible = false
      if (state.vehicles.some((v) => !v.wait && vec(v.p).distanceToSquared(vec(pad.p)) < 4.2))
        model.visible = false
      if (ride || dist > (this.coastal && pad.kind !== 'rocket' ? 5 : 15) || dist < 2.1 || me.zoom)
        return
      if (this.aboard) {
        const delta = vec(add(pad.p, pt(0, 1))).sub(this.lens.position)
        const distance = delta.length()
        if (trace(eye, delta.normalize(), this.blocks, distance) < distance - 0.02) return
      }
      const screen = vec(add(pad.p, pt(0, pad.kind === 'sword' ? 3.2 : 1.75))).project(this.lens)
      if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 0.93 || Math.abs(screen.y) > 0.83) return
      const spec = pad.kind === 'refill' ? { name: 'Resupply', color: '#65ffbe' } : gear[pad.kind]
      this.padLabels.push({
        name: spec.name,
        color: spec.color,
        x: 50 + 50 * screen.x,
        y: 50 - 50 * screen.y,
      })
    })
    this.crystals.update(state.orbs, me.first ? me.id : undefined)
    for (const orb of state.orbs) {
      if (orb.kind === 'bloom') continue
      let mesh = this.orbs.get(orb.id)
      if (!mesh) {
        mesh =
          orb.kind === 'flux'
            ? fluxBolt(!!orb.charged)
            : orb.kind === 'rocket'
              ? cometTrail(orb.v)
              : orbModel(orb.kind === 'jelly')
        this.scene.add(mesh.group)
        this.orbs.set(orb.id, mesh)
        if (orb.owner === this.id && (orb.kind === 'pop' || orb.kind === 'jelly'))
          tone(250, 0.19, 620)
      }
      if (orb.kind === 'flux') mesh.group.visible = this.lens.position.distanceTo(vec(orb.p)) > 0.85
      mesh.group.position.copy(vec(orb.p))
      mesh.update(orb.time, orb.attached !== -1)
    }
    for (const [id, mesh] of this.orbs)
      if (!state.orbs.some((o) => o.id === id)) {
        dispose(mesh.group)
        this.scene.remove(mesh.group)
        this.orbs.delete(id)
      }
    const labels: {
      name: string
      id: number
      health: number
      shield: number
      x: number
      y: number
      immune: boolean
    }[] = []
    if (this.campaign)
      labels.push(...this.campaign.draw(state, this.lens, dt, speech, this.speaker))
    for (const p of state.players) {
      if (p.species) continue
      let model = this.pilots.get(p.id)
      const local = p.id === me.id
      const armorTeam = state.ctf ? p.team : -1
      if (model?.skin !== p.skin || model.armorTeam !== armorTeam) {
        if (model) {
          dispose(model.group)
          dispose(model.contact.mesh)
          if (model.distant) {
            dispose(model.distant)
            this.scene.remove(model.distant)
          }
          this.scene.remove(model.contact.mesh)
          this.scene.remove(model.group)
        }
        model = {
          ...hamster(p.skin, local ? 0.74 : 0.39, armorTeam),
          armorTeam,
          skin: p.skin,
          motion: new Motion(),
          contact: footfall(),
          distant: !local && state.valley ? distantPilot(p.skin, armorTeam) : undefined,
        }
        for (const slot of p.slots) model.held.prepare(slot.kind)
        this.scene.add(model.group, model.contact.mesh)
        if (model.distant) this.scene.add(model.distant)
        this.pilots.set(p.id, model)
      }

      // Bodies, shadows, labels and carried objectives share the sampled pose.
      const pos = vec(p.p)
      model.group.position.copy(pos)
      const mount = state.vehicles[p.ride]
      const yaw = mount && p.seat !== 'gunner' ? mount.yaw : local ? view.yaw : p.yaw
      animate(model, model.motion, mount ? { ...p, v: pt() } : p, dt, time, yaw)
      const distanceSquared = pos.distanceToSquared(this.lens.position)
      // Individual gear is a few pixels wide at the far end of the valley.
      model.held.group.visible =
        !p.dance && !mount && (local || distanceSquared < (46 * this.zoom.power) ** 2)
      if (mount) {
        model.group.rotation.y = -yaw
        model.group.scale.setScalar(
          p.seat === 'gunner' ? 0.82 : mount.kind === 'buggy' ? 0.61 : 0.74,
        )
        model.group.position.y += p.seat === 'gunner' ? 0 : mount.kind === 'buggy' ? 0.29 : 0.14
        if (mount.kind === 'skimmer') model.group.position.y += 0.084 * Math.sin(3 * time)
      }
      model.contact.place(p, model.motion, this.blocks, model.legs)
      if (this.aboard && overGap(p.p.z)) model.contact.mesh.visible = false
      if (mount) model.contact.mesh.visible = false
      model.group.visible =
        !sandBlocks(state, me.p, p.p) &&
        mount?.kind !== 'plane' &&
        (!p.dead || p.dead > 2.28) &&
        (!local || !!dance || vec(focus).distanceTo(vec(eye)) > 2.65)
      if (model.distant) {
        const useDistant = distanceSquared > (62 * this.zoom.power) ** 2
        model.distant.visible = useDistant && model.group.visible
        if (model.distant.visible) {
          model.group.visible = false
          model.distant.position.copy(model.group.position)
          model.distant.quaternion.copy(model.group.quaternion)
          model.distant.pose(model)
          model.distant.scale.copy(model.group.scale)
        }
      }
      if (local || p.dead || (ride && me.ride === p.ride)) continue
      const line = vec(add(model.group.position, pt(0, 1.3))).sub(this.lens.position)
      const distance = line.length()
      if (
        sandBlocks(state, me.p, p.p) ||
        distance > (state.ctf && p.team === me.team ? 65 : detectionRange) ||
        trace(eye, line.normalize(), this.blocks, distance) < distance - 0.1
      )
        continue
      const screen = vec(
        add(model.group.position, pt(0, (rangerFit.height + 0.34) * model.group.scale.y)),
      ).project(this.lens)
      if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1) continue
      labels.push({
        name: p.name,
        id: p.id,
        health: healthPercent(p),
        shield: shieldPercent(p),
        x: 50 + 50 * screen.x,
        y: 50 - 50 * screen.y,
        immune: p.immune > 0,
      })
    }
    this.padLabels = this.padLabels.filter(
      (pad) => !labels.some((l) => Math.abs(pad.x - l.x) < 8 && Math.abs(pad.y - l.y) < 5),
    )
    if (this.arena.field.visible) {
      this.arena.boundary.material.color.set(
        state.owner === me.id ? '#24f9ff' : state.owner === -1 ? '#ffe91c' : '#ff5166',
      )
      this.arena.field.material.color.copy(this.arena.boundary.material.color)
      this.arena.field.material.opacity = 0.16 + Math.sin(time * 4) * 0.06
    }
    // Stagger the two secondary scene passes on high-refresh displays.
    // The camera, water ripples and animated geometry still run every frame.
    const interval = 1 / 60 - 0.0002
    // The Basin sun and terrain never move. Bake the large static pass once
    // for big matches. Pilots and vehicles keep their animated contact shadows.
    const bake = this.crowded && this.lastShadow === -Infinity
    if (bake)
      for (const actor of this.scene.children.slice(this.sceneryCount))
        actor.traverse((o) => {
          o.castShadow = false
        })
    const shadows = this.crowded ? bake : !this.highRefresh || time - this.lastShadow >= interval
    const reflect =
      !this.highRefresh ||
      (!shadows && time - this.lastReflection >= interval) ||
      time - this.lastReflection >= 2 * interval
    if (shadows) this.lastShadow = time
    if (reflect) this.lastReflection = time
    this.renderer.shadowMap.autoUpdate = shadows
    this.arena.update(time, this.lens, this.renderer, reflect)
    if (reflect) this.campaign?.reflect(this.lens, this.renderer)
    this.optics.render(this.scene, this.lens, this.scale.value, this.scale.highRefresh)
    if (speech && frame) this.link?.draw(this.renderer, frame, speech)
    return labels
  }
  destroy() {
    this.destroyed = true
    window.removeEventListener('resize', this.resize)
    this.arena.dispose?.()
    this.campaign?.dispose()
    this.optics.dispose()
    this.effects.dispose()
    this.link?.dispose()
    dispose(this.scene)
    this.renderer.dispose()
  }
}
