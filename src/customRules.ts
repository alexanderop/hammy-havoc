import * as v from 'valibot'
import {
  oddballMode,
  escortMode,
  ctfMode,
  deathmatchMode,
  invasionMode,
  fiestaMode,
} from './matchRules.ts'

export const noMove = 3
export const botLevels = [0, 1, 2, noMove] as const
export const botDifficulty = ['Easy', 'Medium', 'Hard', 'No Move'] as const
export const targets = [10, 30, 3, 6, 25, 10, 3, 60]
export const durations = [60, 120, 180, 300, 360, 600] as const
export const respawns = [1, 2.7, 5, 10] as const
export const speeds = [75, 100, 125, 150] as const
export function scoreChoices(mode: number) {
  switch (mode) {
    case escortMode: {
      return [1, 2, 3]
    }
    case ctfMode: {
      return [1, 2, 3, 5, 7]
    }
    case invasionMode: {
      return [3, 6, 10, 15, 20]
    }
    case oddballMode:
    case 1: {
      return [10, 20, 30, 60, 90]
    }
    case deathmatchMode: {
      return [5, 10, 15, 25, 50, 75]
    }
    default: {
      return [3, 5, 10, 15, 20, 30]
    }
  }
}

export const ruleSchema = v.strictObject({
  target: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(90)),
  seconds: v.picklist(durations),
  respawn: v.picklist(respawns),
  speed: v.picklist(speeds),
  lowGravity: v.boolean(),
  bots: v.picklist(botLevels),
})
export type Rules = v.InferOutput<typeof ruleSchema>
export function standardRules(mode: number): Rules {
  return {
    target: targets[mode],
    seconds: mode === ctfMode ? 360 : 180,
    respawn: mode === escortMode ? 5 : 2.7,
    speed: 100,
    lowGravity: false,
    bots: 1,
  }
}
export function sameRules(a: Rules, b: Rules) {
  return (
    a.target === b.target &&
    a.seconds === b.seconds &&
    a.respawn === b.respawn &&
    a.speed === b.speed &&
    a.lowGravity === b.lowGravity &&
    a.bots === b.bots
  )
}
export function goal(mode: number, target = targets[mode]) {
  switch (mode) {
    case escortMode: {
      return (
        'Escort the Sunseed through ' +
        target +
        (target === 1 ? ' district' : ' districts') +
        ', then switch sides.'
      )
    }
    case ctfMode: {
      return 'Steal their flag and bring it home. First to ' + target + '.'
    }
    case invasionMode: {
      return 'Look up! First to down ' + target + ' saucers wins.'
    }
    case oddballMode: {
      return 'Hold the ball for ' + target + ' team seconds. Throw it to pass or reset.'
    }
    case 1: {
      return 'Hold the center alone for ' + target + ' seconds.'
    }
    case deathmatchMode: {
      return 'First team to ' + target + ' knockouts wins.'
    }
    case fiestaMode: {
      return 'Two random picks each life. First to ' + target + ' knockouts.'
    }
    default: {
      return 'First to ' + target + ' knockouts wins.'
    }
  }
}
