import { create, toBinary } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Game } from '../src/game'
import { layouts } from '../src/maps/registry'
import { FrameDecoder, FrameEncoder } from '../src/net/frames'
import { PatchSchema, SnapshotSchema } from '../src/net/gen/hammy/v1/snapshot_pb'
import { parseRoomMessage, updateFrame } from '../src/roomProtocol'

const options = {
  players: 8,
  map: 0,
  mode: 0,
  name: 'Bench',
  level: 1,
  skin: 0,
  online: true,
  room: 'BENCH',
}

function patch(base: number, sequence: number) {
  // Prepend whitespace so an accidental edit is observable even on an empty baseline.
  const value = create(PatchSchema, { base, runs: [1], cuts: [0], literals: [' '] })
  return toBinary(
    SnapshotSchema,
    create(SnapshotSchema, { sequence, body: { case: 'patch', value } }),
  )
}

describe('arena snapshot transport', () => {
  it('accepts only consecutive patches and preserves the baseline on rejection', () => {
    // Same sequence domain as verification/snapshots.qnt, including the uninitialized decoder.
    for (let last = 0; last <= 5; last++) {
      const json = JSON.stringify({ last })
      const keyframe = create(SnapshotSchema, {
        sequence: last,
        body: { case: 'keyframe', value: json },
      })
      for (let base = 0; base <= 5; base++) {
        for (let sequence = 0; sequence <= 5; sequence++) {
          const decoder = new FrameDecoder()
          if (last) decoder.decode(toBinary(SnapshotSchema, keyframe))
          const packet = patch(base, sequence)
          const label = `last=${last}, base=${base}, sequence=${sequence}`
          if (last && base === last && sequence === last + 1) {
            expect(decoder.decode(packet), label).toBe(' ' + json)
          } else {
            expect(() => decoder.decode(packet), label).toThrow()
            if (last) expect(decoder.decode(patch(last, last + 1)), label).toBe(' ' + json)
          }
        }
      }
    }
  })

  it('restores validated updates across every layout and roster size', () => {
    for (const selection of layouts()) {
      const room = new Game({ ...options, ...selection })
      const session = { layout: room.layout, options: room.options, id: 0 }
      const encoder = new FrameEncoder()
      const decoder = new FrameDecoder()
      for (let i = 0; i < 3; i++) {
        room.step(1 / 60)
        room.step(1 / 60)
        const json = updateFrame(room.state, room.shots.splice(0))
        const data = Uint8Array.from(encoder.encode(json)).buffer
        const restored = decoder.decode(data)
        expect(restored).toBe(json)
        expect(parseRoomMessage(restored, session)).toBeDefined()
      }
    }
  })

  it('rejects gaps and duplicate deltas, and resumes on a forced or periodic keyframe', () => {
    const room = new Game(options)
    const encoder = new FrameEncoder()
    const decoder = new FrameDecoder()
    const json = updateFrame(room.state, [])
    const first = encoder.encode(json)
    const second = encoder.encode(json)
    const third = encoder.encode(json)
    expect(() => decoder.decode(second)).toThrow('baseline')
    expect(decoder.decode(first)).toBe(json)
    expect(() => decoder.decode(third)).toThrow('baseline')
    expect(decoder.decode(second)).toBe(json)
    expect(() => decoder.decode(second)).toThrow('baseline')
    expect(decoder.decode(encoder.encode(json, true))).toBe(json)
    for (let i = 4; i < 120; i++) encoder.encode(json)
    expect(new FrameDecoder().decode(encoder.encode(json))).toBe(json)
  })

  it('preserves exact numbers, changing list lengths, escaped text and Unicode', () => {
    const encoder = new FrameEncoder()
    const decoder = new FrameDecoder()
    const padding = 'A'.repeat(200)
    for (const name of ['🐹', '🐸', '雪', '"Joe"', '01e-004', '🐵🐶🐹', '', 'Pip']) {
      const json = JSON.stringify({
        name,
        values: [Math.PI, -1.12e-8, Number.MAX_VALUE, Number.MIN_VALUE].slice(0, name.length),
        list: Array.from(name, (letter, i) => ({ letter, score: i + name.length })),
        padding,
      })
      expect(decoder.decode(encoder.encode(json))).toBe(json)
    }
  })

  it('keeps malformed edits from replacing the last good baseline', () => {
    const decoder = new FrameDecoder()
    const encoder = new FrameEncoder()
    const json = updateFrame(new Game(options).state, [])
    decoder.decode(encoder.encode(json))
    for (const change of [
      { runs: [0], cuts: [] },
      { runs: [1], cuts: [json.length + 1], literals: [''] },
      { runs: [0], cuts: [1], numbers: [Infinity] },
      { runs: [1], cuts: [0], numbers: [3] },
      { runs: [0], cuts: [0], literals: [''] },
    ]) {
      const value = create(PatchSchema, { base: 1, ...change })
      const invalid = create(SnapshotSchema, { sequence: 2, body: { case: 'patch', value } })
      expect(() => decoder.decode(toBinary(SnapshotSchema, invalid))).toThrow()
    }
    expect(() => decoder.decode(new ArrayBuffer(0))).toThrow()
    expect(() => decoder.decode(new ArrayBuffer(1_000_000))).toThrow()
    expect(decoder.decode(encoder.encode(json))).toBe(json)
  })

  it('leaves game validation in place for well-formed packets with bad state', () => {
    const game = new Game(options)
    const encoder = new FrameEncoder()
    const decoder = new FrameDecoder()
    const json = updateFrame(game.state, [])
    decoder.decode(encoder.encode(json))
    const invalid = json.replace('"winner":-1', '"winner":99')
    const restored = decoder.decode(encoder.encode(invalid))
    expect(parseRoomMessage(restored, { layout: game.layout, options, id: 0 })).toBeUndefined()
  })

  it('keeps 8-slot traffic below 12% of the JSON bytes including keyframes', () => {
    const game = new Game(options)
    const encoder = new FrameEncoder()
    const decoder = new FrameDecoder()
    let binary = 0
    let text = 0
    for (let i = 0; i < 240; i++) {
      game.step(1 / 60)
      game.step(1 / 60)
      const json = updateFrame(game.state, game.shots.splice(0))
      const packet = encoder.encode(json)
      expect(decoder.decode(packet)).toBe(json)
      binary += packet.byteLength
      text += Buffer.byteLength(json)
    }
    expect(binary / text).toBeLessThan(0.12)
  })
})
