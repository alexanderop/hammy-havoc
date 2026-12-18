import { aim, clamp, type Input, type Pad, type Pilot, type Point, type Shot } from '../../arena'
import type { DeckMotion } from '../../motion'
import { frostlineTimbres } from './timbres'

const fade = (distance: number, width: number) => clamp(1 - distance / width, 0, 1)

// Fade across thresholds, including the drop from the bridge into the vault.
function acoustics({ x, y, z }: Point) {
  const side = z < 0 ? -1 : 1
  const low = fade(y - 2.6, 1.7)
  const hall =
    low * fade(Math.abs(Math.abs(z) - 12) - 5, 1.9) * fade(Math.abs(x + side * 5.1) - 1.32, 0.82)
  const vault = low * fade(Math.max(Math.abs(x), Math.abs(z)) - 4.6, 1.6)
  const liftX = -5.35 * side - x,
    liftZ = side * 25.5 - z
  const lift = fade(Math.hypot(liftX, liftZ, y * 0.8), 8)
  const hangar =
    fade(Math.abs(Math.abs(x) - 18) - 3, 1.5) * fade(Math.abs(z) - 5, 1.5) * fade(y - 6, 2)
  const base = low * 0.68 * fade(20 - Math.abs(z), 2)
  const open = 1 - Math.max(hall, vault, base, hangar)
  return { side, hall, vault, liftX, liftZ, lift, open }
}

