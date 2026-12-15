import { test, expect } from '@playwright/test'

test('Starfall plays a captioned film before combat and only once per run', async ({ page }) => {
  await page.goto('/')
  const video = page.locator('video')
  const objective = page.getByLabel('Campaign objective')
  await page.getByRole('button', { name: 'Campaign', exact: true }).click()
  await expect(page.getByText('At dawn, the royal convoy went silent.')).toBeVisible()
  await page.getByRole('button', { name: 'Pause intro' }).click()
  await expect(video).toHaveJSProperty('paused', true)
  await expect(video).toHaveJSProperty('muted', false)
  await video.evaluate((el: HTMLVideoElement) => (el.currentTime = 7.1))
  await expect(page.getByText('They kidnapped Princess Nova.')).toBeVisible()
  await video.evaluate((el: HTMLVideoElement) => (el.currentTime = 10))
  await expect(page.getByText('Ranger! I stole their access codes.')).toBeVisible()
  await expect(objective).toHaveCount(0)
  await video.evaluate((el: HTMLVideoElement) => (el.currentTime = el.duration - 0.55))
  await page.getByRole('button', { name: 'Resume intro' }).click()
  await expect(objective).toContainText('Airlock', { timeout: 18_000 })
  await expect(video).toHaveCount(0)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Save and leave' }).click()
  await page.goto('/?campaign')
  await expect(objective).toContainText('Airlock', { timeout: 18_000 })
  await expect(video).toHaveCount(0)
})
test('replaying the muted campaign intro preserves the saved mission', async ({ page }) => {
  await page.addInitScript(() =>
    Object.assign(localStorage, { starfallRoom: '3', starfallKills: '12', silent: 'true' }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Replay campaign intro' }).click()
  await expect(page.locator('video')).toHaveJSProperty('muted', true)
  await expect(page.locator('audio')).toHaveCount(0)
  await page.getByRole('button', { name: 'Skip intro' }).click()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  expect(
    await page.evaluate(() => [
      localStorage.getItem('starfallRoom'),
      localStorage.getItem('starfallKills'),
    ]),
  ).toEqual(['3', '12'])
})
test('campaign still starts if the film cannot load', async ({ page }) => {
  await page.route('**/film/starfall.mp4', (route) => route.abort())
  await page.goto('/?campaign')
  await expect(page.getByLabel('Campaign objective')).toContainText('Airlock', { timeout: 18_000 })
})
