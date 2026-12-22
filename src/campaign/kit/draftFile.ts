import * as v from 'valibot'
import { slug } from './drawing.ts'

/** What the workshop sends to the development server. A story comes with a new mission only. */
export const missionDraft = v.object({
  id: v.pipe(v.string(), v.maxLength(40), v.regex(slug)),
  map: v.pipe(v.string(), v.minLength(1)),
  story: v.optional(v.pipe(v.string(), v.minLength(1))),
})

export const blankMap = `look: desert
1: goal

== finish
####################
#..................#
#.........1........#
#..................#
#...oo........oo...#
#..................#
#......s....s......#
#..................#
#........--........#
#..................#
#.........@........#
########....########

== start
########XXXX########
#..................#
#....s.............#
#.........oo.......#
#..................#
#...oo.............#
#..............--..#
#..................#
#..................#
#.........P........#
####################
`

export const blankStory = (
  title: string,
  chapter: number,
) => `import { clear, reach, say, story } from '../../kit/story.ts'

export default story({
  title: ${quote(title)},
  chapter: ${chapter},
  brief: 'What is this mission about?',
  script: [
    say('mochi', 'Something is moving up ahead.'),
    clear('start'),
    clear('finish'),
    reach('goal'),
    say('mochi', 'That was the last of them.'),
  ],
})
`
const quote = (text: string) => "'" + text.replaceAll(/[\\']/g, String.raw`\$&`) + "'"
