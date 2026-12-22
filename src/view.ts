import { dressClass } from './maps/bloomworks/fields'
import type { Role } from './escort'
import { destructionView } from './destructionView'
import { coverSync } from './sim/destruction'
import { garageDoors } from './maps/overdrive/shutters'
import { fluxBolt } from './fluxPistol'
import { CrystalField } from './starbloom'
import { details } from './valleyDetails'
import { skyEvents } from './skyEvents'
import type { Alien } from './campaign/alien'
import { pilotCenterHeight, type Pilot } from './game'
import { AlienView } from './campaign/alienView'
import { stationSigns } from './campaign/signs'
import { missionGates } from './campaign/gates'
import { GateView } from './campaign/gateView'
import { SceneView } from './campaign/sceneView'
import { RoomView } from './campaign/roomView'
import { DebugLines } from './campaign/debugLines'
import type { Footfall } from './campaign/gait'
import { shockwave } from './campaign/gestures'
import { wildlifeView } from './wildlifeView'
import { landmarks } from './landmarks'
import { sandBlocks } from './valley'
import { syncLift, valleySites } from './valleySites'
import { parade } from './parade'
import { chompView } from './chompView'
import { objectives, type Marker } from './objectiveView'
import { syncWalls } from './basinSystems'
import { saved } from './savedSettings'
import { graphics, distant as useProxy, type Profile } from './graphics'
import { RenderScale } from './performance'
import { Zoom, sights } from './zoom'
import { optics } from './optics'
import type { RidgeGate } from './basinLayout'
import { wingAngle } from './kestrelView'
import { distantVehicle, vehicleModel, cometTrail } from './motors'
import { crew, rides, openSeat, seatNames, boardingRange } from './vehicles'
import { healthPercent, shieldPercent } from './vitals'
import { compileArena } from './maps/compiler'
import { novaMotion } from './novaMotion'
import { danceCamera } from './dance'
import { finaleFacing, finaleShot, victoryPose, type Finale } from './cinematic'
import { footfall } from './footfall'
import { prepareRanger } from './rangerAssets'
import { dispose } from './sculpt'
import { animate, DeckMotion, Motion } from './motion'
import * as T from 'three'
import { hamster, distantPilot, showDistantPilot } from './hamster'
import { ArmorImpact } from './armorImpact'
import { spatialMix } from './soundscape'
import { ArenaAcoustics } from './arenaAcoustics'
import { GroundGear } from './groundGear'
import { padModel } from './models'
import { grenadeTracerWarmup, grenadeView } from './grenadeView'
import { tether } from './grappleView'
import { gliding, extended } from './sim/grapple'
import { throwingGlove } from './throwingGlove'
import { FirstPersonRig } from './firstPerson'
import { pairedFlight } from './energyField'
import { gear, grenade, type Weapon } from './equipment'
import { world } from './world'
import {
  camera,
  detectionRange,
  trace,
  pt,
  add,
  type State,
  type Shot,
  type Point,
  type Input,
} from './game'
import { isTeamMode, armorColor, type Options } from './catalog'
import { ambience, sound, tone } from './audio'
import { Effects } from './effects'

