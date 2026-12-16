import { expect, it } from 'vitest'
import { render } from 'vitest-browser-vue'
import PartyChat from '../src/PartyChat.vue'

it('preserves an unsent message across a disconnect and sends it only after confirmation', async () => {
  const chat = await render(PartyChat, { props: { history: [], offline: false } })
  const field = chat.getByRole('textbox', { name: 'Chat message' })
  const send = chat.getByRole('button', { name: 'Send message' })

  await field.fill('Meet at the bridge')
  await chat.rerender({ offline: true })
  await expect.element(field).toBeDisabled()
  await expect.element(send).toBeDisabled()

  await chat.rerender({ offline: false })
  await expect.element(field).toHaveValue('Meet at the bridge')
  expect(chat.emitted('send')).toBeUndefined()
  await send.click()
  await expect.element(field).toHaveValue('')
  expect(chat.emitted('send')).toEqual([['Meet at the bridge']])
})
