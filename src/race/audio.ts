import { sound, tone } from '../audio'
import { course } from './tracks/registry'
import { raceFeedback } from './feedback'
import { lap, laps, tier, type Driver, type Race } from './simulation'

// Filter once into seamless stereo beds. Pitch and gain follow the kart,
// so a long corner doesn't trigger a fresh sample on every snapshot.
function roadNoise(ctx: AudioContext, skid: boolean) {
  const voice = ctx.createBufferSource()
  const gain = ctx.createGain()
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate)
  for (let ear = 0; ear < 2; ear++) {
    const data = buffer.getChannelData(ear)
    let low = 0,
      mid = 0
    for (let i = 0; i < data.length; i++) {
      const n = Math.random() * 2 - 1
      low += 0.018 * (n - low)
      mid += (skid ? 0.34 : 0.11) * (n - mid)
      if (skid) {
        const phase = (i / ctx.sampleRate) * Math.PI * 2
        const squeal = Math.sin(phase * 718 + 2.8 * Math.sin(phase * 8) + mid)
        data[i] = (mid - low) * 0.82 + squeal * 0.095
      } else data[i] = low + (mid - low) * 0.31
    }
  }
  voice.buffer = buffer
  voice.loop = true
  gain.gain.value = 0
  voice.connect(gain).connect(ctx.destination)
  voice.start()
  return (amount: number, pitch: number) => {
    gain.gain.setTargetAtTime(amount, ctx.currentTime, 0.054)
    voice.playbackRate.setTargetAtTime(pitch, ctx.currentTime, 0.09)
  }
}

function engine(ctx: AudioContext) {
  const motor = ctx.createOscillator(),
    level = ctx.createGain()
  const hum = ctx.createOscillator(),
    harmonics = ctx.createGain()
  const rival = ctx.createOscillator(),
    pan = ctx.createStereoPanner(),
    distance = ctx.createGain()
  const wind = roadNoise(ctx, false)
  const rail = roadNoise(ctx, true)
  const tyres = roadNoise(ctx, true)
  level.gain.value = distance.gain.value = 0
  harmonics.gain.value = 0.25
  motor.type = rival.type = 'triangle'
  motor.connect(level).connect(ctx.destination)
  hum.connect(harmonics).connect(level)
  rival.connect(distance).connect(pan).connect(ctx.destination)
  motor.start()
  hum.start()
  rival.start()
  let gear = 0
  return (p: Driver, state: Race, enabled: boolean) => {
    const now = ctx.currentTime
    const rev = state.time < 0 ? Math.min(1, p.launch * 3) : 0
    const speed = p.speed
    rail(enabled && p.ride ? 0.07 : 0, 0.51 + 0.003 * speed)
    const base = p.car === 'buggy' ? 43 : p.car === 'interceptor' ? 56 : 68
    // Hysteresis keeps the transmission from hunting as a boost runs out.
    if (gear < 3 && speed > 20 + gear * 16) gear++
    if (gear > 0 && speed < gear * 16 - 1) gear--
    const frequency =
      base + speed * 2.35 - gear * 21 + rev * (62 + 4 * Math.sin(now * 24)) + (p.boost ? 17 : 0)
    motor.frequency.setTargetAtTime(frequency, now, 0.056)
    hum.frequency.setTargetAtTime(frequency * 2.013, now, 0.052)
    level.gain.setTargetAtTime(enabled ? 0.02 + speed * 0.00052 + rev * 0.025 : 0, now, 0.045)
    const flow = Math.min(1.3, speed / 61)
    wind(
      enabled ? 0.14 * flow * flow + 0.042 * p.draft + (p.air ? 0.06 : 0) : 0,
      0.68 + 0.61 * flow,
    )
    tyres(
      enabled && !p.hop && !p.air && (p.drift || p.stun || rev) ? 0.064 + 0.01 * tier(p) : 0,
      0.76 + 0.09 * tier(p) + 0.16 * flow,
    )
    let nearest = 18
    let beside = 0
    let pitch = 80
    for (const q of state.drivers) {
      if (q.id === p.id || q.finish || q.fall) continue
      const ahead = course(state.track).gap(p.d, q.d)
      const range = Math.hypot(ahead, q.x - p.x, q.air - p.air)
      if (range >= nearest) continue
      nearest = range
      beside = Math.tanh((q.x - p.x) * 0.29)
      pitch =
        (57 + q.speed * 1.35) *
        (1 - Math.tanh(ahead * 0.3) * Math.tanh((q.speed - speed) / 15) * 0.16)
    }
    pan.pan.setTargetAtTime(beside, now, 0.072)
    rival.frequency.setTargetAtTime(pitch, now, 0.078)
    distance.gain.setTargetAtTime(enabled ? 0.033 * (1 - nearest / 18) ** 2 : 0, now, 0.06)
  }
}

