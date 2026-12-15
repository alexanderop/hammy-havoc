import { targetFps } from '../src/performance'

// Evaluate every overlapping one-second frame budget, so a dip crossing
// a second boundary cannot disappear into the overall average.
export function frameReport(timestamps: number[]) {
  const last = timestamps.at(-1)
  if (last === undefined || timestamps.length <= targetFps)
    throw new Error('Insufficient rendered frames')
  const gaps: number[] = []
  let slowest = 0
  for (let i = 1; i < timestamps.length; i++) {
    const gap = timestamps[i] - timestamps[i - 1]
    if (!(gap > 0) || !Number.isFinite(gap)) throw new Error('Invalid frame timestamps')
    gaps.push(gap)
    if (i >= targetFps) slowest = Math.max(slowest, timestamps[i] - timestamps[i - targetFps])
  }
  gaps.sort((a, b) => a - b)
  return {
    frames: gaps.length,
    fps: (gaps.length * 1000) / (last - timestamps[0]),
    minimumFps: (targetFps * 1000) / slowest,
    p99Ms: gaps[Math.ceil(gaps.length * 0.99) - 1],
    worstMs: gaps.at(-1) ?? 0,
  }
}
