import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function change(page: Page, name: string) {
  await button(page, 'Change name').click()
  const field = page.getByRole('textbox', { name: 'Player name', exact: true })
  await field.fill(name)
  await button(page, 'Save name').click()
  await expect(page.getByRole('dialog', { name: 'Change name' })).toHaveCount(0)
}

test('change name from the preview and paused bot scoreboard, cancel and persist on reload', async ({
  page,
}) => {
  await page.goto('/')
  await change(page, '  Maple  ')
  await expect(button(page, 'Change name')).toHaveText('Maple')
  await button(page, 'Change name').click()
  await page.getByLabel('Player name').fill('   ')
  await expect(button(page, 'Save name')).toBeDisabled()
  await page.keyboard.press('Escape')
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await button(page, 'Pause').click({ timeout: 15_000 })
  await expect(page.getByText('Maple (You)')).toBeVisible()
  await change(page, 'Blossom')
  await expect(page.getByText('Blossom (You)')).toBeVisible()
  await button(page, 'Resume').click()
  await button(page, 'Pause').click()
  await expect(page.getByText('Blossom (You)')).toBeVisible()
  await button(page, 'Leave match').click()
  await page.reload()
  await expect(button(page, 'Change name')).toHaveText('Blossom')
})

test('guests and hosts change their own names in the party and during live play', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
  })
  try {
    await page.goto('/')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await friend.getByLabel('Player name').fill('Blue')
    await button(friend, 'Join match').click()
    await expect(page.getByLabel('Players', { exact: true })).toContainText('Blue')
    await change(page, 'Amber')
    await button(friend, 'Ready up').tap()
    await change(friend, 'Amber')
    await expect(page.getByLabel('Players', { exact: true })).toContainText('Amber 2')
    await expect(button(friend, 'Cancel ready')).toBeVisible()
    await friend.getByRole('textbox', { name: 'Chat message' }).fill('Ready!')
    await button(friend, 'Send message').tap()
    await expect(page.getByRole('log')).toContainText('Amber 2')
    await button(page, 'Ready up').click()
    for (const client of [page, friend]) await button(client, 'Pause').click({ timeout: 15_000 })
    await change(friend, 'Sky')
    await expect(page.getByText('Sky', { exact: true })).toBeVisible()
    await expect(friend.getByText('Sky (You)')).toBeVisible()
    await change(page, 'Sun')
    await expect(friend.getByText('Sun', { exact: true })).toBeVisible()
    await button(page, 'Resume').click()
    expect(await roomCode(page)).toBe(code)
    await button(friend, 'Leave match').tap()
    await expect(button(friend, 'Change name')).toHaveText('Sky')
  } finally {
    await friend.close()
  }
})

test('Slipstream drivers can change name on the grid and in the race menu', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  try {
    await page.goto('/?mode=race')
    await change(page, 'Dash')
    await button(page, 'Host').click()
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await guest.goto('/?mode=race')
    await button(guest, 'Join').click()
    await guest.getByLabel('Room code').fill(code)
    await button(guest, 'Join room').click()
    await expect(
      guest.getByRole('region', { name: 'Players' }).getByText('Dash', { exact: true }),
    ).toBeVisible()
    await change(guest, 'Comet')
    await expect(
      page.getByRole('region', { name: 'Players' }).getByText('Comet', { exact: true }),
    ).toBeVisible()
    await button(guest, 'Ready up').click()
    await button(page, 'Ready up').click()
    await button(guest, 'Race menu').click()
    await change(guest, 'Orbit')
    await expect(button(guest, 'Change name')).toHaveText('Orbit')
    await button(guest, 'Return to garage').click()
    await button(guest, 'Lobby').click()
    await expect(button(guest, 'Change name')).toHaveText('Orbit')
  } finally {
    await guest.close()
  }
})
