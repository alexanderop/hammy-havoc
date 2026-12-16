import { test, expect } from '@playwright/test'

test('a pilot can reach Crownwing from spawn, fly, dive, chain attacks and exit', async ({
  page,
}) => {
  await page.goto('/?map=sunspire')
  await page.getByRole('button', { name: 'Bots', exact: true }).click()
  await page.getByRole('button', { name: 'Start Match', exact: true }).click()
  await expect(page.getByText(/Crownwing mech · Left of base/)).toBeVisible({ timeout: 15_000 })
  await page.keyboard.down('a')
  await page.getByRole('button', { name: /Pilot · Crownwing/ }).waitFor({ timeout: 6000 })
  await page.keyboard.up('a')
  await page.keyboard.press('e')
  const hud = page.getByLabel('Vehicle', { exact: true })
  await expect(hud).toContainText('Crownwing')
  await page.keyboard.down('Space')
  await expect(hud).toContainText('Wings open')
  await expect(hud).toContainText(/1[5-9] m/)
  await page.keyboard.up('Space')
  await page.mouse.click(460, 340, { button: 'right' })
  await expect(hud).toContainText('Skyfall')
  await page.keyboard.down('f')
  await expect(hud).toContainText('Cyclone')
  await page.keyboard.up('f')
  await page.keyboard.press('e')
  await expect(hud).toHaveCount(0)
})

test('touch controls launch and dive in a live Sunspire room', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.goto('/?map=sunspire')
    await button('Online').tap()
    await button('Instant room').tap()
    await expect(page.getByRole('button', { name: /Room [A-Z0-9]{5}/ })).toBeVisible({
      timeout: 15_000,
    })
    await page.keyboard.down('a')
    const board = page.getByRole('button', { name: /Pilot · Crownwing/ })
    await board.waitFor({ timeout: 6000 })
    await page.keyboard.up('a')
    await board.tap()
    const hud = page.getByLabel('Vehicle', { exact: true })
    await expect(hud).toContainText('Crownwing')
    await button('Fly').tap()
    await expect(hud).toContainText(/1[5-9] m/)
    await button('Dive').tap()
    await expect(hud).toContainText('Skyfall')
    await expect(hud).toContainText('Grounded')
    await button('Fire').tap()
    await expect(hud).toContainText('Sweep I')
    await button('Exit vehicle').tap()
    await expect(hud).toHaveCount(0)
  } finally {
    await page.close()
  }
})
