import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

test('the Escort shortcut opens Bloomworks, with animated selection and a usable barrier', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Escort').click()
  await expect(button(page, 'Bloomworks')).toBeVisible()
  await expect(page.getByLabel('Total players')).toHaveText('8')
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await expect(page.getByRole('heading', { name: /escort the sunseed/i })).toBeVisible({
    timeout: 15_000,
  })
  const tank = button(page, /Tank/i)
  await tank.click({ timeout: 15_000 })
  await expect(tank).toHaveAttribute('aria-pressed', 'true')
  await button(page, /Deploy/i).click()
  await expect(page.getByRole('meter', { name: 'Shield', exact: true })).toHaveAttribute(
    'aria-valuemax',
    '190',
  )
  const squad = page.getByRole('list', { name: 'Squad status' })
  await expect(squad.getByRole('meter')).toHaveCount(3)
  await expect(squad).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Fortress ultimate')).toBeDisabled()
  await page.keyboard.press('Shift')
  await expect(page.getByText(/Shockwave/)).toContainText(/\d\.\ds/)
  await expect(page.getByLabel('Jetpack fuel')).toHaveCount(0)
  await page.keyboard.press('y')
  await expect(button(page, /Lower/)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('meter', { name: 'Payload distance' })).not.toHaveAttribute(
    'aria-valuenow',
    '0',
  )
  await button(page, 'Pause').click()
  await expect(page.getByText('On cart (s)')).toBeVisible()
  await expect(button(page, 'Resume')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Leave match')).toBeInViewport({ ratio: 1 })
})
test('touch players can switch auras and see the route above their controls', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await page.goto('/?mode=escort')
    await button(page, 'Bots').tap()
    await button(page, 'Start Match').tap()
    await button(page, /Support/i).tap()
    await button(page, /Deploy/i).tap()
    await button(page, 'Amplify').tap()
    await expect(button(page, 'Amplify')).toHaveText(/\d+/)
    await expect(button(page, 'Encore ultimate')).toBeInViewport({ ratio: 1 })
    await button(page, /Switch to speed/).tap()
    await expect(button(page, /Switch to heal/)).toBeVisible()
    const track = await page.getByLabel('Escort progress').boundingBox()
    const indicator = await page.getByText(/(Escort|Join push) · [0-9]+m/i).boundingBox()
    const shield = await page.getByRole('meter', { name: 'Shield', exact: true }).boundingBox()
    expect(indicator!.y).toBeGreaterThan(shield!.y + shield!.height)
    const ability = await button(page, /Switch to heal/).boundingBox()
    const control = await button(page, 'Dual wield').boundingBox()
    expect(ability!.y + ability!.height).toBeLessThan(control!.y)
    expect(track!.y + track!.height).toBeLessThan(control!.y)
    await button(page, 'Pause').tap()
    await expect(button(page, 'Resume')).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Leave match')).toBeInViewport({ ratio: 1 })
  } finally {
    await page.close()
  }
})
test('an online room assigns opposite objectives and replicates class changes and progress', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000)
  const guest = await browser.newPage({ viewport: { width: 830, height: 520 } })
  try {
    await page.goto('/?mode=escort')
    await button(page, 'Online').click()
    await button(page, 'Instant room').click()
    const code = await roomCode(page)
    await button(page, /Support/i).click()
    await guest.goto('/')
    await button(guest, 'Online').click()
    await button(guest, 'Join with room code').click()
    await guest.getByLabel('Room code', { exact: true }).fill(code)
    await button(guest, 'Join match').click()
    await expect(guest.getByText('Defend · 1/2')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Escort · 1/2')).toBeVisible()
    await expect(button(page, /Switch to speed/)).toBeVisible()
    await page.keyboard.press('y')
    await expect(button(page, /Switch to heal/)).toBeVisible()
    for (const client of [page, guest])
      await expect(client.getByRole('meter', { name: 'Payload distance' })).not.toHaveAttribute(
        'aria-valuenow',
        '0',
        { timeout: 10_000 },
      )
  } finally {
    await guest.close()
  }
})
