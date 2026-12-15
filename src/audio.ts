import { heartbeatTrack, phrase } from './heartbeat'
import { cues, renderCue, type Cue } from './soundscape'

let engine: AudioContext | undefined
let output: DynamicsCompressorNode
const bank = new Map<Cue, AudioBuffer>()
function context() {
  if (localStorage.getItem('silent') === 'true' || !window.AudioContext) return
  if (!engine) {
    engine = new AudioContext({ latencyHint: 'interactive' })
    output = engine.createDynamicsCompressor()
    output.threshold.value = -14
    output.ratio.value = 5
    output.attack.value = 0.003
    output.release.value = 0.15
    output.connect(engine.destination)
  }
  if (engine.state === 'suspended') void engine.resume()
  return engine
}

export function unlockAudio() {
  context()
}

function sample(ctx: AudioContext, cue: Cue) {
  let buffer = bank.get(cue)
  if (!buffer) {
    const data = renderCue(cue, ctx.sampleRate)
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    buffer.getChannelData(0).set(data)
    bank.set(cue, buffer)
  }
  return buffer
}

export function sound(cue: Cue, volume = 0.42, pan = 0, pitch = 1, delay = 0) {
  const ctx = context()
  if (!ctx || volume < 0.012) return
  const buffer = sample(ctx, cue)
  const voice = ctx.createBufferSource(),
    gain = ctx.createGain(),
    stereo = ctx.createStereoPanner()
  voice.buffer = buffer
  voice.playbackRate.value = pitch * (0.967 + Math.random() * 0.066)
  gain.gain.value = volume
  stereo.pan.value = pan
  voice.connect(gain).connect(stereo).connect(output)
  voice.start(ctx.currentTime + delay)
}

export function tone(
  frequency = 580,
  duration = 0.08,
  end = 850,
  level = 0.045,
  type: OscillatorType = 'sine',
) {
  const ctx = context()
  if (!ctx) return
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime
  osc.type = type
  osc.frequency.setValueAtTime(frequency, now)
  osc.frequency.exponentialRampToValueAtTime(end, now + duration)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(level, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(output)
  osc.start()
  osc.stop(now + duration)
}

// A rolling stereo bed under the transient sounds. Route it through the same
// compressor so a burst in the foreground naturally pushes the surf back.
export function ambience(coastal: boolean, aboard = false) {
  const ctx = context()
  if (!ctx) return
  // Synthesize the short effects once before the match clock starts.
  for (const cue of cues) sample(ctx, cue)
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate)
  for (let ear = 0; ear < 2; ear++) {
    const data = buffer.getChannelData(ear)
    let low = 0,
      mid = 0
    for (let i = 0; i < data.length; i++) {
      const n = Math.random() * 2 - 1
      low += 0.009 * (n - low)
      mid += 0.18 * (n - mid)
      const phase = (i / data.length) * Math.PI * 2
      const swell = 0.55 + 0.23 * Math.sin(phase * 2 + ear * 0.51) + 0.18 * Math.cos(phase * 3)
      if (aboard) {
        // Integer cycles over eight seconds keep the drive hum seamless.
        data[i] =
          low * 1.12 +
          0.099 * Math.sin(phase * 440) +
          0.045 * Math.sin(phase * 883 + ear * 0.6) +
          0.042 * Math.sin(phase * 1320) * swell
        continue
      }
      data[i] = (low * 1.1 + (mid - low) * (coastal ? 0.34 : 0.068) * swell) * swell
    }
  }
  const waves = ctx.createBufferSource(),
    gain = ctx.createGain()
  waves.buffer = buffer
  waves.loop = true
  gain.gain.value = 0
  waves.connect(gain).connect(output)
  waves.start()
  const listen = (enabled: boolean) =>
    gain.gain.setTargetAtTime(enabled ? (coastal ? 0.14 : 0.093) : 0, ctx.currentTime, 0.12)
  listen(true)
  return {
    listen,
    stop: () => {
      waves.stop()
      waves.disconnect()
      gain.disconnect()
    },
  }
}

// Short, locally bundled voice clips share the effects limiter. Keep a single
// voice channel so rapid awards can interrupt without stacking or queuing.
export const calls = [
  'Kill',
  'Double Kill',
  'Multi Kill',
  'Ultra Kill',
  'Unstoppable',
  'Total Havoc',
]
const clips = new Map<string, Promise<AudioBuffer | undefined>>()
let speaking:
  | {
      source: AudioBufferSourceNode
      gain: GainNode
      start: number
      stereo: StereoPannerNode | undefined
    }
  | undefined