export function frostlineAudio(ctx: BaseAudioContext, output: AudioNode) {
  const buffers = frostlineTimbres(ctx)
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(output)
  const voices = new Set<AudioBufferSourceNode>()
  function play(buffer: AudioBuffer, volume: number, pan = 0, pitch = 1, delay = 0, loop = false) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = pitch
    gain.gain.value = volume
    stereo.pan.value = pan
    source.connect(gain).connect(stereo).connect(master)
    voices.add(source)
    source.addEventListener(
      'ended',
      () => {
        voices.delete(source)
        source.disconnect()
        gain.disconnect()
        stereo.disconnect()
      },
      { once: true },
    )
    source.start(ctx.currentTime + delay)
    return { gain: gain.gain, pan: stereo.pan, rate: source.playbackRate }
  }
  const loop = (buffer: AudioBuffer) => play(buffer, 0, 0, 1, 0, true)
  const wind = loop(buffers.wind),
    pipes = loop(buffers.pipes),
    coil = loop(buffers.coil),
    fan = loop(buffers.turbine)
  let enabled = true,
    lastMix = -Infinity,
    loaded: boolean | undefined,
    warp: number | undefined
  let nextCall = ctx.currentTime + 1.6,
    nextIce = ctx.currentTime + 5.4,
    gaze = 0,
    answerAfter = 0
  let singer: AudioParam | undefined, calf: AudioParam | undefined
  let songEnds = 0,
    lastReport = -Infinity
  master.gain.setTargetAtTime(1, ctx.currentTime, 0.25)

  function update(
    player: Pick<Pilot, 'p' | 'v' | 'warp' | 'dead'>,
    look: Pick<Input, 'yaw' | 'pitch'>,
    deck: Pick<DeckMotion, 'footstep' | 'landing' | 'phase'>,
    pads: readonly Pad[],
    rays: readonly Point[] | undefined,
  ) {
    if (!enabled) return
    const now = ctx.currentTime
    const { x, y, z } = player.p
    const { side, hall, vault, liftX, liftZ, lift, open } = acoustics(player.p)
    const pan = (dx: number, dz: number) =>
      (0.86 * (dx * Math.cos(look.yaw) + dz * Math.sin(look.yaw))) / Math.max(1, Math.hypot(dx, dz))
    const ready = !pads.find((p) => p.kind === 'sword')?.wait
    if (loaded !== undefined && loaded !== ready && vault > 0.15 && !player.dead) {
      const direction = pan(-x, -z)
      if (ready) {
        for (const [i, note] of [0.33, 0.5, 0.66].entries())
          play(buffers.shard, 0.12 * vault, direction, note, i * 0.105)
      } else play(buffers.discharge, 0.19 * vault, direction)
    }
    if (!player.dead && warp !== undefined && player.warp > warp && lift > 0.25) {
      play(buffers.launch, 0.29)
      play(buffers.shard, 0.073, 0, 0.68, 0.39)
    }
    loaded = ready
    warp = player.warp
    if (!player.dead && (deck.footstep || deck.landing)) {
      const foot = deck.phase < Math.PI ? 0.2 : -0.2
      const strength = 0.067 + deck.landing * 0.14
      const pitch = 0.88 + 0.22 * Math.random()
      if (open > 0.55) play(buffers.tread, strength, foot, pitch)
      if (hall > 0.3) {
        play(buffers.tread, strength * hall, -foot, 0.63 * pitch, 0.062)
        play(buffers.tread, strength * 0.46 * hall, foot, 0.54 * pitch, 0.122)
      }
      if (deck.landing > 0.62 && open > 0.75) play(buffers.shard, 0.055, -foot, pitch, 0.135)
    }

    // Keep fast transients on the draw frame. Morph the continuous layers at
    // audio rate between slower control updates, even on a 240 Hz display.
    if (now - lastMix < 0.045) return
    const dt = Math.min(0.1, now - lastMix)
    lastMix = now
    const rush = clamp(Math.abs(player.v.y) / 17, 0, 1)
    wind.gain.setTargetAtTime(0.016 + 0.112 * open + 0.06 * rush, now, 0.14)
    wind.rate.setTargetAtTime(0.88 + 0.21 * open + 0.28 * rush, now, 0.26)
    pipes.gain.setTargetAtTime(0.012 + 0.123 * hall + 0.052 * (1 - open), now, 0.17)
    pipes.pan.setTargetAtTime(pan(-side, 0) * hall * 0.5, now, 0.12)
    coil.gain.setTargetAtTime(vault * (ready ? 0.186 : 0.024), now, 0.094)
    coil.pan.setTargetAtTime(pan(-x, -z), now, 0.11)
    fan.gain.setTargetAtTime(lift * 0.225, now, 0.12)
    fan.pan.setTargetAtTime(pan(liftX, liftZ), now, 0.084)
    fan.rate.setTargetAtTime(1 + lift * 0.32 + player.warp, now, 0.15)
    if (player.dead || !rays || rays.length < 2) {
      gaze = 0
      return
    }

    const [adult, young] = rays
    const dx = adult.x - x,
      dy = adult.y - y - 1.6,
      dz = adult.z - z
    const facing = aim(look.yaw, look.pitch)
    const alignment = (dx * facing.x + dy * facing.y + dz * facing.z) / Math.hypot(dx, dy, dz)
    gaze = alignment > 0.984 && open > 0.76 ? gaze + dt : 0
    const curious = gaze > 0.84 && now > answerAfter
    if (((now > nextCall && open > 0.76 && alignment > 0.42) || curious) && now > songEnds) {
      const pitch = 0.89 + Math.random() * 0.14
      singer = play(buffers.call, curious ? 0.121 : 0.079, pan(dx, dz), pitch).pan
      calf = play(
        buffers.call,
        curious ? 0.092 : 0.056,
        pan(young.x - x, young.z - z),
        pitch * 1.52,
        1.38,
      ).pan
      if (curious) play(buffers.call, 0.063, pan(dx, dz), pitch * 2, 2.4)
      songEnds = now + 4.1
      nextCall = now + 27 + Math.random() * 16
      answerAfter = now + (curious ? 22 : 5)
      gaze = 0
    }
    if (now < songEnds) {
      singer?.setTargetAtTime(pan(dx, dz), now, 0.075)
      calf?.setTargetAtTime(pan(young.x - x, young.z - z), now, 0.075)
    }
    if (now > nextIce) {
      nextIce = now + 9 + Math.random() * 14
      const direction = Math.random() < 0.5 ? -0.72 : 0.72
      if (open > 0.63) {
        play(buffers.fracture, 0.13, direction, 0.72 + 0.45 * Math.random())
        play(buffers.fracture, 0.035, -direction, 0.7, 0.39)
      } else if (hall > 0.62 || vault > 0.62) {
        // Condensation hits the duct, then the grate underneath it.
        const pitch = 0.85 + 0.5 * Math.random()
        play(buffers.shard, 0.062, direction, pitch)
        play(buffers.shard, 0.035, direction * 0.7, pitch * 0.67, 0.21)
      }
    }
  }
  // Only a local heavy shot excites the architecture. A shotgun volley
  // contains several pellet events but should rattle the duct just once.
  function report(shot: Shot, yaw: number) {
    if (!enabled || shot.extra || (shot.kind !== 'sniper' && shot.kind !== 'shotgun')) return
    const now = ctx.currentTime
    if (now - lastReport < 0.48) return
    lastReport = now
    const { open, hall, vault } = acoustics(shot.start)
    if (open > 0.7) {
      const pan = (shot.start.x < 0 ? -1 : 1) * Math.cos(yaw) * 0.69
      const delay = ((48 - Math.abs(shot.start.x)) * 2) / 343
      play(buffers.fracture, 0.103, pan, 0.59, delay)
      play(buffers.fracture, 0.049, -pan, 0.48, delay + 0.27)
      nextIce = Math.max(nextIce, now + 5)
    } else if (Math.max(hall, vault) > 0.5) {
      play(buffers.tread, 0.14, -0.38, 0.49, 0.084)
      play(buffers.shard, 0.064, 0.43, 0.48, 0.26)
      play(buffers.shard, 0.037, 0.39, 0.61, 0.41)
    }
  }

  return {
    update,
    report,
    listen(active: boolean) {
      enabled = active
      master.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.029)
      if (!active) {
        for (const voice of voices) if (!voice.loop) voice.stop(ctx.currentTime + 0.1)
        loaded = warp = undefined
        gaze = 0
      }
    },
    stop() {
      enabled = false
      for (const voice of voices) voice.stop()
      master.disconnect()
    },
  }
}
