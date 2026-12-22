import {
  beatLeader,
  boss,
  clear,
  cue,
  drop,
  hold,
  listen,
  reach,
  say,
  story,
} from '../../kit/story.ts'

// The opening mission. Each area teaches one thing, and the last one asks for all of them.
export default story({
  title: 'Lights Out',
  chapter: 1,
  place: 'Glow City · Night shift',
  brief: 'A quiet night on the roofs of Glow City. Then every light goes out at once.',
  script: [
    say('mochi', 'Quiet night, ranger. Look over the edge, then go to bed.'),
    reach('rooftop', { title: 'Finish your round', opens: [] }),

    say('pip', 'Pretty stars. That one is moving. Is it supposed to move?'),
    listen('Enjoy the view'),

    cue({ power: 0.3, ship: 'here' }),
    say('pip', 'Mochi? The whole city just went dark.'),
    say('mochi', 'Forget the city. Look UP.'),
    listen('Look up'),

    drop('rooftop', 's s s', {
      title: 'Hold the roof',
      hint: 'They drop where the light hits the floor.',
    }),

    say('mochi', 'The Sunseed is off. Without it, nothing in Glow City runs.'),
    say('alpha', 'So warm down here. TAKE IT ALL!'),
    beatLeader('market', {
      hint: 'Break its shield, then finish it. Its Squeakers are only brave while it stands.',
    }),

    say('pip', 'Nibblers. Dozens. All asleep.'),
    say('mochi', 'Then walk. Do not sprint, do not shoot.'),
    reach('tunnel', {
      title: 'Sneak through the nest',
      hint: 'Sprinting and gunfire wake them up.',
    }),

    say('pip', 'Red beams on the avenue! When one stops moving, MOVE.'),
    clear('avenue', {
      hint: 'Stay behind the containers. Get around the shield, or shoot after it bashes.',
    }),

    say('mochi', 'There it is. Still in one piece. Get to it.'),
    reach('core', { title: 'Reach the Sunseed', opens: [] }),

    cue({ power: 0.55 }),
    say('mochi', 'It is waking up. Give it a minute and a half!'),
    say('krag', 'NO! That little sun is OURS!'),
    hold('core', 90, ['s s s', 'n n n n n', 'B s s'], {
      title: 'Protect the Sunseed',
      hint: 'Keep moving around it until it is awake.',
    }),

    cue({ power: 0.4 }),
    say('pip', 'Something big. Something with a NAME.'),
    say('krag', 'I am Krag. My world is ice. Yours will keep us warm.'),
    boss('core', 'A', {
      name: 'Krag',
      tough: 1.5,
      calls: ['s s', 'n n n n'],
    }),

    cue({ power: 1.12, core: true, ship: 'leaving' }),
    say('mochi', 'Sunseed is LIT! Look at them run!'),
    say('squeaker', 'It was warm… for a minute it was so warm…'),
    say('pip', 'Mochi? Was that one… crying?'),
    say('mochi', 'Get some sleep, ranger. I think this is only the beginning.'),
  ],
})
