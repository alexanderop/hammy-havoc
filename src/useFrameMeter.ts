import { ref } from 'vue'
import { FrameMeter } from './performance'

export function useFrameMeter() {
  const meter = new FrameMeter()
  const enabled = ref(new URLSearchParams(location.search).has('fps'))
  const reading = ref('Measuring FPS…')
  function reset() {
    meter.reset()
    reading.value = 'Measuring FPS…'
  }
  function toggle() {
    enabled.value = !enabled.value
    reset()
  }
  function record(now: number) {
    if (!enabled.value) return
    const sample = meter.sample(now)
    if (sample) reading.value = `${Math.round(sample.fps)} FPS · ${sample.worst.toFixed(1)} ms max`
  }
  return { enabled, reading, reset, toggle, record }
}