export function trackVoice({ pan, volume }: { pan: number; volume: number }) {
  if (!speaking?.stereo || !engine) return
  speaking.stereo.pan.setTargetAtTime(pan, engine.currentTime, 0.045)
  speaking.gain.gain.setTargetAtTime(volume, engine.currentTime, 0.045)
}
export function voiceTime() {
  if (speaking && engine?.state === 'running') return engine.currentTime - speaking.start
  return undefined
}
// Read a short window of the decoded performance on the playback clock.
// Only visible speakers need this, and no separate animation track can go stale.
export function voiceLevel() {
  const buffer = speaking?.source.buffer
  const time = voiceTime()
  if (!buffer || time === undefined) return 0
  const samples = buffer.getChannelData(0)
  const start = Math.floor(time * buffer.sampleRate)
  const end = Math.min(samples.length, start + Math.ceil(buffer.sampleRate * 0.04))
  let energy = 0
  for (let i = start; i < end; i++) energy += samples[i] * samples[i]
  return end > start ? Math.min(1, Math.sqrt(energy / (end - start)) * 6) : 0
}
let request = 0

function loadClip(ctx: AudioContext, name: string, directory = 'announcer') {
  const file = directory + '/' + name.toLowerCase().replace(' ', '-')
  let clip = clips.get(file)
  if (!clip) {
    clip = fetch(file + '.mp3')
      .then(async (response) => {
        if (!response.ok) throw new Error(response.statusText)
        return ctx.decodeAudioData(await response.arrayBuffer())
      })
      .catch(() => {
        clips.delete(file)
        return undefined
      })
    clips.set(file, clip)
  }
  return clip
}

export function prepareRadio(id: number) {
  const ctx = context()
  if (ctx) void loadClip(ctx, 'line' + id)
}

export function preparePilot() {
  const ctx = context()
  if (ctx && localStorage.getItem('announcer') !== 'off')
    for (const clip of ['breach', 'hurt', 'critical', 'safe']) void loadClip(ctx, 'pilot-' + clip)
}

// Tie both the pitch and duration to the actual charge left to restore.
// Cancel the sweep when another hit, a pause or a death interrupts it.
export function shieldSweep(fraction: number, duration: number) {
  const ctx = context()
  if (!ctx || duration < 0.06) return
  const gain = ctx.createGain()
  const now = ctx.currentTime
  gain.connect(output)
  gain.gain.value = 0
  gain.gain.linearRampToValueAtTime(0.037, now + 0.04)
  gain.gain.setTargetAtTime(0, now + duration - 0.035, 0.03)
  const voices = [1, 1.503].map((multiple) => {
    const wave = ctx.createOscillator()
    wave.frequency.setValueAtTime((125 + 365 * fraction) * multiple, now)
    wave.frequency.exponentialRampToValueAtTime(490 * multiple, now + duration)
    wave.connect(gain)
    wave.start()
    wave.stop(now + duration + 0.15)
    return wave
  })
  return () => {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.009)
    for (const wave of voices) wave.stop(ctx.currentTime + 0.04)
  }
}

export function prepareAnnouncer() {
  if (localStorage.getItem('announcer') === 'off') return
  const ctx = context()
  if (ctx) for (const name of calls) void loadClip(ctx, name)
}

export function stopAnnouncer() {
  request++
  if (!speaking || !engine) return
  const now = engine.currentTime
  speaking.gain.gain.setTargetAtTime(0, now, 0.008)
  speaking.source.stop(now + 0.04)
  speaking = undefined
}

export async function announce(
  name: string,
  finished?: () => void,
  radio = false,
  alien?: { pan: number; volume: number },
  offset = 0,
) {
  stopAnnouncer()
  if (!radio && !alien && localStorage.getItem('announcer') === 'off') return finished?.()
  const ctx = context()
  if (!ctx) return finished?.()
  const token = request
  const buffer = await loadClip(ctx, name, alien ? 'aliens' : 'announcer')
  if (token !== request) return
  if (!buffer || offset >= buffer.duration) return finished?.()
  const source = ctx.createBufferSource(),
    gain = ctx.createGain()
  source.buffer = buffer
  gain.gain.value = alien?.volume ?? (radio ? 1.12 : 0.76)
  source.connect(gain)
  const stereo = alien ? ctx.createStereoPanner() : undefined
  if (alien && stereo) {
    stereo.pan.value = alien.pan
    gain.connect(stereo).connect(output)
  } else gain.connect(output)
  speaking = { source, gain, stereo, start: ctx.currentTime - offset }
  source.addEventListener(
    'ended',
    () => {
      if (speaking?.source !== source) return
      speaking = undefined
      finished?.()
    },
    { once: true },
  )
  source.start(0, offset)
}

// A continuous pitch ramp follows velocity, even between network snapshots.
// Filtered stereo turbulence rides under the Kestrel's turbine tone.
function slipstream(ctx: AudioContext) {
  const wind = ctx.createBufferSource(),
    gain = ctx.createGain()
  const loop = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate)
  for (let ear = 0; ear < 2; ear++) {
    const data = loop.getChannelData(ear)
    let low = 0,
      mid = 0
    for (let i = 0; i < data.length; i++) {
      const n = Math.random() * 2 - 1
      low += 0.021 * (n - low)
      mid += 0.19 * (n - mid)
      data[i] = low * 0.75 + (mid - low) * 0.45
    }
  }
  wind.buffer = loop
  wind.loop = true
  gain.gain.value = 0
  wind.connect(gain).connect(output)
  wind.start()
  return {
    drive(speed: number, boost: boolean) {
      const flow = Math.min(1, speed / 45)
      gain.gain.setTargetAtTime(
        0.016 + 0.17 * flow ** 2 + (boost ? 0.04 : 0),
        ctx.currentTime,
        0.18,
      )
      wind.playbackRate.setTargetAtTime(0.68 + 0.62 * flow, ctx.currentTime, 0.14)
    },
    stop() {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.025)
      wind.stop(ctx.currentTime + 0.14)
    },
  }
}

