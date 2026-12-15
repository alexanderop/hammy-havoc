import { test, expect, type Page } from '@playwright/test'
import { traceVoicePlayback } from './traceVoicePlayback'

async function approach(page: Page, name: RegExp) {
  await page.keyboard.down('f')
  await page.keyboard.down('w')
  await page.keyboard.down('Shift')
  await expect(page.getByRole('button', { name })).toBeVisible({ timeout: 42_000 })
  await page.keyboard.up('w')
  await page.keyboard.up('f')
  await page.keyboard.up('Shift')
  await page.keyboard.press('e')
}
test('the atlas resumes the island extraction, advances to Starfall and remembers the victory', async ({
  page,
}) => {
  test.setTimeout(95_000)
  await page.setViewportSize({ width: 800, height: 500 })
  await traceVoicePlayback(page)
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('starfallRoom', '4')
    localStorage.setItem('aurelia.2.stage', '8')
  })
  await page.getByRole('button', { name: 'Starfall', exact: true }).click()
  await page.getByRole('button', { name: /Emerald Archipelago/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByLabel('Mission objective')).toContainText('Track Nova', {
    timeout: 15_000,
  })
  await expect(page.locator('body')).toHaveAttribute('data-speech', 'voyage-taken.mp3')
  await approach(page, /Board the carrier/)
  await page.getByRole('button', { name: /Next · Starfall/ }).click()
  await expect(page.getByLabel('Mission objective')).toContainText('cargo deck', {
    timeout: 15_000,
  })
  await expect(page.locator('body')).toHaveAttribute('data-speech', /voyage-cargo.mp3$/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'All missions' }).click()
  await expect(page.getByRole('heading', { name: 'Royal Trouble' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('aurelia.2.won'))).toBe('1')
  expect(await page.evaluate(() => localStorage.getItem('starfallRoom'))).toBe('4')
})
test('the museum repeats the greeting and the cup opens a different route', async ({ page }) => {
  test.setTimeout(110_000)
  await page.setViewportSize({ width: 760, height: 480 })
  await traceVoicePlayback(page)
  await page.goto('/?starfall=11')
  await expect(page.getByLabel('Mission objective')).toContainText('Meet Pip', { timeout: 15_000 })
  await approach(page, /Talk to Pip/)
  await approach(page, /Board buggy/)
  await expect(page.getByLabel('Mission objective')).toContainText('Meet Pip')
  await expect(page.locator('body')).toHaveAttribute(
    'data-speech',
    /marigold-greeting.mp3voyage-museum.mp3marigold-greeting.mp3$/,
  )
  await approach(page, /Repeat the morning/)
  await page.getByRole('button', { name: /Catch the falling cup/ }).click()
  await expect(page.getByLabel('Mission objective')).toContainText('false back wall')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Save and leave' }).click()
  expect(await page.evaluate(() => localStorage.getItem('aurelia.11.stage'))).toBe('4')
})
test('a touch player can choose the shore buggy, pause and retry', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  try {
    await page.addInitScript(() => localStorage.setItem('aurelia.2.stage', '1'))
    await page.goto('/?starfall=2')
    await page.getByRole('button', { name: /Shore buggy/ }).tap()
    await expect(page.getByLabel('Mission objective')).toContainText('tide pools')
    await expect(page.getByText('buggy', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Pause' }).tap()
    await page.getByRole('button', { name: 'Retry section' }).tap()
    await page.getByRole('button', { name: /Waterfall trail/ }).tap()
    await expect(page.getByText('walk', { exact: true })).toBeVisible()
  } finally {
    await page.close()
  }
})
test('the final walk plays the six-hatchling epilogue and returns to the lobby', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 760, height: 480 })
  await page.addInitScript(() => localStorage.setItem('aurelia.12.stage', '9'))
  await page.goto('/?starfall=12')
  await expect(page.getByLabel('Mission objective')).toContainText('by the buggy', {
    timeout: 15_000,
  })
  await approach(page, /Sit beside your friend/)
  await expect(page.getByRole('status')).toContainText('Weeks later')
  await expect(page.getByRole('dialog', { name: 'Mission complete' })).toContainText(
    'Every world',
    { timeout: 42_000 },
  )
  await page.getByRole('button', { name: 'Back to lobby' }).click()
  await expect(page.getByRole('button', { name: 'Starfall', exact: true })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('aurelia.12.won'))).toBe('1')
})
