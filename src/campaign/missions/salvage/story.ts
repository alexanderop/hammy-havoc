import { clear, collect, cue, hear, hold, refill, say, story } from '../../kit/story.ts'

// A sample built from nothing but ready-made rooms. Copy it to start a mission that goes indoors.
export default story({
  title: 'Salvage',
  chapter: 5,
  brief: 'A small depot with one thing worth taking. Three rooms, in and out.',
  script: [
    say('mochi', 'One depot, one core. In and out.'),
    clear('gatehouse', { opens: ['passage'] }),
    say('pip', 'It gets tight in there.'),
    clear('passage', { opens: [] }),
    clear('vault', { opens: [] }),
    collect('core', { opens: [] }),
    cue({ lights: { vault: 0.1, passage: 0.1 } }),
    hear('skitter'),
    say('pip', 'Something is in the vents.'),
    hold('core', 25, ['n n n n n n', 'i n n n n n n'], { opens: [] }),
    refill('passage', 'n n n i'),
    say('mochi', 'That is all of them in here. Now the way back.'),
    clear('passage', { title: 'Clear the way back', opens: [] }),
    say('mochi', 'Good haul. Come home.'),
  ],
})
