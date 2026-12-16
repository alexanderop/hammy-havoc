import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import { PatchSchema, SnapshotSchema, type Patch } from './gen/hammy/v1/snapshot_pb.ts'

// A fresh baseline every four seconds at the arena's 30 Hz broadcast rate.
// Force one earlier on joins, reconnects or a skipped send under backpressure.
const keyframeInterval = 120
const maxLength = 256 * 1024
const maxPacket = maxLength * 3 + 16

function numeric(code = -1) {
  return (code >= 48 && code <= 57) || code === 45 || code === 46 || code === 43 || code === 101
}

function lowSurrogate(code = -1) {
  return code >= 0xdc00 && code <= 0xdfff
}

// Find a short unchanged anchor after a string/boolean edit, optional field,
// or list insertion. A false match only costs additional edits, never data.
// Restrict the search to avoid quadratic work for unrelated snapshots.
function resume(previous: string, next: string, a: number, b: number) {
  const window = previous.slice(a, a + 1024)
  let best = 1024
  let sides = [previous.length, next.length]
  for (const skip of [0, 1, 2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 256, 512]) {
    const end = b + skip
    if (skip >= best || end + 6 > next.length) break
    if (lowSurrogate(next.codePointAt(end))) continue
    const cut = window.indexOf(next.slice(end, end + 6))
    if (cut !== -1 && cut + skip < best && (cut || skip)) {
      best = cut + skip
      sides = [a + cut, end]
    }
  }
  return sides
}

// Operate on canonical JSON directly so new gameplay fields participate
// automatically. The game schema still validates the reconstructed snapshot.
function diff(previous: string, next: string, base: number) {
  const patch = create(PatchSchema, { base })
  let a = 0
  let b = 0
  while (a < previous.length || b < next.length) {
    let keep = 0
    while (a + keep < previous.length && previous[a + keep] === next[b + keep]) keep++
    if (a + keep === previous.length && b + keep === next.length) break
    // A numeric token may share its sign, integer part or exponent prefix.
    while (keep && numeric(next.codePointAt(b + keep - 1))) keep--
    if (keep && lowSurrogate(next.codePointAt(b + keep))) keep--
    a += keep
    b += keep

    let endA = a
    let endB = b
    while (numeric(previous.codePointAt(endA))) endA++
    while (numeric(next.codePointAt(endB))) endB++
    const token = next.slice(b, endB)
    const value = Number(token)
    if (endA > a && endB > b && Number.isFinite(value) && String(value) === token) {
      patch.runs.push(keep * 2)
      patch.numbers.push(value)
    } else {
      ;[endA, endB] = resume(previous, next, a, b)
      patch.runs.push(keep * 2 + 1)
      patch.literals.push(next.slice(b, endB))
    }
    patch.cuts.push(endA - a)
    a = endA
    b = endB
  }
  return patch
}

function apply(previous: string, { cuts, runs, literals, numbers }: Patch) {
  if (cuts.length !== runs.length || literals.length + numbers.length !== runs.length)
    throw new Error('Invalid snapshot edit count')
  let result = ''
  let position = 0
  let literalIndex = 0
  let numberIndex = 0
  for (let i = 0; i < runs.length; i++) {
    const end = position + (runs[i] >>> 1)
    if (end + cuts[i] > previous.length) throw new Error('Invalid snapshot range')
    result += previous.slice(position, end)
    position = end + cuts[i]
    if (runs[i] & 1) {
      if (literalIndex >= literals.length) throw new Error('Missing snapshot literal')
      result += literals[literalIndex++]
    } else {
      const value = numbers[numberIndex++]
      if (!Number.isFinite(value)) throw new TypeError('Invalid snapshot number')
      result += String(value)
    }
    if (result.length > maxLength) throw new Error('Snapshot too large')
  }
  return result + previous.slice(position)
}

export class FrameEncoder {
  private sequence = 0
  private previous = ''

  encode(json: string, keyframe = false): Uint8Array {
    if (!json || json.length > maxLength) throw new Error('Invalid snapshot size')
    const sequence = this.sequence + 1
    const packet = create(SnapshotSchema, { sequence })
    let encoded: Uint8Array | undefined
    if (!keyframe && this.sequence % keyframeInterval !== 0) {
      packet.body = { case: 'patch', value: diff(this.previous, json, this.sequence) }
      encoded = toBinary(SnapshotSchema, packet)
    }
    if (!encoded || encoded.length >= json.length) {
      packet.body = { case: 'keyframe', value: json }
      encoded = toBinary(SnapshotSchema, packet)
    }
    this.previous = json
    this.sequence = sequence
    return encoded
  }
}

export class FrameDecoder {
  private sequence = 0
  private previous = ''

  decode(data: ArrayBuffer | Uint8Array): string {
    if (!data.byteLength || data.byteLength > maxPacket) throw new Error('Invalid frame size')
    const bytes = ArrayBuffer.isView(data) ? data : new Uint8Array(data)
    const { sequence, body } = fromBinary(SnapshotSchema, bytes, { readUnknownFields: false })
    if (!sequence || !body.case) throw new Error('Missing snapshot data')
    let json: string
    if (body.case === 'keyframe') {
      json = body.value
    } else {
      if (!this.sequence || body.value.base !== this.sequence || sequence !== this.sequence + 1)
        throw new Error('Missing snapshot baseline')
      json = apply(this.previous, body.value)
    }
    if (!json || json.length > maxLength) throw new Error('Invalid snapshot size')
    this.previous = json
    this.sequence = sequence
    return json
  }
}
