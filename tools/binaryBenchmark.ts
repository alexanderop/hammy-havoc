import { Game } from '../src/game.ts'
import { layouts } from '../src/maps/registry.ts'
import { FrameEncoder, FrameDecoder } from '../src/net/frames.ts'
import { updateFrame } from '../src/roomProtocol.ts'
import { maxPlayers } from '../src/roster.ts'

const batches = Number(process.argv[2] ?? 300)
if (!Number.isSafeInteger(batches) || batches <= 0) throw new Error('Expected positive batch count')
let frames = 0
let textBytes = 0
let wireBytes = 0
let encodeMs = 0
let decodeMs = 0
for (const selection of layouts()) {
  if (selection.players !== maxPlayers) continue
  const room = new Game({
    ...selection,
    name: 'Bench',
    level: 1,
    skin: 0,
    online: true,
    room: 'BENCH',
  })
  const encoder = new FrameEncoder()
  const decoder = new FrameDecoder()
  for (let i = 0; i < batches && room.state.winner === -1; i++) {
    room.step(1 / 60)
    room.step(1 / 60)
    const json = updateFrame(room.state, room.shots.splice(0))
    const start = performance.now()
    const bytes = encoder.encode(json)
    const middle = performance.now()
    const restored = decoder.decode(bytes)
    const end = performance.now()
    if (json !== restored) throw new Error(`Mismatch on map ${selection.map} at batch ${i}`)
    encodeMs += middle - start
    decodeMs += end - middle
    textBytes += Buffer.byteLength(json)
    wireBytes += bytes.byteLength
    frames++
  }
}
console.log({
  frames,
  meanJsonBytes: Math.round(textBytes / frames),
  meanWireBytes: Math.round(wireBytes / frames),
  reductionPercent: (100 * (1 - wireBytes / textBytes)).toFixed(2),
  meanEncodeUs: Math.round((1000 * encodeMs) / frames),
  meanDecodeUs: Math.round((1000 * decodeMs) / frames),
})
