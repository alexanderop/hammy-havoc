import type { ArenaDefinition } from './maps/definition'
import { stormAudio } from './maps/stormhold/audio'
import { frostlineAudio } from './maps/frostline/audio'
import { heartbeatTrack, phrase } from './heartbeat'
import { cues, renderCue, type Cue } from './soundscape'

let engine: AudioContext | undefined
let output: DynamicsCompressorNode
const bank = new Map<Cue, AudioBuffer>()
const foley = new Set<Cue>()
const muffled = new Map<Cue, AudioBuffer>()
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

function sample(ctx: AudioContext, cue: Cue, far = false): AudioBuffer {
  const cache = far ? muffled : bank
  let buffer = cache.get(cue)
  if (!buffer) {
    const data = far ? sample(ctx, cue).getChannelData(0).slice() : renderCue(cue, ctx.sampleRate)
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    if (far) {
      let low = 0
      for (let i = 0; i < data.length; i++) {
        low += 0.19 * (data[i] - low)
        data[i] = low
      }
    }
    buffer.getChannelData(0).set(data)
    cache.set(cue, buffer)
  }
  return buffer
}

export function sound(cue: Cue, volume = 0.42, pan = 0, pitch = 1, delay = 0, far = false) {
  const ctx = context()
  if (!ctx || volume < 0.012) return
  const buffer = sample(ctx, cue, far)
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

export type Syllable = {
  /** Pitch at the start, at the peak and at the end, in Hz. */
  pitch: [number, number, number]
  time: number
  /** Resonances of the throat. They turn a buzz into something with a mouth. */
  vowel: [number, number]
  /** 0 is a clean squeal, 1 a gravelly growl. */
  growl: number
}
/** Says a few syllables one after the other. */
export function utter(syllables: readonly Syllable[], level: number, pan: number) {
  const ctx = context()
  if (!ctx || level < 0.004) return
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = pan
  stereo.connect(output)
  let at = ctx.currentTime
  for (const { pitch, time, vowel, growl } of syllables) {
    const throat = ctx.createOscillator(),
      flutter = ctx.createOscillator(),
      depth = ctx.createGain(),
      breath = ctx.createGain()
    throat.type = growl > 0.3 ? 'sawtooth' : 'triangle'
    throat.frequency.setValueAtTime(pitch[0], at)
    throat.frequency.exponentialRampToValueAtTime(pitch[1], at + time * 0.35)
    throat.frequency.exponentialRampToValueAtTime(pitch[2], at + time)
    flutter.frequency.value = 9 + growl * 22
    depth.gain.value = pitch[1] * (0.025 + growl * 0.14)
    flutter.connect(depth).connect(throat.frequency)
    breath.gain.setValueAtTime(0.0001, at)
    breath.gain.exponentialRampToValueAtTime(level, at + Math.min(0.04, time * 0.2))
    breath.gain.setValueAtTime(level, at + time * 0.55)
    breath.gain.exponentialRampToValueAtTime(0.0001, at + time)
    throat.connect(breath)
    for (const [index, resonance] of vowel.entries()) {
      const mouth = ctx.createBiquadFilter(),
        share = ctx.createGain()
      mouth.type = 'bandpass'
      mouth.frequency.value = resonance
      mouth.Q.value = 3.5
      share.gain.value = index ? 1.1 : 2
      breath.connect(mouth).connect(share).connect(stereo)
    }
    throat.start(at)
    flutter.start(at)
    throat.stop(at + time)
    flutter.stop(at + time)
    at += time * 0.9
  }
}

// A rolling stereo bed under the transient sounds. Route it through the same
// compressor so a burst in the foreground naturally pushes the surf back.
export function ambience(theme: ArenaDefinition['theme']) {
  const ctx = context()
  if (!ctx) return
  // Synthesize the short effects once before the match clock starts.
  for (const cue of cues) sample(ctx, cue)
  // Playback stays synchronous, even when offline or before the metal layers load.
  for (const name of ['armor', 'bolt'] as const) {
    if (!foley.has(name)) {
      foley.add(name)
      const buffer = sample(ctx, name)
      void fetch('sound/' + name + '.mp3')
        .then(async (response) => {
          if (!response.ok) throw new Error(response.statusText)
          const layer = await ctx.decodeAudioData(await response.arrayBuffer())
          const mixed = ctx.createBuffer(1, Math.max(layer.length, buffer.length), ctx.sampleRate)
          const data = mixed.getChannelData(0)
          data.set(buffer.getChannelData(0))
          const recording = layer.getChannelData(0)
          for (let i = 0; i < recording.length; i++)
            data[i] = Math.tanh(0.52 * data[i] + recording[i] * 1.3)
          bank.set(name, mixed)
        })
        .catch(() => foley.delete(name))
    }
  }
  if (theme === 'frostline') return frostlineAudio(ctx, output)
  if (theme === 'stormhold') return stormAudio(ctx, output)
  const coastal = theme === 'cove'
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
    update: undefined,
    report: undefined,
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
let speaking: { source: AudioBufferSourceNode; gain: GainNode } | undefined
let request = 0

export function voicePlaying() {
  return !!speaking && engine?.state === 'running'
}

function loadClip(ctx: AudioContext, name: string) {
  const file = 'announcer/' + name.toLowerCase().replace(' ', '-')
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
  if (ctx)
    for (const name of [
      ...calls,
      'No Scope',
      'Sky Strike',
      'Stick',
      'Quickdraw',
      'Long Shot',
      'Reversal',
    ])
      void loadClip(ctx, name)
}

export function stopAnnouncer() {
  request++
  if (!speaking || !engine) return
  const now = engine.currentTime
  speaking.gain.gain.setTargetAtTime(0, now, 0.008)
  speaking.source.stop(now + 0.04)
  speaking = undefined
}

export async function announce(name: string, finished?: () => void, radio = false) {
  stopAnnouncer()
  if (!radio && localStorage.getItem('announcer') === 'off') return finished?.()
  const ctx = context()
  if (!ctx) return finished?.()
  const token = request
  const buffer = await loadClip(ctx, name)
  if (token !== request) return
  if (!buffer) return finished?.()
  const source = ctx.createBufferSource(),
    gain = ctx.createGain()
  source.buffer = buffer
  gain.gain.value = radio ? 1.12 : 0.76
  source.connect(gain).connect(output)
  speaking = { source, gain }
  source.addEventListener(
    'ended',
    () => {
      if (speaking?.source !== source) return
      speaking = undefined
      finished?.()
    },
    { once: true },
  )
  source.start()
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