export function motor(aircraft = false) {
  const ctx = context()
  if (!ctx) return
  const wind = aircraft ? slipstream(ctx) : undefined
  const master = ctx.createGain(),
    low = ctx.createOscillator(),
    high = ctx.createOscillator()
  master.gain.value = 0
  master.connect(output)
  low.type = 'triangle'
  low.connect(master)
  high.connect(master)
  low.start()
  high.start()
  return {
    drive(hover: boolean, speed: number, boost: boolean) {
      wind?.drive(speed, boost)
      const rate = aircraft
        ? 66 + speed * 2.35 + (boost ? 20 : 0)
        : (hover ? 79 : 39) + speed * (hover ? 4.7 : 2.9)
      low.frequency.setTargetAtTime(rate, ctx.currentTime, 0.11)
      high.frequency.setTargetAtTime(rate * (hover ? 2.018 : 1.51), ctx.currentTime, 0.12)
      master.gain.setTargetAtTime(
        0.016 + Math.min(1, speed / 16) * 0.023 + (boost ? 0.013 : 0),
        ctx.currentTime,
        0.09,
      )
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.022)
      wind?.stop()
      low.stop(ctx.currentTime + 0.12)
      high.stop(ctx.currentTime + 0.12)
    },
  }
}

// Schedule the layers together so opening a hatch never cuts a beat.
function score(names: string[]) {
  if (localStorage.getItem('starfallMusic') === 'off') return
  const ctx = context()
  if (!ctx) return
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(output)
  const layers = names.map((name) => {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = 0
    source.loop = true
    source.connect(gain).connect(master)
    return { name, source, gain }
  })
  let stopped = false,
    started = false
  void Promise.all(layers.map((l) => loadClip(ctx, l.name, 'score'))).then((buffers) => {
    if (stopped || buffers.some((b) => !b)) return
    const start = ctx.currentTime + 0.03
    layers.forEach(({ source }, i) => {
      source.buffer = buffers[i]!
      source.start(start)
    })
    started = true
  })
  return {
    fade(volume: number, duration: number, levels: number[], layerFade = 0.28) {
      const now = ctx.currentTime
      master.gain.setTargetAtTime(volume, now, duration)
      layers.forEach(({ gain }, i) => gain.gain.setTargetAtTime(levels[i], now, layerFade))
    },
    quiet() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.045)
    },
    stop() {
      stopped = true
      for (const { source, gain } of layers) {
        if (started) source.stop()
        source.disconnect()
        gain.disconnect()
      }
      master.disconnect()
    },
  }
}

export function starfallMusic() {
  const ship = score(['orbital', 'pursuit', 'crown'])
  if (!ship) return
  let prev = ''
  return {
    mix(stage: number, combat: boolean, talking: boolean) {
      const key = [stage, combat, talking].join('/')
      if (prev === key) return
      prev = key
      ship.fade(talking ? 0.071 : 0.16, talking ? 0.055 : 0.31, [
        0.78,
        combat ? (stage === 3 ? 0.24 : stage >= 4 ? 1 : 0.68) : 0,
        stage >= 3 ? 1 : stage === 1 ? 0.48 : 0.12,
      ])
    },
    quiet() {
      prev = ''
      ship.quiet()
    },
    stop: () => ship.stop(),
  }
}

export function escapeMusic() {
  const track = 'bring-them-home'
  const flight = score([track])
  if (!flight) return
  return {
    play() {
      flight.fade(0.26, 0.05, [1], 0.05)
    },
    quiet: () => flight.quiet(),
    stop() {
      flight.stop()
      // Release the two-minute stereo buffer when returning to the lobby.
      clips.delete('score/' + track)
    },
  }
}

let danceBuffer: AudioBuffer | undefined
export function heartbeat(elapsed: number) {
  const ctx = context()
  if (!ctx) return () => {}
  if (!danceBuffer) {
    const track = heartbeatTrack(24_000)
    danceBuffer = ctx.createBuffer(1, track.length, 24_000)
    danceBuffer.getChannelData(0).set(track)
  }
  const voice = ctx.createBufferSource(),
    gain = ctx.createGain()
  voice.buffer = danceBuffer
  voice.loop = true
  gain.gain.value = 0.34
  voice.connect(gain).connect(output)
  voice.start(0, elapsed % phrase)
  return () => {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
    voice.stop(ctx.currentTime + 0.08)
  }
}
