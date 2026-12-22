import { beatLeader, clear, drop, hold, reach, say, story } from '../../kit/story.ts'

// A short sample that uses every building block once. Copy it to start a new mission.
export default story({
  title: 'Dust Road',
  chapter: 3,
  brief: 'A relay has gone quiet at the end of the road. Get there, wake it up and keep it alive.',
  script: [
    say('mochi', 'You are down in one piece. The relay is straight north.'),
    say('pip', 'Two of them ahead. One is snoring!'),
    clear('camp'),
    say('alpha', 'Who let the furball in? Stop it!'),
    beatLeader('yard'),
    say('pip', 'Careful, long rifles on the towers.'),
    clear('pass', { hint: 'Break the line of sight, then climb the shield wall from the side.' }),
    say('mochi', 'I can see the relay. Go!'),
    clear('relay'),
    reach('relay', { title: 'Wake the relay' }),
    say('mochi', 'It needs a minute to start. They know you are there.'),
    hold('relay', 60, ['s s s', 'B s s']),
    say('pip', 'Something huge is falling. Something REALLY huge.'),
    drop('relay', 'C', { title: 'Bring down the Crusher' }),
    say('mochi', 'The relay is singing. Good work.'),
  ],
})
