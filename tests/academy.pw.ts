import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('finish a mission with real inputs, save a patch, then skip and replay', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await button(page, 'Tutorial').click()
  await button(page, 'Field guide').click()
  await expect(page.getByText('Gear locker')).toBeVisible()
  await button(page, 'Missions').click()
  await button(page, 'Start tutorial').click()
  const coach = page.getByRole('status', { name: 'Tutorial' })
  await expect(coach).toContainText('Catch the golden paw', { timeout: 15_000 })
  await page.keyboard.down('w')
  await expect(coach).toContainText('Dash across the pool')
  await page.keyboard.down('Shift')
  await expect(coach).toContainText('Hop like a hamster')
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await page.keyboard.down('Space')
  await expect(coach).toContainText('Land to refuel')
  await page.keyboard.up('Space')
  await expect(coach).toContainText('Do the Heartbeat', { timeout: 10_000 })
  await page.keyboard.press('b')
  await expect(page.getByRole('dialog', { name: 'Mission complete' })).toBeVisible()
  await page.getByRole('button', { name: /Next · Meet Mochi/ }).click()
  await expect(coach).toContainText('Watch the blue bar')
  await page.keyboard.press('Escape')
  await button(page, 'Skip').click()
  await expect(coach).toContainText('Top up your gear')
  await button(page, 'Pause').click()
  await button(page, 'Retry').click()
  await expect(coach).toContainText('Top up your gear')
  await button(page, 'Pause').click()
  await button(page, 'Missions').click()
  await page.reload()
  await button(page, 'Tutorial').click()
  await expect(page.getByText('1 / 12 patches')).toBeVisible()
  await button(page, 'Play').click()
  await expect(button(page, 'Online')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Total players')).toHaveText('4')
  expect(await page.evaluate(() => localStorage.getItem('matches'))).toBeNull()
  expect(errors).toEqual([])
})

test('touch prompts guide a pilot through a Manta boarding and pause', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    await page.goto('/?tutorial')
    await page.getByRole('button', { name: /Sideways surfing/ }).tap()
    const coach = page.getByRole('status', { name: 'Tutorial' })
    await expect(coach).toContainText('tap the boarding prompt', { timeout: 15_000 })
    await page.getByRole('button', { name: /Pilot · Manta/ }).tap()
    await expect(coach).toContainText('Push the stick sideways')
    await button(page, 'Pause').tap()
    await button(page, 'Resume').tap()
    await button(page, 'Exit vehicle').tap()
    await expect(coach).toContainText('Board the Manta')
  } finally {
    await page.close()
  }
})

test('a practice capture and Invasion count toward graduation without recording a match', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/?tutorial')
  await page.getByRole('button', { name: /Bring it home/ }).click()
  const coach = page.getByRole('status', { name: 'Tutorial' })
  await expect(coach).toContainText('Steal Blue’s flag', { timeout: 15_000 })
  await page.keyboard.down('w')
  await expect(coach).toContainText('Follow Home to your red stand')
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await expect(page.getByRole('dialog', { name: 'Mission complete' })).toBeVisible({
    timeout: 15_000,
  })
  await page.keyboard.up('s')
  await button(page, 'Missions').click()
  await page.getByRole('button', { name: /Saucer season/ }).click()
  await expect(coach).toContainText('Defend Sunspire', { timeout: 15_000 })
  await page.keyboard.down('j')
  await expect(page.getByRole('dialog', { name: 'Mission complete' })).toBeVisible({
    timeout: 10_000,
  })
  await page.keyboard.up('j')
  await button(page, 'Missions').click()
  await expect(page.getByText('2 / 12 patches')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('matches'))).toBeNull()
  expect(errors).toEqual([])
})
