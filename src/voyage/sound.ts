import {
  ambience,
  announce,
  escapeMusic,
  motor,
  sound,
  starfallMusic,
  stopAnnouncer,
  tone,
  voiceTime,
} from '../audio'
import type { Journey } from './journey'
import type { Line } from './dialogue'

export class Radio {
  private score: ReturnType<typeof starfallMusic>
  private finale: ReturnType<typeof escapeMusic>
  private engine: ReturnType<typeof motor>
  private bed: ReturnType<typeof ambience>
  private phase = -1
  private note = 0
  private next = 0
  private speaking = false
  private offset = 0
  private playing: Line | undefined
  private last = -1
  private cueTime = -1
  private lastBeat = -1
  private silent = false
  private sequence = false
  start(id: number) {
    this.bed ??= ambience(id === 2 || id === 8 || id === 12, [3, 9, 11].includes(id))
    if (id === 12) this.finale ??= escapeMusic()
    else this.score ??= starfallMusic()
  }
  private say(line: Line) {
    this.playing = line
    this.speaking = true
    void announce(
      line === 'again' ? 'marigold-greeting' : 'voyage-' + line,
      () => {
        this.speaking = false
      },
      true,
      undefined,
      this.offset,
    )
  }
  pause() {
    this.offset = voiceTime() ?? this.offset
    stopAnnouncer()
    this.engine?.stop()
    this.engine = undefined
    this.bed?.listen(false)
    this.score?.quiet()
    this.finale?.quiet()
    this.phase = -1
  }
  resume() {
    if (!this.silent) this.bed?.listen(true)
    if (this.playing && this.speaking) this.say(this.playing)
  }
  close() {
    this.pause()
    this.score?.stop()
    this.finale?.stop()
    this.bed?.stop()
  }
  get active() {
    return this.speaking
  }
  sync(m: Journey) {
    const id = m.chapter.id
    const panel = m.panel
    const beat = panel && panel.preview >= 0 ? Math.floor(panel.time / 0.74) : -1
    if (beat !== this.lastBeat && panel && beat >= 0) {
      const pitch = [392, 494, 587, 784][panel.preview]
      tone(pitch, 0.42, pitch, 0.065, 'triangle')
    }
    this.lastBeat = beat
    if (this.last !== m.stage || this.playing !== m.voice || this.cueTime !== m.voiceAt) {
      this.cueTime = m.voiceAt
      this.last = m.stage
      this.offset = 0
      this.engine?.stop()
      this.engine = undefined
      this.speaking = false
      stopAnnouncer()
      this.playing = m.voice
      if (m.voice) this.say(m.voice)
      this.note = 0
      this.next = m.clock + 3
    }
    const quiet =
      (m.sequence && m.goal.task === 'airlock') || (id === 6 && m.stage === 8 && m.age > 5)
    if (quiet !== this.silent) {
      this.silent = quiet
      this.bed?.listen(!quiet)
      if (quiet) {
        this.score?.quiet()
        this.finale?.quiet()
      }
      this.phase = -1
    }
    if (m.sequence !== this.sequence) {
      this.sequence = m.sequence
      this.engine?.stop()
      this.engine = undefined
    }
    if (m.parked && this.engine) {
      this.engine.stop()
      this.engine = undefined
    }
    if (!quiet) {
      this.score?.mix(
        [3, 5, 9, 11].includes(id) ? 4 : id % 4,
        m.drones.length > 0 || !!m.goal.hazard,
        this.speaking,
      )
      if (this.finale && this.phase !== m.stage) {
        this.phase = m.stage
        this.finale.play()
      }
      if (m.riding || m.mode === 'rail' || m.flying) {
        this.engine ??= motor(m.mode === 'shuttle')
        this.engine?.drive(m.flying, m.speed, false)
      }
      if (
        !this.speaking &&
        m.clock > this.next &&
        localStorage.getItem('starfallMusic') !== 'off'
      ) {
        const tune = [392, 494, 587, 784, 740, 587, 494, 440]
        const f = tune[this.note % 8]
        const eerie = [5, 9, 11].includes(id)
        tone(f * (eerie ? 0.5 : 1), 1.6, f * (eerie ? 0.497 : 1), 0.018, 'triangle')
        if (eerie) tone(f * 0.748, 2.1, f * 0.75, 0.011)
        this.next = m.clock + (++this.note % 8 === 0 ? 25 : 0.54)
      }
    }
    for (const cue of m.effects) sound(cue, cue === 'step' ? 0.12 : 0.36)
    m.effects = []
  }
}
