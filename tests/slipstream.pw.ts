import { test, expect, type Page } from '@playwright/test'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function garage(page: Page) {
  await page.goto('/?mode=race')
  await expect(button(page, 'Start race')).toBeEnabled({ timeout: 15_000 })
}
test('launch from the lobby, switch cars, drive, fire and restart', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('/')
  await button(page, 'Slipstream').click()
  await button(page, 'Vortex').click({ timeout: 15_000 })
  await expect(button(page, 'Vortex')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Start race').click()
  await page.keyboard.down('w')
  await page.keyboard.down('Space')
  await expect(page.getByText('Venting')).toBeVisible({ timeout: 10_000 })
  await page.keyboard.up('Space')
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await button(page, 'Restart race').click()
  await expect(page.getByText(/Accelerate on 1/)).toBeVisible()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await button(page, 'Lobby').click()
  await expect(button(page, 'Slipstream')).toBeVisible()
  expect(errors).toEqual([])
})
test('two people can share a grid, transfer hosting and race together', async ({
  page,
  context,
}) => {
  const friend = await context.newPage()
  await garage(page)
  await button(page, 'Host').click()
  await button(page, 'Create room').click()
  const code = await page
    .getByRole('heading')
    .filter({ hasText: /^[A-Z0-9]{5}$/ })
    .textContent({ timeout: 10_000 })
  if (!code) throw new Error('No room code')
  await garage(friend)
  await button(friend, 'Manta').click()
  await button(friend, 'Join').click()
  await friend.getByLabel('Room code').fill(code)
  await button(friend, 'Join room').click()
  await expect(friend.getByText(/Waiting for the host/)).toBeVisible()
  await expect(page.getByText('READY', { exact: true })).toBeVisible()
  await button(page, 'Leave room').click()
  await expect(button(friend, 'Start race')).toBeVisible()
  await button(page, 'Join').click()
  await page.getByLabel('Room code').fill(code)
  await button(page, 'Join room').click()
  await expect(page.getByText(/Waiting for the host/)).toBeVisible()
  await button(friend, 'Start race').click()
  for (const client of [friend, page]) {
    await expect(button(client, 'Race menu')).toBeVisible()
    await client.keyboard.down('w')
    await client.keyboard.down('Space')
  }
  await expect(page.getByText('Venting')).toBeVisible({ timeout: 10_000 })
  await friend.close()
  await button(page, 'Race menu').click()
  await expect(page.getByRole('heading', { name: 'Race in progress' })).toBeVisible()
  await button(page, 'Return to garage').click()
  await expect(button(page, 'Join room')).toBeVisible()
})

test.describe('phone controls', () => {
  test.use({ hasTouch: true, viewport: { width: 393, height: 852 } })
  test('gas stays engaged while the player uses another control', async ({ page }) => {
    await garage(page)
    await button(page, 'Start race').tap()
    const gas = button(page, 'Automatic gas')
    await gas.tap()
    await button(page, 'Fire').tap()
    await expect(gas).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
      'aria-valuenow',
      /^[1-9]/,
      { timeout: 10_000 },
    )
    await button(page, 'Race menu').tap()
    await button(page, 'Resume').tap()
    await expect(gas).toHaveAttribute('aria-pressed', 'false')
  })
})