const vec = (p: Point) => new T.Vector3(p.x, p.y, p.z)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
export type Observer = { eye: Point; focus: Point; fov: number }
export class View {
  scene = new T.Scene()
  zoom = new Zoom()
  lens = new T.PerspectiveCamera(67, 1, 0.05, 190)
  renderer: T.WebGLRenderer
  pilots = new Map<
    number,
    ReturnType<typeof hamster> & {
      role: Role | undefined
      armorTeam: number
      skin: number
      impact: ArmorImpact
      motion: Motion
      contact: ReturnType<typeof footfall>
      distant: ReturnType<typeof distantPilot> | undefined
    }
  >()
  gates: RidgeGate[] = []
  arena: ReturnType<typeof world>
  readonly environment: ReturnType<typeof ambience>
  blocks
  private readonly syncTerrain: ReturnType<typeof coverSync>
  private readonly structures: ReturnType<typeof destructionView>
  syncCover(hp: readonly number[], yaw?: number) {
    this.syncTerrain(hp)
    this.structures.sync(hp, yaw === undefined ? undefined : this.lens, yaw)
  }
  readonly syncDoors: ReturnType<typeof garageDoors>
  private readonly syncGates: ReturnType<typeof missionGates>
  private readonly blastDoors: GateView
  private readonly stage: SceneView
  private rooms?: RoomView
  private readonly optics: ReturnType<typeof optics>
  private effects: Effects
  private details?: ReturnType<typeof details>
  private skyEvents?: ReturnType<typeof skyEvents>
  private wildlife?: ReturnType<typeof wildlifeView>
  private aliens?: AlienView
  private signed = false
  private landmarks?: ReturnType<typeof landmarks>
  private parade?: ReturnType<typeof parade>
  private chomp?: ReturnType<typeof chompView>
  private markers?: ReturnType<typeof objectives>
  objectives: Marker[] = []
  private profile = saved('arenaGraphics')
  private quality = graphics(this.profile, false, false, false)
  private scale = new RenderScale()
  private lastShadow = -Infinity
  private lastReflection = -Infinity
  private sightChanged = -Infinity
  get highRefresh() {
    return this.scale.highRefresh
  }
  private chaseDistance = 0
  private diveLook = 0
  private dash = 0
  private jet = false
  private right: FirstPersonRig
  private left: FirstPersonRig
  private pairTravel = 0
  private lastPitch = 0
  private pitchLag = 0
  private readonly expansive: boolean
  private readonly crowded: boolean
  private readonly sceneryCount: number
  private readonly acoustics: ArenaAcoustics
  private readonly drops = new GroundGear()
  private readonly deck = new DeckMotion()
  private readonly coastal: boolean
  private readonly inWater: (x: number, z: number) => boolean
  private destroyed = false
  fleet: ReturnType<typeof vehicleModel>[] = []
  private distant: T.Group[] = []
  pads: ReturnType<typeof padModel>[] = []
  private crystals = new CrystalField()
  private orbs = new Map<number, ReturnType<typeof fluxBolt | typeof cometTrail>>()
  private grenades = new Map<number, ReturnType<typeof grenadeView>>()
  private tethers = new Map<number, ReturnType<typeof tether>>()
  private glove: ReturnType<typeof throwingGlove>
  padLabels: { name: string; x: number; y: number; color: string }[] = []
  private lastWake: number[] = []
  private previousMelee = 0
  private lastNovaAge = Infinity
  private lastGear?: Weapon
  private finaleEye: T.Vector3 | undefined
  /** The yaw the finale subject turns to, chosen once so cover never shows their back. */
  private finaleFacing: { subject: number; yaw: number } | undefined
  /** Distance to the finale subject for a depth-of-field pass, or 0 during play. */
  cinematicFocus = 0
  /** How far the finale background blur has faded in, 0 to 1. */
  private cinematicBlend = 0
  constructor(
    public canvas: HTMLCanvasElement,
    config: Options,
    public id: number,
    layout = compileArena(config),
  ) {
    const { definition, radius, depth, blocks, gates, pads } = layout
    this.acoustics = new ArenaAcoustics(definition.theme)
    this.coastal = definition.theme === 'cove'
    const waterMargin = (x: number, z: number) => definition.water?.(x, z, radius) ?? 0
    this.inWater = (x, z) => waterMargin(x, z) > 0
    this.effects = new Effects(this.scene, id, waterMargin, blocks, definition.theme)
    this.expansive = Math.max(radius, depth) > 80
    this.crowded = (this.expansive || !!blocks.basin) && config.players >= 6
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.lens.far = Math.max(
      definition.theme === 'basin'
        ? 520
        : definition.theme === 'overdrive' ||
            definition.theme === 'bloomworks' ||
            definition.theme === 'stormhold'
          ? 360
          : 190,
      Math.ceil(Math.hypot(radius, depth) * 2 + 20),
    )
    this.gates = gates
    this.blocks = blocks
    this.syncTerrain = coverSync(blocks, layout.cover)
    this.syncDoors = garageDoors(blocks)
    this.blastDoors = new GateView(this.scene, blocks, this.renderer)
    this.syncGates = missionGates(blocks)
    this.arena = world(this.scene, layout)
    this.stage = new SceneView(
      this.scene,
      this.arena.grade,
      radius,
      blocks,
      () => this.quality.reduced || calm.matches,
    )
    if (this.arena.disturb) this.effects.disturb = this.arena.disturb
    this.optics = optics(this.renderer, this.arena.grade, this.arena.look)
    this.sceneryCount = this.scene.children.length
    this.structures = destructionView(this.scene, layout, this.effects)
    this.pads = pads.map((pad) => padModel(pad))
    for (const pad of this.pads) this.scene.add(pad.base)
    this.scene.add(this.lens, this.crystals.mesh)
    const paint = armorColor(config.skin, isTeamMode(config.mode) ? id % 2 : -1)
    this.right = new FirstPersonRig(paint, false)
    this.left = new FirstPersonRig(paint, true)
    this.glove = throwingGlove(paint)
    this.lens.add(this.right.group, this.left.group, this.glove.group)
    this.scene.add(grenadeTracerWarmup())
    prepareRanger(() => {
      if (this.destroyed) return
      this.right.refresh()
      this.left.refresh()
    })
    this.resize()
    this.environment = ambience(definition.theme)
    window.addEventListener('resize', this.resize)
  }
  /** Live skeletons, for the alien lab and the campaign overlay. */
  alienRigs() {
    return this.aliens ? [...this.aliens.rigs.values()] : []
  }
  setProfile(profile: Profile) {
    if (this.profile === profile) return
    this.profile = profile
    this.scale.value = 1
    this.resize()
  }
  resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.quality = graphics(
      this.profile,
      this.highRefresh,
      this.expansive || this.coastal,
      this.crowded,
    )
    const { pixels, ratio } = this.quality
    this.arena.setQuality(this.quality)
    this.effects.decorated = this.quality.decoration
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, ratio, Math.sqrt(pixels / (w * h))) * this.scale.value,
    )
    this.renderer.setSize(w, h, false)
    this.lens.aspect = w / h
    this.lens.updateProjectionMatrix()
  }
  shot(shot: Shot) {
    this.effects.push(shot)
    const target = this.pilots.get(shot.hit)
    if (target && !shot.mend) {
      target.impact.hit(target.body, target.distant, target.group.position, shot)
      if (shot.ko) {
        const away = vec(shot.end).sub(shot.start)
        away.y = 0
        if (away.lengthSq() < 0.01) away.set(0, 0, 1)
        away.normalize()
        const distance = trace(
          vec(target.group.position).add(new T.Vector3(0, 0.65, 0)),
          away,
          this.blocks,
          shot.extra ? 3.5 : 2.2,
          0.38,
        )
        target.motion.fallX = away.x * distance
        target.motion.fallZ = away.z * distance
        const landing = vec(target.group.position).addScaledVector(away, distance * 0.52)
        landing.y += 0.5
        target.motion.fallHeight = Math.max(0, trace(landing, pt(0, -1), this.blocks, 40) - 0.5)
      }
      const { contact, pulse } = target.bubbleUniforms
      contact.value.copy(shot.end).sub(target.group.position)
      contact.value.y -= target.bubble.position.y
      if (contact.value.lengthSq() < 0.04) contact.value.copy(shot.start).sub(shot.end)
      contact.value.normalize()
      pulse.value = 1
    }
    if (shot.id !== this.id) return
    this.environment?.report?.(shot, -this.lens.rotation.y)
    if (shot.offhand) this.left.shot(shot)
    else this.right.shot(shot)
  }
  private debug?: DebugLines
  private overlay(state: State, dt: number) {
    const orders = state.campaign?.orders
    const shown = !!(orders?.bones || orders?.plans)
    if (!shown && !this.debug) return
    this.debug ??= new DebugLines(this.scene)
    this.debug.lines.visible = shown
    if (!shown || !orders) return
    this.debug.clear()
    if (orders.bones)
      for (const rig of this.alienRigs()) {
        if (!rig.group.visible) continue
        this.debug.rig(rig)
        for (const print of rig.feet.landed) this.debug.track(print.at)
      }
    if (orders.plans)
      for (const p of state.players)
        if (this.lens.position.distanceTo(vec(p.p)) < 45) this.debug.plan(p)
    this.debug.finish(dt)
  }

  // Weight decides everything about a footstep: how far it carries, how deep it
  // sounds and how much sand it throws up.
  private alienStep = (_: Pilot, { at }: Footfall, weight: number) => {
    const { x, y, z } = this.lens.position
    const distance = Math.hypot(at.x - x, at.y - y, at.z - z)
    const range = 9 + weight * 9
    if (distance > range) return
    if (weight > 0.55 && this.quality.decoration)
      this.effects.dust(at, 0xd9a878, 0.16 + weight * 0.16)
    const { pan } = spatialMix(at.x - x, at.z - z, -this.lens.rotation.y, false)
    const volume = (0.05 + weight * 0.13) * (1 - distance / range)
    sound(this.acoustics.surface, Math.min(0.42, volume), pan, 1.25 - Math.min(0.8, weight * 0.36))
  }

  // The ring of dust is the edge of the blast, so a player can learn its reach.
  private alienSlam = ({ p }: Pilot) => {
    const { x, z } = this.lens.position
    const { pan, volume } = spatialMix(p.x - x, p.z - z, -this.lens.rotation.y, false)
    sound('pop', Math.min(0.6, volume * 2), pan, 0.55)
    if (!this.quality.decoration) return
    const count = 26
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 2 * Math.PI
      for (const reach of [0.45, 1]) {
        const at = vec(p)
        at.x += Math.sin(way) * shockwave * reach
        at.y += 0.12
        at.z += Math.cos(way) * shockwave * reach
        this.effects.dust(at, 0xd9a878, 0.5 - reach * 0.14)
      }
    }
  }

  private alienBurst = ({ p }: Pilot) => {
    const { x, z } = this.lens.position
    const { pan, volume } = spatialMix(p.x - x, p.z - z, -this.lens.rotation.y, false)
    sound('jelly', Math.min(0.6, volume * 2), pan, 0.8)
    for (let i = 0; i < (this.quality.decoration ? 14 : 6); i++) {
      const way = i * 2.4
      const at = vec(p)
      at.x += Math.sin(way) * 0.5
      at.y += 0.3 + (i % 3) * 0.2
      at.z += Math.cos(way) * 0.5
      this.effects.dust(at, 0xff5fd0, 0.4)
    }
  }

  /** The one hint the player needs: this body is not done yet. */
  private huskLabel({ p, id }: Pilot, eye: Point) {
    const line = vec(add(p, pt(0, 0.6))).sub(this.lens.position)
    const distance = line.length()
    if (distance > 13) return
    if (trace(eye, line.normalize(), this.blocks, distance) < distance - 0.3) return
    const screen = vec(add(p, pt(0, 1.1))).project(this.lens)
    if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1) return
    const [x, y] = [50 + 50 * screen.x, 50 - 50 * screen.y]
    return { name: 'Shoot the body', id, health: 100, shield: 0, x, y, immune: false }
  }
  // Small biters would bury the screen in name tags, so they only get one on request.
  private alienLabel(p: Pilot, alien: Alien, { campaign }: State, eye: Point) {
    const thoughts = !!campaign?.orders.thoughts
    if (alien.kind === 'nibbler' && !thoughts) return
    if (alien.husk) return this.huskLabel(p, eye)
    // A boss has a bar of its own. Only its shouts need a place above its head.
    if (alien.boss && !thoughts && alien.barkAge > 2.2) return
    const height = pilotCenterHeight(p) * 2
    const line = vec(add(p.p, pt(0, height * 0.7))).sub(this.lens.position)
    const distance = line.length()
    if (distance > (thoughts ? 45 : detectionRange)) return
    if (trace(eye, line.normalize(), this.blocks, distance) < distance - 0.1) return
    const screen = vec(add(p.p, pt(0, height + 0.45))).project(this.lens)
    if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1) return
    const role = alien.role && ' · ' + alien.role
    return {
      name: thoughts
        ? p.name +
          ' · ' +
          alien.action +
          ' · ' +
          (alien.gesture ?? (alien.move === 'walk' ? 'ready' : alien.move)) +
          role
        : p.name,
      id: p.id,
      health: healthPercent(p),
      shield: alien.plateMax ? (100 * alien.plate) / alien.plateMax : shieldPercent(p),
      x: 50 + 50 * screen.x,
      y: 50 - 50 * screen.y,
      immune: p.immune > 0,
    }
  }
  draw(
    state: State,
    view: Input,
    dt: number,
    time: number,
    shieldImpact: number,
    {
      preparing,
      deep,
      lowered,
      finale,
      observe,
      torch,
    }: {
      preparing?: boolean
      deep?: boolean
      lowered?: boolean
      // Only after the match ends. Never pass it while input or scoring is live.
      finale?: { cast: Finale; age: number; still: boolean }
      /** A free camera for the alien lab. It replaces the pilot's own view. */
      observe?: Observer
      /** The helmet lamp. It only exists on maps with rooms. */
      torch?: boolean
    } = {},
  ) {
    if (state.valley) syncLift(this.blocks, state.valley.clock, valleySites(state.radius).mine.y)
    if (state.campaign) {
      this.syncGates(state.campaign.open)
      this.blastDoors.update(this.blocks, dt)
      if (preparing) this.stage.prepare()
      if (!this.rooms) {
        const { mission } = state.campaign
        this.rooms = new RoomView(this.scene, this.blocks, mission, this.renderer)
        if (mission.areas?.some(({ roof }) => roof)) this.stage.carryTorch(this.lens)
      }
      this.rooms.update(state, dt, time, this.quality.reduced || calm.matches)
      this.stage.update(state, dt, time, !!torch)
      this.optics.clear(Math.max(this.stage.indoors, 1 - this.stage.room))
    }
    if (state.systems) syncWalls(this.blocks, state.systems)
    if (this.scale.advance(dt, this.profile !== 'Competitive')) this.resize()
    const me = state.players[this.id]
    const ride = state.vehicles[me.ride]
    const active = me.slots[me.slot].kind
    // Retract through the outgoing glass instead of cutting to a wide lens.
    const optic = me.swapTime && this.zoom.amount ? this.zoom.weapon : active
    const sight = sights[optic]
    const wasDeep = this.zoom.deep
    const wasAiming = this.zoom.aiming
    const dance =
      me.dance && !ride && !me.dead
        ? danceCamera(me, view.yaw, this.blocks, this.lens.aspect)
        : undefined
    const star = finale && state.winner !== -1 ? state.players[finale.cast.subject] : undefined
    const presented = star && (star.id === this.id ? { ...star, yaw: view.yaw } : star)
    if (presented && this.finaleFacing?.subject !== presented.id)
      this.finaleFacing = {
        subject: presented.id,
        yaw: finaleFacing(presented, this.blocks, this.lens.aspect),
      }
    const shot =
      finale && presented && this.finaleFacing
        ? finaleShot(
            presented,
            this.finaleFacing.yaw,
            finale.age,
            this.blocks,
            this.lens.aspect,
            finale.still,
          )
        : observe && { ...observe, distance: 0 }
    this.cinematicFocus = shot?.distance ?? 0
    // Fade the blur in as the reveal settles. Reduced motion keeps every frame sharp.
    this.cinematicBlend =
      shot && finale && !finale.still ? Math.min(1, Math.max(0, (finale.age - 0.4) / 1.2)) : 0
    if (!shot) this.finaleEye = this.finaleFacing = undefined
    const disabled = !!(dance || ride || me.dead || me.dual || state.winner >= 0)
    const throwing = me.throwTime > grenade.duration - grenade.recovery
    this.zoom.advance(
      optic,
      me.zoom && view.zoom && !throwing && !extended(me.grapple),
      dt,
      disabled,
      deep,
    )
    const zoom = this.zoom.amount
    const changingSight =
      this.zoom.aiming !== wasAiming || this.zoom.deep !== wasDeep || this.lastGear !== active
    if (this.zoom.aiming !== wasAiming && !disabled && sight.pitch) {
      if (this.zoom.aiming) tone(sight.pitch * 0.48, sight.enter, sight.pitch, 0.033, 'triangle')
      else tone(sight.pitch, sight.exit, sight.pitch * 0.45, 0.02)
    } else if (this.zoom.aiming && wasDeep !== this.zoom.deep) {
      tone(
        sight.pitch,
        sights.sniper.focus,
        sight.pitch * (this.zoom.deep ? 1.5 : 0.72),
        0.025,
        'triangle',
      )
    }
    // Keep the road visible over the rear rider. Only the driver has a centered chase view.
    const driving = ride?.kind === 'buggy' && me.seat === 'driver'
    const mech = ride?.mech
    this.diveLook = mech
      ? this.diveLook +
        (Math.min(8, mech.clearance * 0.36) - this.diveLook) * (1 - Math.exp(-dt * 9))
      : 0
    const pitch = mech
      ? T.MathUtils.clamp(view.pitch - 0.34 - mech.wings * 0.42, -1.23, 0.59)
      : driving
        ? T.MathUtils.clamp(view.pitch - 0.14, -1.15, 0.18)
        : view.pitch
    const airframe = ride?.airframe
    const speed = airframe ? Math.hypot(ride.v.x, ride.v.z) : 0
    // Keep the crosshair on the live look ray. Ease the boom out after
    // clearing a wall, but pull it in immediately if cover blocks the view.
    const desired = mech
      ? Math.max(18, 12 / this.lens.aspect) + mech.wings * 7
      : airframe
        ? Math.max(9.2, 5.95 / this.lens.aspect) +
          Math.min(1.25, speed * 0.031) +
          airframe.boost * 0.72
        : 7.3
    if (!airframe && !mech) this.chaseDistance = 0
    const boom = this.chaseDistance
      ? this.chaseDistance + (desired - this.chaseDistance) * (1 - Math.exp(-7 * dt))
      : desired
    const { eye, focus, boomLength } = camera(
      {
        ...me,
        p: mech ? add(me.p, pt(0, -2.1 - this.diveLook)) : me.p,
        yaw: view.yaw,
        pitch,
        zoom: zoom === 1,
      },
      this.blocks,
      driving ? ride.p : undefined,
      boom,
    )
    if (airframe || mech) this.chaseDistance = boomLength ?? 0
    if (zoom && zoom < 1 && !me.first) {
      eye.x += (focus.x - eye.x) * zoom
      eye.y += (focus.y - eye.y) * zoom
      eye.z += (focus.z - eye.z) * zoom
    }
    const movement = this.pilots.get(me.id)?.motion
    this.deck.advance(me, dt, view.yaw)
    this.acoustics.sample(me.p, this.blocks, dt)
    this.effects.shelter = this.acoustics.shelter
    const deck = ride ? undefined : this.deck
    const impact = mech
      ? Math.sin(mech.landed * 16) * mech.landed * 3
      : airframe
        ? 0
        : (deck?.impact ?? (movement ? Math.sin(movement.landing * Math.PI) * movement.landing : 0))
    const sway = movement?.turn ?? 0
    const phase = deck?.phase ?? movement?.phase ?? 0
    const slide = deck?.slide ?? 0
    const lean = deck?.lean ?? 0
    this.lens.position.copy(vec(eye))
    this.lens.position.y +=
      (deck?.offset ?? -impact * 0.115) * (1 - zoom) +
      (state.campaign ? this.stage.tremor(time) : 0)
    const boost = mech
      ? mech.wings * 6 + (ride.boost ? 7 : 0) + (mech.diving ? 12 : 0)
      : driving
        ? Math.min(10, Math.hypot(ride.v.x, ride.v.z) * 0.36)
        : airframe
          ? Math.min(5, speed * 0.18) + 7 * airframe.boost
          : (deck?.fovBoost ?? (me.dash > 2 ? 14 : me.jet ? 5 : 0))
    const nova = active === 'sword' ? novaMotion(me.nova) : undefined
    const reel =
      gliding(me) && !this.quality.reduced
        ? Math.min(8, Math.hypot(me.v.x, me.v.y, me.v.z) * 0.32)
        : 0
    const surge = me.nova && (me.nova.x || me.nova.z) ? (nova?.coil ?? 0) * 4 : 0
    const targetFov = shot
      ? shot.fov
      : dance
        ? Math.max(52, Math.min(96, (2 * Math.atan2(1.92, dance.distance) * 180) / Math.PI))
        : reel +
          surge +
          (this.lens.aspect < 1
            ? 86
            : state.campaign && me.first
              ? 56
              : this.coastal && me.first
                ? 59
                : 72) +
          boost
    this.lens.zoom = this.zoom.power
    this.lens.fov +=
      (targetFov - this.lens.fov) * (airframe ? 1 - Math.exp(-6 * dt) : 1 - Math.exp(-11 * dt))
    this.lens.updateProjectionMatrix()
    if (lowered && !dance && !ride && !me.dead && !shot) {
      // A vertical frustum shift preserves the ray through the reticle at any zoom.
      this.lens.projectionMatrix.elements[9] = 0.2
      this.lens.projectionMatrixInverse.copy(this.lens.projectionMatrix).invert()
    }
    // Place the main kick in the hand rig. Keep the camera close to the aim ray.
    const recoil = me.dual ? (this.right.kick + this.left.kick) * 0.78 : this.right.kick
    const bank = this.right.bank + (me.dual ? this.left.bank : 0)
    this.pitchLag = T.MathUtils.clamp(
      (this.pitchLag + view.pitch - this.lastPitch) * Math.exp(-dt * 13),
      -0.07,
      0.07,
    )
    this.lastPitch = view.pitch
    this.lens.rotation.order = 'YXZ'
    this.lens.rotation.set(
      pitch +
        (recoil * (0.007 - 0.005 * zoom)) / (1 + this.zoom.focus) -
        (deck ? 0 : impact * 0.015 * (1 - zoom)),
      -view.yaw,
      mech
        ? -ride.steer * mech.wings * 0.056
        : airframe
          ? -airframe.bank * 0.061
          : (1 - zoom) * (-0.024 * sway + bank * 0.23 - lean * (0.012 + slide * 0.01)),
    )

    if (dance) {
      this.lens.position.copy(vec(dance.eye))
      this.lens.lookAt(vec(dance.focus))
    }
    if (shot) {
      // Ease between collision-safe angles instead of cutting when cover moves into frame.
      const target = vec(shot.eye)
      if (!this.finaleEye || !finale || finale.still) this.finaleEye = target
      else this.finaleEye.lerp(target, 1 - Math.exp(-6 * dt))
      this.lens.position.copy(this.finaleEye)
      this.lens.lookAt(vec(shot.focus))
    }
    if (!ride && !me.dead && nova) {
      if (this.lastGear !== 'sword' && me.slots[me.slot].ammo) {
        tone(215, 0.22, 945, 0.047, 'triangle')
        sound('latch', 0.28, 0.27, 1.52)
      }
      if (me.nova && me.nova.age < this.lastNovaAge) sound('boost', 0.32, 0.25, 1.33)
    }
    this.lastGear = active
    this.lastNovaAge = me.nova?.age ?? Infinity
    if (me.meleeTime > this.previousMelee && !ride && !me.dead) sound('boost', 0.17, 0.22, 1.58)
    this.previousMelee = me.meleeTime
    if (!me.dead && !ride) {
      if (me.dash > this.dash || (me.jet && !this.jet)) sound('boost', 0.32)
      if (deck) {
        const wet = me.p.y < 0.15 && this.inWater(me.p.x, me.p.z)
        if (wet && (deck.footstep || deck.landing))
          this.effects.ripple(me.p, deck.landing ? 0.36 : 0.18)
        if (deck.takeoff) {
          sound('step', 0.21, 0, 1.06)
          sound('boost', 0.09, 0, 1.9)
          sound('armor', 0.15, 0.22, 1.1)
        }
        if (deck.landing) {
          sound(wet ? 'splash' : this.acoustics.surface, 0.38 * deck.landing, 0, 0.72)
          sound('armor', 0.24 * deck.landing, -0.23, 0.84, 0.043)
          sound('impact', 0.26 * deck.landing, 0, 0.72, 0.024)
        }
        if (deck.footstep)
          sound(
            wet ? 'splash' : this.acoustics.surface,
            0.14 + deck.sprint * 0.042,
            phase < Math.PI ? 0.21 : -0.21,
            0.93 + Math.random() * 0.1,
          )
      }
    }
    this.jet = me.jet
    this.dash = me.dash
    this.pairTravel = T.MathUtils.clamp(this.pairTravel + dt * (me.dual ? 4.8 : -6.4), 0, 1)
    const pair = this.pairTravel ** 2 * (3 - 2 * this.pairTravel)
    const frame = {
      me,
      time,
      dt,
      zoom,
      pair,
      aspect: this.lens.aspect,
      impact,
      shieldImpact,
      pitchLag: this.pitchLag,
      sway,
      deck,
      visible:
        state.ball?.carrier !== me.id &&
        !dance &&
        !shot &&
        !ride &&
        me.first &&
        (sight.open || zoom < 1) &&
        !me.dead,
    }
    this.right.draw(frame)
    this.left.draw(frame)
    this.glove.draw(me.throwTime, frame.aspect, frame.visible, me.grapple)
    const fp = this.right.group
    const left = this.left.group
    this.lens.updateMatrixWorld()
    this.markers ??= objectives(this.scene, state)
    this.objectives = this.markers(state, this.id, this.lens, time)
    if (state.valley && state.chomp) {
      this.parade ??= parade(this.scene)
      this.parade(state)
    }
    if (state.valley) {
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
    const orbs =
      me.dual && fp.visible && state.orbs.length > 0
        ? state.orbs.map((o) => pairedFlight(o, me, fp, left))
        : state.orbs
    this.effects.projectiles(orbs, state.players, this.lens, fp, view.yaw, dt, left)
    this.structures.advance(dt)
    this.effects.update(dt, this.lens, fp, view.yaw, left)
    this.effects.illuminate(fp, this.right.glow)
    this.effects.illuminate(left, this.left.glow)
    this.effects.ceilingLight(this.lens.position)
    this.padLabels = []
    if (!ride && !me.dead && !me.zoom && !shot)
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
    // Match detail to projected size at a 900px, 72-degree reference view.
    // Wide driving views need fewer fine parts. Zoom restores their range.
    const relativeSize =
      (this.canvas.height * Math.tan(Math.PI / 5)) /
      (900 * Math.tan((this.lens.fov * Math.PI) / 360))
    const detailScale =
      this.zoom.power *
      (this.expansive && this.quality.reduced
        ? T.MathUtils.clamp(relativeSize, 0.7, 1)
        : this.quality.detail)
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
      const detailRange =
        v.airframe && !v.airframe.clearance && !v.boost ? 52 : this.quality.reduced ? 62 : 86
      const far =
        this.expansive &&
        (!v.mech || (!v.mech.clearance && !crew(state, index, 'driver'))) &&
        useProxy(
          this.lens.position.distanceToSquared(v.p),
          Math.max(v.mech ? 112 : v.airframe ? 52 : 0, detailRange * detailScale),
          !!this.distant[index]?.visible,
        )
      const hidden = sandBlocks(state, me.p, v.p)
      if (
        this.coastal &&
        v.kind === 'skimmer' &&
        !hidden &&
        !v.wait &&
        v.p.y < 0.35 &&
        time - (this.lastWake[index] ?? -Infinity) > 0.125 &&
        this.inWater(v.p.x, v.p.z)
      ) {
        this.effects.wake(v.p, v.v, this.lens)
        this.lastWake[index] = time
      }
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
      if (
        hidden ||
        (mech && me.ride === index && this.chaseDistance < 5) ||
        (airframe && me.ride === index && this.chaseDistance < 3.2)
      ) {
        model.group.visible = false
        return
      }
      if (v.wait || me.dead || ride || me.zoom || shot) return
      const d = vec(v.p).distanceTo(vec(me.p))
      if (d < boardingRange || d > (v.kind === 'plane' || v.mech ? 50 : 22)) return
      const point = add(v.p, pt(0, v.mech ? 8.6 : v.kind === 'buggy' ? 3.06 : 2.56))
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
        !this.expansive ||
        this.lens.position.distanceToSquared(pad.p) < (100 * this.zoom.power) ** 2
      if (!base.visible) return
      model.visible = halo.visible = !pad.wait
      if (pad.wait) return
      model.rotation.y = time * 1.35 + i
      model.position.set(0, 0.95 + 0.1 * Math.sin(time * 3 + i), 0)
      model.scale.copy(this.pads[i].restScale)
      const dist = vec(pad.p).distanceTo(vec(me.p))
      if (dist < 1.6 && me.first) model.visible = false
      if (state.vehicles.some((v) => !v.wait && vec(v.p).distanceToSquared(vec(pad.p)) < 4.2))
        model.visible = false
      if (
        ride ||
        shot ||
        dist > (this.coastal && pad.kind !== 'rocket' ? 5 : 15) ||
        dist < 2.1 ||
        me.zoom
      )
        return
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
    this.crystals.update(orbs, me.first ? me.id : undefined)
    for (const orb of orbs) {
      if (orb.kind !== 'flux' && orb.kind !== 'rocket') continue
      let mesh = this.orbs.get(orb.id)
      if (!mesh) {
        mesh = orb.kind === 'flux' ? fluxBolt(!!orb.charged) : cometTrail(orb.v)
        this.scene.add(mesh.group)
        this.orbs.set(orb.id, mesh)
      }
      if (orb.kind === 'flux') mesh.group.visible = this.lens.position.distanceTo(vec(orb.p)) > 0.85
      mesh.group.position.copy(vec(orb.p))
      mesh.update(orb.time)
      if (orb.kind === 'flux' && orb.owner === me.id) {
        mesh.group.scale.setScalar(
          me.dual && fp.visible
            ? Math.min(1, this.lens.position.distanceTo(mesh.group.position) * 0.35)
            : 1,
        )
      }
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
    this.drops.draw(this.scene, state.drops)
    this.aliens?.begin()
    for (const p of state.players) {
      if (p.alien) {
        if (!this.aliens) {
          this.aliens = new AlienView(this.scene)
          this.aliens.onStep = this.alienStep
          this.aliens.onSlam = this.alienSlam
          this.aliens.onBurst = this.alienBurst
        }
        if (preparing) this.aliens.prepare(state.players)
        if (preparing && !this.signed) {
          this.signed = true
          stationSigns(this.scene, state.campaign?.mission.stations ?? [])
        }
        this.aliens.draw(p, p.alien, dt, time, this.quality.reduced, this.lens.position)
        const quiet = shot || (p.dead && !p.alien.husk) || p.alien.waiting
        const label = quiet ? undefined : this.alienLabel(p, p.alien, state, eye)
        if (label) {
          // Stack the thoughts of a crowd instead of printing them over each other.
          if (state.campaign?.orders.thoughts)
            while (
              labels.some((l) => Math.abs(l.x - label.x) < 13 && Math.abs(l.y - label.y) < 2.6)
            )
              label.y -= 2.7
          labels.push(label)
        }
        continue
      }
      let model = this.pilots.get(p.id)
      const local = p.id === me.id
      const armorTeam = p.team
      if (model?.skin !== p.skin || model.armorTeam !== armorTeam || model.role !== p.kit?.role) {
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
          role: p.kit?.role,
          armorTeam,
          skin: p.skin,
          impact: new ArmorImpact(),
          motion: new Motion(),
          contact: footfall(),
          distant: local ? undefined : distantPilot(p.skin, armorTeam),
        }
        dressClass(model, p.kit?.role)
        for (const slot of p.slots) model.held.prepare(slot.kind)
        this.scene.add(model.group, model.contact.mesh)
        if (model.distant) this.scene.add(model.distant)
        this.pilots.set(p.id, model)
      }

      // Bodies, shadows, labels and carried objectives share the sampled pose.
      const pos = vec(p.p)
      model.group.position.copy(pos)
      const mount = state.vehicles[p.ride]
      const turned = !!shot && !mount && p.id === star?.id ? this.finaleFacing?.yaw : undefined
      const yaw = mount && p.seat !== 'gunner' ? mount.yaw : (turned ?? (local ? view.yaw : p.yaw))
      // Face the finale camera from the first frame instead of turning on screen.
      if (turned !== undefined) model.motion.yaw = turned
      const previousPhase = model.motion.phase
      const celebrating = !!shot && !mount && !!finale?.cast.celebrating.has(p.id)
      model.motion.victory = celebrating ? victoryPose(p.skin) : -1
      animate(
        model,
        model.motion,
        mount ? { ...p, v: pt() } : p,
        dt,
        // Reduced motion holds the pose at its peak, as the podium does.
        celebrating && finale?.still ? 2 - p.id * 1.71 : time,
        yaw,
        celebrating,
        p.kit?.wave || state.rules?.respawn,
      )
      model.impact.draw(model.body, model.head, yaw, dt)
      if (p.kit?.role === 'Tank') model.group.scale.x *= 1.23
      const distanceSquared = pos.distanceToSquared(this.lens.position)
      if (mount) {
        model.group.rotation.y = -yaw
        model.group.scale.setScalar(
          p.seat === 'gunner' ? 0.82 : mount.kind === 'buggy' ? 0.61 : 0.74,
        )
        model.group.position.y += p.seat === 'gunner' ? 0 : mount.kind === 'buggy' ? 0.29 : 0.14
        if (mount.kind === 'skimmer') model.group.position.y += 0.084 * Math.sin(3 * time)
      }
      model.contact.place(p, model.motion, this.blocks, model.legs)
      if (mount) model.contact.mesh.visible = false
      model.group.visible =
        !sandBlocks(state, me.p, p.p) &&
        !mount?.mech &&
        mount?.kind !== 'plane' &&
        (!p.dead || p.dead > (p.kit?.wave || state.rules?.respawn || 2.7) - 1.48) &&
        (!local || !!dance || !!shot || vec(focus).distanceTo(vec(eye)) > 2.65)
      if (
        !local &&
        !mount &&
        !p.dead &&
        model.group.visible &&
        p.v.y === 0 &&
        Math.sin(previousPhase) * Math.sin(model.motion.phase) < 0
      ) {
        const wet = p.p.y < 0.15 && this.inWater(p.p.x, p.p.z)
        if (wet) this.effects.ripple(p.p)
        const distance = Math.hypot(p.p.x - me.p.x, p.p.z - me.p.z, p.p.y - me.p.y)
        if (distance < 16 && !me.dead) {
          const mix = spatialMix(p.p.x - me.p.x, p.p.z - me.p.z, view.yaw, false)
          const feet = add(p.p, pt(0, 0.3))
          const path = vec(feet).sub(eye)
          const length = path.length()
          const blocked = trace(eye, path.normalize(), this.blocks, length) < length - 0.02
          const cue = wet ? 'splash' : this.acoustics.environment(p.p, this.blocks).surface
          sound(
            cue,
            (blocked ? 0.06 : 0.18) * (1 - distance / 16),
            mix.pan,
            p.sprint ? 1.04 : 0.91,
            0,
            blocked,
          )
        }
      }
      if (model.distant) {
        const useDistant =
          !p.dead &&
          useProxy(
            distanceSquared,
            (this.quality.reduced ? 46 : 62) * detailScale,
            model.distant.visible,
          )
        showDistantPilot(model, model.distant, useDistant, p.slots[p.slot].kind)
      }
      let cable = this.tethers.get(p.id)
      if (p.grapple && !cable) {
        cable = tether(this.scene)
        this.tethers.set(p.id, cable)
      }
      if (cable) {
        const first = local && frame.visible
        const pickup = cable(
          first || model.group.visible ? p.grapple : undefined,
          first ? this.glove.nozzle : model.sleeves[0].hand,
          this.lens,
          local,
        )
        if (pickup && p.grapple?.kind === 'pad') {
          const pad = this.pads[p.grapple.index]
          pad.model.visible = true
          pad.model.position.copy(pickup.end).sub(pad.base.position)
          pad.model.rotation.y = time * 1.35 + p.grapple.index + pickup.returning * 3
          pad.model.scale.copy(pad.restScale).multiplyScalar(1 - pickup.returning ** 2)
        }
      }
      if (local || p.dead || shot || (ride && me.ride === p.ride)) continue
      const line = vec(add(model.group.position, pt(0, 1.3))).sub(this.lens.position)
      const distance = line.length()
      if (
        sandBlocks(state, me.p, p.p) ||
        distance > (me.team >= 0 && p.team === me.team ? 65 : detectionRange) ||
        trace(eye, line.normalize(), this.blocks, distance) < distance - 0.1
      )
        continue
      const screen = vec(
        add(model.group.position, pt(0, (model.motion.height + 0.34) * model.group.scale.y)),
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
    this.aliens?.finish()
    this.overlay(state, dt)
    for (const orb of orbs) {
      if (orb.kind !== 'pop' && orb.kind !== 'jelly') continue
      let model = this.grenades.get(orb.id)
      if (!model) {
        model = grenadeView(orb.kind)
        this.scene.add(model.group)
        this.grenades.set(orb.id, model)
      }
      const local = orb.owner === this.id
      const first = local && frame.visible
      const socket = first ? this.glove.socket : this.pilots.get(orb.owner)?.sleeves[0].hand
      model.draw(orb, state.players, this.lens, view.yaw, local, socket, first)
    }
    for (const [id, model] of this.grenades)
      if (!orbs.some((o) => o.id === id)) {
        dispose(model.group)
        this.scene.remove(model.group)
        this.grenades.delete(id)
      }
    this.padLabels = this.padLabels.filter(
      (pad) => !labels.some((l) => Math.abs(pad.x - l.x) < 8 && Math.abs(pad.y - l.y) < 5),
    )
    for (const mark of this.objectives) {
      if (mark.edge) continue
      while (
        mark.y > 15 &&
        (labels.some((l) => Math.abs(mark.x - l.x) < 10 && Math.abs(mark.y - l.y) < 6) ||
          this.objectives.some(
            (other) =>
              other !== mark && Math.abs(mark.x - other.x) < 11 && Math.abs(mark.y - other.y) < 5,
          ))
      )
        mark.y -= 6
    }
    if (this.arena.field.visible) {
      this.arena.boundary.material.color.set(
        state.owner === me.id ? '#24f9ff' : state.owner === -1 ? '#ffe91c' : '#ff5166',
      )
      this.arena.field.material.color.copy(this.arena.boundary.material.color)
      this.arena.field.material.opacity = 0.16 + Math.sin(time * 4) * 0.06
    }
    if (preparing) return labels
    // Stagger the two secondary scene passes on high-refresh displays.
    // The camera, water ripples and animated geometry still run every frame.
    const interval = 1 / this.quality.shadowHz - 0.0002
    // The Basin sun and terrain never move. Bake the large static pass once
    // for big matches. Pilots and vehicles keep their animated contact shadows.
    const staticSun = this.expansive && this.crowded
    const bake = staticSun && this.lastShadow === -Infinity
    if (bake)
      for (const actor of this.scene.children.slice(this.sceneryCount))
        actor.traverse((o) => {
          o.castShadow = false
        })
    // Magnification can promote several distant rigs over successive frames.
    // Give those uploads priority, but never starve a pass during rapid swaps.
    if (changingSight) this.sightChanged = time
    const focusing = this.highRefresh && time - this.sightChanged < 0.045
    const due = interval * (focusing ? 2 : 1)
    const reflectionDue = time - this.lastReflection >= due
    const prioritizeWater =
      ((this.highRefresh && this.coastal) || (this.blocks.basin && this.quality.planarWater)) &&
      reflectionDue &&
      this.lastReflection < this.lastShadow
    const shadows = staticSun ? bake : !prioritizeWater && time - this.lastShadow >= due
    const reflect =
      (!this.highRefresh && !this.quality.reduced && !this.blocks.basin) ||
      (!shadows && reflectionDue) ||
      (!this.highRefresh && time - this.lastReflection >= 2 * interval)
    if (shadows) this.lastShadow = time
    if (reflect) this.lastReflection = time
    this.renderer.shadowMap.autoUpdate = shadows
    const rays = this.arena.update(time, this.lens, this.renderer, reflect, state)
    if (dt > 0) this.environment?.update?.(me, view, this.deck, state.pads, rays)
    this.optics.render(
      this.scene,
      this.lens,
      this.scale.value,
      this.quality.reduced,
      // The usual lift under a roof is for bright arenas. A cabin wants its blacks.
      this.acoustics.shelter * (1 - this.stage.indoors),
      this.cinematicFocus,
      this.cinematicBlend,
    )
    return labels
  }
  destroy() {
    this.destroyed = true
    window.removeEventListener('resize', this.resize)
    this.environment?.stop()
    this.arena.dispose?.()
    this.optics.dispose()
    this.rooms?.dispose()
    this.blastDoors.dispose()
    this.effects.dispose()
    dispose(this.scene)
    this.renderer.dispose()
  }
}