export function raceAudio(id: string) {
  const music = new Audio(new URL('score/' + id + '.mp3', document.baseURI).href)
  music.loop = true
  music.volume = 0.38
  const ctx = window.AudioContext ? new AudioContext() : undefined
  const drive = ctx && engine(ctx)
  const cues = raceFeedback(sound, tone)
  let playing = false
  let warned = ''
  let beat = -1
  const track = course(id)
  // Aurora's loop is 32 bars at 146 bpm. Follow the audio playhead across
  // pause, the loop point and the faster final lap.
  function scoreSection(p: Driver) {
    if (!ctx || !track.split || music.paused || p.finish) return
    const pulse = Math.floor((music.currentTime * 146) / 30)
    if (pulse === beat) return
    beat = pulse
    const d = track.wrap(p.d)
    const water = track.current && d > track.current[0] && d < track.current[1]
    const ascent = d >= 850 && d < 1180
    const reactor = d > track.split[1] && d < 2120
    const finale = lap(p) === laps && d >= 2120
    if (!water && !ascent && !reactor && !finale) return
    const now = ctx.currentTime
    const voice = ctx.createOscillator(),
      gain = ctx.createGain()
    const accent = pulse % 4 === 0
    voice.type = water ? 'sine' : reactor ? 'triangle' : 'sine'
    const note = reactor
      ? accent
        ? 155
        : 93
      : water
        ? pulse % 3
          ? 740
          : 988
        : [494, 740, 988, 1175, 1480, 1175, 988, 740][pulse % 8]
    voice.frequency.setValueAtTime(note, now)
    voice.frequency.exponentialRampToValueAtTime(
      reactor ? 45 : water ? note * 1.5 : note,
      now + 0.11,
    )
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(
      (accent ? 1 : 0.53) * (reactor ? 0.065 : water ? 0.018 : 0.024),
      now + 0.008,
    )
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (ascent || finale ? 0.45 : 0.17))
    voice.connect(gain).connect(ctx.destination)
    voice.start()
    voice.stop(now + 0.46)
  }
  function update(
    p: Driver,
    state: Race,
    enabled: boolean,
    score: boolean,
    incoming: 'Crown' | 'Tracker' | '',
    finishPlace: number,
  ) {
    const listen = enabled && score
    if (listen !== playing) {
      playing = listen
      if (playing) void music.play().catch(() => {})
      else music.pause()
    }
    if (listen) scoreSection(p)
    const tempo = lap(p) === laps && !p.finish ? 1.09 : 1
    if (music.playbackRate !== tempo) music.playbackRate = tempo
    drive?.(p, state, enabled && !p.finish && !p.fall)
    if (enabled && incoming && incoming !== warned) {
      if (incoming === 'Crown') tone(410, 0.42, 1130, 0.1)
      else tone(970, 0.27, 490, 0.076)
    }
    warned = enabled ? incoming : ''
    if (enabled) cues(p, state.time, finishPlace)
  }
  function stop() {
    music.pause()
    if (ctx) void ctx.close()
  }
  return { update, stop }
}
