import { expect, it } from 'vitest'
import { render } from 'vitest-browser-vue'
import PartyRoom from '../src/PartyRoom.vue'

it('sends the latest vote when ready is pressed before the server replies', async () => {
  const room = await render(PartyRoom, {
    props: {
      room: 'ABCDE',
      id: 0,
      rematch: false,
      offline: false,
      race: true,
      leader: 'Aurora Run',
      subtitle: 'Slipstream',
      description: '3 laps',
      choices: [
        { index: 1, name: 'Aurora Run' },
        { index: 2, name: 'Willow Creek' },
      ],
      party: {
        members: [{ id: 0, name: 'Pilot', vote: 1, skin: 0, ready: false }],
        players: 8,
        reserved: 0,
        countdown: 0,
        locked: false,
        history: [],
      },
    },
  })
  const vote = room.getByRole('combobox', { name: 'Vote for a race' })
  await vote.selectOptions('2')
  await room.getByRole('button', { name: 'Ready up' }).click()
  expect(room.emitted('action')).toEqual([[{ vote: 2, ready: false }], [{ vote: 2, ready: true }]])
})
