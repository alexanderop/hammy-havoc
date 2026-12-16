import { test, expect } from '@playwright/test'
import { roomVersion } from '../src/roomProtocol'
import { roomCode } from './roomCode'

test('B toggles the dance and restores the selected camera, even after moving', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Online', exact: true }).click()
  await page.getByRole('button', { name: 'Fewer players' }).click()
  await page.getByRole('button', { name: 'Fewer players' }).click()
  await page.getByRole('button', { name: 'Instant room' }).click()
  // Fill the second slot so a bot can't interrupt the dance with a hit.
  await page.evaluate(
    ({ room, protocol }) =>
      new Promise<void>((resolve, reject) => {
        const guest = new WebSocket('/arena')
        guest.addEventListener('open', () =>
          guest.send(JSON.stringify({ room, protocol, map: 'tidebreak-cove', name: 'Spectator' })),
        )
        guest.addEventListener('message', () => resolve(), { once: true })
        guest.addEventListener('close', () => reject(new Error('Spectator disconnected')))
      }),
    { room: await roomCode(page), protocol: roomVersion },
  )
  const arena = page.getByRole('main').filter({ has: page.getByLabel('Arena', { exact: true }) })
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 })
  await expect(arena).toHaveAttribute('data-view', 'first-person')
  await page.keyboard.down('b')
  await expect(page.getByRole('status').filter({ hasText: 'Heartbeat' })).toBeVisible()
  await page.keyboard.down('b')
  await page.keyboard.up('b')
  await expect(arena).toHaveAttribute('data-view', 'dance')
  await page.keyboard.press('b')
  await expect(arena).toHaveAttribute('data-view', 'first-person')
  await page.keyboard.press('v')
  await page.keyboard.press('b')
  await expect(arena).toHaveAttribute('data-view', 'dance')
  await page.keyboard.down('w')
  await expect(arena).toHaveAttribute('data-view', 'third-person')
  await page.keyboard.up('w')
})

test('the touch dance button works in a bot match', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    await page.goto('/')
    await page.getByRole('button', { name: 'Bots' }).tap()
    await page.getByRole('button', { name: 'Start Match' }).tap()
    const dance = page.getByRole('button', { name: 'Dance', exact: true })
    await dance.tap()
    await expect(dance).toHaveAttribute('aria-pressed', 'true')
    await dance.tap()
    await expect(dance).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByLabel('Equipment')).toBeVisible()
  } finally {
    await page.close()
  }
})
