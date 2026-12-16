import { roomCode } from './roomCode'
import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('Capture the Flag keeps rosters even and shows the team result on the scoreboard', async ({
  page,
}) => {
  await page.goto('/?map=sunspire')
  await button(page, 'More players').click()
  await button(page, 'Capture the Flag').click()
  await expect(page.getByLabel('Total players')).toHaveText('6')
  await button(page, 'Fewer players').click()
  await expect(button(page, 'Fewer players')).toBeDisabled()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await expect(page.getByLabel('Capture the Flag')).toContainText('Red · You', { timeout: 15_000 })
  await expect(page.getByText('Steal the Blue flag')).toBeVisible()
  await page.setViewportSize({ width: 750, height: 560 })
  const fuel = (await page.getByRole('meter', { name: 'Jetpack fuel' }).boundingBox())!
  const score = (await page.getByLabel('Capture the Flag').boundingBox())!
  expect(fuel.x + fuel.width).toBeLessThan(score.x)
  await button(page, 'Pause').click()
  await expect(page.getByText(/Red 0\s+\/\s+0 Blue/)).toBeVisible()
  await expect(page.getByText('Flags', { exact: true })).toBeVisible()
  await expect(page.getByText('Red', { exact: true })).toHaveCount(2)
  await expect(page.getByText('Blue', { exact: true })).toHaveCount(3)
})

test('online CTF assigns opposite teams, shares scores and replaces a disconnected human', async ({
  page,
  browser,
}) => {
  test.setTimeout(80_000)
  const guest = await browser.newPage({ viewport: { width: 720, height: 460 } })
  try {
    await page.goto('/?mode=ctf')
    await button(page, 'Online').click()
    await button(page, 'Instant room').click()
    const code = await roomCode(page)
    await guest.goto('/')
    await button(guest, 'Online').click()
    await button(guest, 'Join with room code').click()
    await guest.getByLabel('Room code', { exact: true }).fill(code)
    await button(guest, 'Join match').click()
    await expect(guest.getByLabel('Capture the Flag')).toContainText('Blue · You', {
      timeout: 15_000,
    })
    await expect(page.getByLabel('Capture the Flag')).toContainText('Red · You')
    await button(guest, 'Pause').click()
    if (!(await button(page, 'Resume').isVisible())) await button(page, 'Pause').click()
    await expect(page.getByText('Hammy 2', { exact: true })).toBeVisible()
    await expect(guest.getByText('Hammy 2 (You)')).toBeVisible()
    const score = /Red \d\s+\/\s+\d Blue/
    const hostScore = await page.getByText(score).textContent()
    if (!hostScore) throw new Error('Missing host score')
    await expect(guest.getByText(score)).toHaveText(hostScore)
    await guest.close()
    await expect(page.getByText('Bot 2 · Bot')).toBeVisible()
  } finally {
    if (!guest.isClosed()) await guest.close()
  }
})
