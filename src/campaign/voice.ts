import { sound, tone, utter, type Syllable } from '../audio'
import type { Alien, AlienKind } from './alien'
import { character, type Line } from './cast'

// Synthetic throats. Pitch and contour carry the mood before any words are read.
type Throat = { pitch: number; vowel: [number, number]; growl: number; level: number; pace: number }
const throats: Record<AlienKind, Throat> = {
  squeaker: { pitch: 620, vowel: [900, 2300], growl: 0.05, level: 0.1, pace: 0.1 },
  alpha: { pitch: 118, vowel: [520, 1150], growl: 0.75, level: 0.2, pace: 0.2 },
  bulwark: { pitch: 205, vowel: [430, 900], growl: 0.4, level: 0.15, pace: 0.16 },
  crusher: { pitch: 62, vowel: [300, 700], growl: 1, level: 0.3, pace: 0.34 },
  stalker: { pitch: 340, vowel: [1500, 3100], growl: 0.32, level: 0.08, pace: 0.15 },
  nibbler: { pitch: 980, vowel: [1400, 2900], growl: 0.1, level: 0.05, pace: 0.07 },
}
/** Pitch at the start, peak and end of a syllable, relative to the speaker, and its length. */
type Note = [from: number, peak: number, to: number, long: number]
const moods = {
  chatter: [
    [1, 1.2, 0.95, 1],
    [1.1, 1.35, 1, 0.8],
    [1, 1.1, 0.75, 1.3],
  ],
  alarm: [
    [0.9, 1.9, 1.7, 1],
    [1.3, 2.3, 1.5, 2.2],
  ],
  roar: [
    [0.7, 1.7, 1.5, 1.6],
    [1.5, 1.9, 0.6, 3.6],
  ],
  panic: [
    [1.2, 2.2, 1.6, 1.2],
    [1.5, 2.5, 1.7, 1.2],
    [1.6, 2.8, 1.3, 3],
  ],
  whimper: [
    [1.5, 1.4, 1, 1.5],
    [1.4, 1.3, 0.85, 2],
  ],
  effort: [[0.9, 1.6, 0.7, 1.8]],
  reel: [
    [1.7, 2.1, 1, 1.2],
    [1.1, 1, 0.55, 2],
  ],
  death: [
    [1.4, 2, 1.1, 1.3],
    [1.2, 1, 0.35, 4],
  ],
} satisfies Record<string, Note[]>
type Mood = keyof typeof moods

function moodOf({ kind, action }: Alien): Mood {
  switch (action) {
    case 'startle': {
      return kind === 'alpha' || kind === 'crusher' ? 'roar' : 'alarm'
    }
    case 'charge':
    case 'taunt':
    case 'martyr': {
      return 'roar'
    }
    case 'flee': {
      return 'panic'
    }
    case 'cower': {
      return 'whimper'
    }
    case 'slam':
    case 'throw': {
      return 'effort'
    }
    case 'recover': {
      return 'reel'
    }
    case 'sleep':
    case 'guard':
    case 'fight':
    case 'suppress':
    case 'cover':
    case 'peek':
    case 'search':
    case 'aim':
    case 'leap':
    case 'swarm':
    case 'brace': {
      return 'chatter'
    }
  }
}

const reach = 40
function speak(kind: AlienKind, mood: Mood, seat: number, distance: number, pan: number) {
  const { pitch, vowel, growl, level, pace } = throats[kind]
  // Everyone in a squad has a slightly different voice.
  const own = pitch * (0.9 + ((seat * 0.37) % 1) * 0.22)
  const words: Syllable[] = moods[mood].map(([from, peak, to, long]) => ({
    pitch: [own * from, own * peak, own * to],
    time: pace * long,
    vowel,
    growl,
  }))
  const loud = mood === 'roar' || mood === 'panic' || mood === 'death' ? 1.5 : 1
  utter(words, level * loud * Math.max(0, 1 - distance / reach), pan)
}

export function voice(alien: Alien, seat: number, distance: number, pan: number) {
  // A rising whine for as long as the beam is hunting. It has to stay unmistakable.
  if (alien.kind === 'stalker' && alien.action === 'aim')
    tone(420, 1.1, 1650, 0.08 * Math.max(0, 1 - distance / reach), 'sine')
  else speak(alien.kind, moodOf(alien), seat, distance, pan)
}

/** A burst of babble under a subtitle. Longer lines get more syllables. */
export function babble({ who, text }: Line) {
  const { pitch, growl } = character(who)
  const count = Math.min(9, text.split(/\s+/).length)
  const words = Array.from({ length: count }, (_, i): Syllable => {
    // The words decide the melody, so a line always sounds the same.
    const step = ((text.codePointAt(i * 3) ?? 97) % 7) / 7
    const own = pitch * (0.88 + step * 0.3)
    return {
      pitch: [own, own * 1.12, own * (i === count - 1 ? 0.78 : 0.96)],
      time: 0.09 + step * 0.06,
      vowel: [520 + step * 480, 1500 + step * 900],
      growl,
    }
  })
  utter(words, 0.07 + growl * 0.05, 0)
}

export function deathCry({ kind }: Alien, seat: number, distance: number, pan: number) {
  if (kind === 'nibbler') sound('jelly', 0.2 * Math.max(0, 1 - distance / 24), pan, 1.9)
  else speak(kind, 'death', seat, distance, pan)
}

/** A carried shield rings while it holds and shatters when it goes. */
export function shieldRing(left: number, distance: number, pan: number) {
  const near = Math.max(0, 1 - distance / reach)
  if (left) sound('shield', 0.2 * near, pan, 0.7 + 0.5 * (1 - left))
  else sound('crack', 0.55 * near, pan, 0.72)
}
