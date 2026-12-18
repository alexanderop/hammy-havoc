import { laps, type Race } from './simulation.ts'

// Keep only the last five seconds of the final lap, at room snapshot frequency.
// No seat, connection, input or scoring state is ever restored from this buffer.
export function finishReplay() {
  const frames: Race[] = []
  let start = 0
  let cursor = 0
  function clear() {
    frames.length = 0
    start = cursor = 0
  }
  function capture(state: Race, id: number) {
    const p = state.drivers[id]
    if (p.finish || p.lapTimes.length < laps - 1) return
    const previous = frames.at(-1)
    if (previous && state.time - previous.time < 1 / 30 - 1e-6) return
    frames.push({
      ...state,
      drivers: state.drivers.map((q) => ({
        ...q,
        lapTimes: [...q.lapTimes],
        splits: [...q.splits],
      })),
      coinTimers: [...state.coinTimers],
      boxTimers: [...state.boxTimers],
      loose: state.loose.map((c) => ({ ...c })),
      orbs: state.orbs.map((o) => ({ ...o })),
      peels: state.peels.map((o) => ({ ...o })),
    })
    while (frames.length > 151 || state.time - frames[0].time > 5) frames.shift()
  }
  function begin() {
    cursor = 0
    start = frames[0]?.time ?? 0
    return frames.length > 1
  }
  function sample(dt: number) {
    start += dt * 0.78
    while (cursor + 1 < frames.length && frames[cursor + 1].time <= start) cursor++
    const frame = frames[cursor]
    const last = frames.at(-1)
    if (!frame || !last || start > last.time + 0.04) return
    return { frame, elapsed: start - frame.time }
  }
  return { clear, capture, begin, sample }
}
