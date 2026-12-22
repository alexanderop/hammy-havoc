import { clamp, type Pilot, type Point } from '../../arena'
import { hall, rampart } from './definition'

const inside = (reach: number, width: number) => clamp((width - reach) / 1.5 + 0.5, 0, 1)

/** How far a pilot stands under cover: 1 in the hall or colonnade, 0 in the open. */
export function sheltered({ x, y, z }: Point) {
  const vault = inside(Math.abs(x), hall.x) * inside(Math.abs(z), hall.z)
  const colonnade =
    inside(Math.abs(Math.abs(x) - 22.5), 3.5) *
    inside(Math.abs(z), 10) *
    clamp(rampart - 0.6 - y, 0, 1)
  return Math.max(vault, colonnade)
}

function noise(
  ctx: BaseAudioContext,
  seconds: number,
  shape: (white: number, t: number) => number,
) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let ear = 0; ear < 2; ear++) {
    const data = buffer.getChannelData(ear)
    for (let i = 0; i < data.length; i++) data[i] = shape(Math.random() * 2 - 1, i / ctx.sampleRate)
  }
  return buffer
}

// Rain, surf and thunder. A roof takes the hiss away and leaves the rumble.
export function stormAudio(ctx: BaseAudioContext, output: AudioNode, shelter = sheltered) {
  let low = 0
  const rain = noise(ctx, 5, (white) => {
    low += 0.02 * (white - low)
    return (white - low) * 0.3 + low * 1.2
  })
  let rumble = 0
  const thunder = noise(ctx, 5, (white, t) => {
    rumble += 0.012 * (white - rumble)
    const crack = white * 0.16 * Math.exp(-t * 9)
    const roll = 0.6 + 0.4 * Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1)
    return (rumble * 9 * roll * Math.min(1, t * 14) + crack) * Math.exp(-t * 0.95)
  })
  const master = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    bed = ctx.createGain()
  master.gain.value = 0
  bed.gain.value = 0.12
  filter.type = 'lowpass'
  filter.frequency.value = 7000
  filter.connect(bed).connect(master).connect(output)
  const loop = ctx.createBufferSource()
  loop.buffer = rain
  loop.loop = true
  loop.connect(filter)
  loop.start()
  const claps = new Set<AudioBufferSourceNode>()
  let enabled = true,
    rolling = false,
    lastMix = -Infinity
  master.gain.setTargetAtTime(1, ctx.currentTime, 0.3)
  return {
    report: undefined,
    update(
      player: Pick<Pilot, 'p'>,
      _look: unknown,
      _deck: unknown,
      _pads: unknown,
      signals: readonly Point[] | undefined,
    ) {
      const loud = !!signals?.length
      if (enabled && loud && !rolling) {
        const clap = ctx.createBufferSource(),
          gain = ctx.createGain()
        clap.buffer = thunder
        clap.playbackRate.value = 0.8 + Math.random() * 0.35
        gain.gain.value = 0.34
        clap.connect(gain).connect(master)
        claps.add(clap)
        clap.addEventListener(
          'ended',
          () => {
            claps.delete(clap)
            clap.disconnect()
            gain.disconnect()
          },
          { once: true },
        )
        clap.start()
      }
      rolling = loud
      const now = ctx.currentTime
      if (now - lastMix < 0.08) return
      lastMix = now
      const roof = shelter(player.p)
      filter.frequency.setTargetAtTime(7000 - 6100 * roof, now, 0.16)
      bed.gain.setTargetAtTime(0.12 - 0.035 * roof, now, 0.16)
    },
    listen(active: boolean) {
      enabled = active
      master.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.12)
    },
    stop() {
      loop.stop()
      for (const clap of claps) clap.stop()
      loop.disconnect()
      filter.disconnect()
      bed.disconnect()
      master.disconnect()
    },
  }
}
