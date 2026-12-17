import { tracks } from './tracks/registry'
export const routes = tracks.map((t) => ({
  ...t,
  line: Array.from({ length: 160 }, (_, i) => {
    const p = t.pose((i * t.length) / 160).position
    return p.x + ',' + p.z
  }).join(' '),
}))
