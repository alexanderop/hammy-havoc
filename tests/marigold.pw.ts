import { traceVoicePlayback } from './traceVoicePlayback'
import { test, expect } from '@playwright/test'

test('Port Marigold is playable from the lobby and leaves the rescue save intact', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 800, height: 500 })
  await traceVoicePlayback(page)
  await page.addInitScript(() => {
    localStorage.setItem('announcer', 'off')
    localStorage.setItem('starfallMusic', 'off')
    localStorage.setItem('starfallRoom', '4')
  })
  const speech = page.locator('body')
  await page.goto('/')
  const launch = page.getByRole('button', { name: 'Port Marigold' })
  await launch.click()
  const objective = page.getByLabel('Mission objective')
  await expect(objective).toContainText('Meet Pip', { timeout: 15_000 })
  await expect(speech).toHaveAttribute('data-speech', 'marigold-greeting.mp3')
  async function travel(action: RegExp) {
    await page.keyboard.press('f')
    await page.keyboard.down('w')
    await expect(page.getByRole('button', { name: action })).toBeVisible({ timeout: 25_000 })
    await page.keyboard.up('w')
    await page.keyboard.press('e')
  }
  await travel(/Talk to Pip/)
  await expect(objective).toContainText('Borrow')
  await expect(speech).toHaveAttribute('data-speech', /marigold-wheels.mp3$/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(speech).toHaveAttribute('data-speech', /wheels.mp3marigold-wheels.mp3$/)
  expect(Number(await speech.getAttribute('data-voice-offset'))).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Save and leave' }).click()
  await launch.click()
  await expect(objective).toContainText('Borrow')
  await expect(speech).toHaveAttribute('data-speech', /(?:marigold-wheels.mp3){3}$/)
  await travel(/Board buggy/)
  await travel(/Park and get out/)
  await travel(/Offer a sunrise bun/)
  await travel(/Reunite the herd/)
  await travel(/Start flight training/)
  await page.keyboard.down('Space')
  await travel(/Tune the beacon/)
  await page.keyboard.up('Space')
  const crossing = ['bridge', 'breakfast', 'bun', 'deck', 'jets', 'steady', 'last', 'beacon']
  const played = await speech.getAttribute('data-speech')
  expect(played).toContain(crossing.map((name) => 'marigold-' + name + '.mp3').join(''))
  for (const [station, clip] of [
    ['Market pier', 'suspects'],
    ['Ranger HQ', 'echo'],
    ['Unknown signal', 'preserve'],
  ]) {
    await expect(page.getByText(station, { exact: true })).toBeVisible()
    const strength = page.getByRole('meter', { name: 'Signal strength' })
    for (let i = 0; i < 12 && (await strength.getAttribute('aria-valuenow')) !== '10'; i++) {
      await page.keyboard.press('ArrowRight')
      await page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
      )
    }
    await page.keyboard.press('e')
    await expect(page.getByRole('status')).toBeVisible()
    await expect(speech).toHaveAttribute('data-speech', new RegExp('marigold-' + clip + '.mp3$'))
    await page.keyboard.press('e')
  }
  await expect(page.getByRole('dialog', { name: 'Mission complete' })).toBeVisible({
    timeout: 40_000,
  })
  await expect(speech).toHaveAttribute('data-speech', /marigold-warning.mp3marigold-cloud.mp3$/)
  await page.getByRole('button', { name: 'Back to lobby' }).click()
  await expect(launch).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('starfallRoom'))).toBe('4')
  expect(await page.evaluate(() => localStorage.getItem('marigoldStage'))).toBeNull()
})

test('muting Port Marigold keeps Pip’s subtitles and skips voice playback', async ({ page }) => {
  await traceVoicePlayback(page)
  await page.addInitScript(() => localStorage.setItem('silent', 'true'))
  await page.goto('/?marigold')
  await expect(page.getByRole('status')).toContainText('Morning, superstar!', { timeout: 15_000 })
  await page.keyboard.press('f')
  await page.keyboard.down('w')
  await expect(page.getByRole('button', { name: /Talk to Pip/ })).toBeVisible({ timeout: 25_000 })
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await expect(page.getByRole('status')).toContainText('Take my wheels!')
  await expect(page.locator('body')).not.toHaveAttribute('data-speech')
})
