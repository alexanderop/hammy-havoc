import * as v from 'valibot'
import { integer } from '../validation'
import { chapters } from './chapters'

export const trimColors = ['#ffbd38', '#52ffcf', '#c998ff', '#ff7b99']
const count = (n: number) =>
  v.fallback(v.pipe(v.string(), v.regex(/^\d+$/), v.toNumber(), integer(0, n)), 0)
const key = (id: number, part: string) => 'aurelia.' + id + '.' + part
export function logbook(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const read = (id: number, part: string, max: number) =>
    v.parse(count(max), storage.getItem(key(id, part)))
  const write = (id: number, part: string, n: number) => storage.setItem(key(id, part), String(n))
  function entry(id: number) {
    return {
      stage: read(id, 'stage', (chapters[id - 2]?.stops.length ?? 1) - 1),
      cards: read(id, 'cards', 7),
      complete: !!read(id, 'won', 1),
      seconds: read(id, 'time', 1e7),
    }
  }
  function save(id: number, stage: number, bits: number, seconds: number, won = false) {
    write(id, 'stage', won ? 0 : stage)
    write(id, 'cards', entry(id).cards | bits)
    write(id, 'time', Math.floor(seconds))
    if (won) write(id, 'won', 1)
    write(0, 'next', won && id < 12 ? id + 1 : id)
  }
  return {
    entry,
    save,
    next: () => read(0, 'next', 12) || 1,
    paint: () => read(0, 'color', trimColors.length - 1),
    choose: (i: number) => write(0, 'color', i),
  }
}
export function total(bits: number) {
  return (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1)
}
