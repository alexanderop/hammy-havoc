import type { CampaignState } from './campaign'
export const radioLines = [
  'Ranger, rescue Princess Nova from the aliens! Get to the hangar!',
  'It’s Nova! Take the side passages. Run past them, Ranger!',
  'Two orange locks are feeding the reactor. Shoot them both!',
  'Ranger! The hull’s gone! Use your jetpack to cross!',
  'The big one’s linked to the door. Bring it down!',
  'I see you! Watch out, there’s a dropship coming in!',
  'You made it! Come get me out of here!',
  'Thanks, Ranger! Let’s get this ship home.',
]
// Clip lengths in milliseconds plus a short reading margin.
const durations = [4100, 5250, 4050, 4200, 3350, 3750, 3000, 3200]
export function transmission(c: CampaignState) {
  const id = c.rescued ? 7 : c.stage === 5 && !c.remaining ? 6 : c.stage
  const nova = ![0, 2, 4].includes(id)
  return {
    id,
    duration: durations[id],
    speaker: nova ? 'Princess Nova' : 'Captain',
    nova,
    text: radioLines[id],
  }
}
