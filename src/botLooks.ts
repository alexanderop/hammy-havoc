import { dress, hero, outfit, presets, styles } from './wardrobe.ts'
import { paints, paintIndex } from './catalog.ts'

// Generate the whole roster once on the simulation host. Seat zero also needs a
// bot look in case the original host leaves or moves to another seat.
export function botLooks(hostSkin = 0, random = Math.random) {
  function shuffle(values: number[]) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const temp = values[i]
      values[i] = values[j]
      values[j] = temp
    }
    return values
  }
  const pick = (values: number[]) => values[Math.floor(random() * values.length)]
  const suits = shuffle(presets.map((_, i) => i + 1))
  const host = outfit(hostSkin)
  if (host.suit) {
    const index = suits.indexOf(host.suit)
    suits[index] = suits[0]
    suits[0] = host.suit
  }
  const colors = shuffle(paints.map((_, i) => i).filter((i) => i !== paintIndex(hostSkin)))
  const poses = shuffle(styles.pose.map((_, i) => i))
  const trails = shuffle([0, 0, 1, 2, 3, 4, 6, 7])
  const costumes = shuffle(styles.fun.map((_, i) => i).slice(1))
  const backs = shuffle([0, 0, 0, 1, 2, 3, 4, 4])
  return suits.map((suit, i) => {
    const kit = outfit(hero(suit))
    // Give each team (even and odd seats) every celebration on a full roster.
    kit.pose = poses[(Math.floor(i / 2) + (i % 2)) % poses.length]
    kit.visor = pick([1, 2, 3, 4])
    kit.finish = pick([0, 1, 2, 3])
    kit.accent = pick([kit.accent, 11, 12, colors[(i + 1) % colors.length] + 1])
    kit.trail = trails[i]
    kit.crest = pick([1, 2, 3, 4, 5, 6])
    kit.back ||= backs[i]
    kit.cape ||= pick([0, 0, 3, 4, 6])
    // Keep domes, horns and crowns clear of bulky hats and costumes.
    if (suit === 6 || suit === 7 || suit === 8) kit.fun = pick([0, 0, 4])
    else if (random() < 0.5) kit.fun = costumes.pop()!
    else kit.helm = pick([1, 2, 3, 4])
    return dress(colors[i], kit)
  })
}
