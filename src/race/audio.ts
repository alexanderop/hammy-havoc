import { sound, tone } from '../audio'
import { raceFeedback } from './feedback'
import type { Driver } from './simulation'

export function raceAudio() {
  const music = new Audio(new URL('score/aurora-run.mp3', document.baseURI).href)
  music.loop = true
  music.volume = 0.38
  const ctx = window.AudioContext ? new AudioContext() : undefined
  const motor = ctx?.createOscillator(),
    level = ctx?.createGain()
  const hum = ctx?.createOscillator(),
    harmonics = ctx?.createGain()
  if (ctx && motor && level && hum && harmonics) {
    level.gain.value = 0
    harmonics.gain.value = 0.29
    motor.type = 'triangle'
    motor.connect(level).connect(ctx.destination)
    hum.connect(harmonics).connect(level)
    motor.start()
    hum.start()
  }
  const cues = raceFeedback(sound, tone)
  let playing = false
  let warned = false
  function update(p: Driver, t: number, enabled: boolean, score: boolean, incoming: boolean) {
    const listen = enabled && score
    if (listen !== playing) {
      playing = listen
      if (playing) void music.play().catch(() => {})
      else music.pause()
    }
    if (ctx && motor && hum && level) {
      const now = ctx.currentTime
      const frequency = (p.car === 'buggy' ? 38 : 69) + p.speed * 1.52 + (p.boost ? 16 : 0)
      motor.frequency.setTargetAtTime(frequency, now, 0.08)
      hum.frequency.setTargetAtTime(frequency * 2.013, now, 0.07)
      level.gain.setTargetAtTime(
        enabled && !p.finish && !p.fall ? 0.018 + p.speed * 0.00058 : 0,
        now,
        0.05,
      )
    }
    if (enabled && incoming && !warned) tone(410, 0.42, 1130, 0.1)
    warned = incoming
    if (enabled) cues(p, t)
  }
  function stop() {
    music.pause()
    if (ctx) void ctx.close()
  }
  return { update, stop }
}
