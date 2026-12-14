import { expect, test } from 'vitest'
import { novaSpeech } from '../src/novaSpeech'
import { radioLines } from '../src/radio'

test.each(radioLines.map((_, id) => id))('animates only Nova during radio line %i', (id) => {
  if ([0, 2, 4].includes(id)) {
    expect(novaSpeech(id, 0)).toBeUndefined()
    return
  }
  const motion = Array.from({ length: 300 }, (_, frame) => novaSpeech(id, frame / 50)!.open)
  expect(Math.min(...motion)).toBe(0)
  expect(Math.max(...motion)).toBeGreaterThan(0.6)
  expect(Math.max(...motion)).toBeLessThanOrEqual(1)
  expect(motion.at(-1)).toBe(0)
})
