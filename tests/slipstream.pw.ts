import { test, expect, type Page } from '@playwright/test'
import { powers } from '../src/race/powerDeck'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slot = (page: Page) => page.getByRole('status', { name: 'Race item' })
const readyItem = new RegExp(powers.join('|'))

const reserve = (page: Page) => page.getByRole('status', { name: 'Reserve item' })

async function aimForCentre(page: Page) {
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  const speed = page.getByRole('meter', { name: 'Speed in km/h' })
  await expect
    .poll(async () => Number(await speed.getAttribute('aria-valuenow')), {
      intervals: [50],
      timeout: 10_000,
    })
    .toBeGreaterThanOrEqual(65)
  await page.keyboard.up('d')
}

async function spendPair(page: Page) {
  const next = reserve(page)
  await expect(next).toContainText(readyItem)
  const label = await next.textContent()
  const held = label?.match(readyItem)?.[0]
  if (!held) throw new Error('Empty reserve')
  await page.keyboard.press('e')
  await expect(next).toContainText('—')
  await expect(slot(page)).toContainText(held)
  await page.keyboard.press('e')
  await expect(slot(page)).toContainText('Empty')
}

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
  await page.getByText('Item guide', { exact: false }).click()
  await expect(page.getByText('Auto rush', { exact: true })).toBeVisible()
  await page.getByText('Item guide', { exact: false }).click()
  await button(page, 'Restart race').click()
  await expect(page.getByText(/Accelerate on 1/)).toBeVisible()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await button(page, 'Lobby').click()
  await expect(button(page, 'Slipstream')).toBeVisible()
  expect(errors).toEqual([])
})
test('launch on one, hop into the first right and release the charged slide', async ({ page }) => {
  await garage(page)
  await button(page, 'Start race').click()
  await expect(page.getByRole('timer', { name: 'Starting lights' })).toHaveText('1')
  await page.keyboard.down('w')
  await expect(page.getByText('Perfect start')).toBeVisible()
  await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
  const drift = page.getByRole('meter', { name: 'Drift charge' })
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await expect(drift).toBeVisible()
  await page.keyboard.up('d')
  await expect(drift).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.up('Shift')
  await expect(drift).toBeHidden()
  await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
    'aria-valuetext',
    /boosted/,
  )
})
test('driving the centre line collects coins and the stacked pair without pressing Item', async ({
  page,
}) => {
  await garage(page)
  await button(page, 'Start race').click()
  await aimForCentre(page)
  const coins = page.getByRole('meter', { name: 'Coins' })
  await expect(coins).toHaveAttribute('aria-valuenow', '3')
  await spendPair(page)
  await button(page, 'Race menu').click()
  await button(page, 'Restart race').click()
  await expect(coins).toHaveAttribute('aria-valuenow', '0')
  await expect(reserve(page)).toContainText('—')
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
    await client.keyboard.down('Space')
  }
  await friend.keyboard.down('w')
  await aimForCentre(page)
  await expect(page.getByText('Venting')).toBeVisible({ timeout: 10_000 })
  // Keep the key down across the draw. Only the next press may spend the item.
  await page.keyboard.down('e')
  await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
  await expect(slot(friend)).toContainText(readyItem, { timeout: 10_000 })
  await page.keyboard.up('e')
  await spendPair(page)
  await expect(slot(friend)).toContainText(readyItem)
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
    const rear = button(page, 'Rear')
    await expect(rear).toBeVisible()
    await rear.tap()
    await button(page, 'Fire').tap()
    await expect(gas).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
      'aria-valuenow',
      /^[1-9]/,
      { timeout: 10_000 },
    )
    await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
    await button(page, 'Item').tap()
    await expect(slot(page)).toContainText('Empty')
    await expect(gas).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Race menu').tap()
    await button(page, 'Resume').tap()
    await expect(gas).toHaveAttribute('aria-pressed', 'false')
  })
})

test('switch circuits without borrowing an Aurora record and reset a solo cup', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('slipstreamBest', '110'))
  await garage(page)
  await expect(page.getByText(/Personal best/)).toBeVisible()
  for (const name of ['Willow Creek', 'Inferno Foundry', 'Sunflower Speedway']) {
    await button(page, name).click()
    await expect(page.getByLabel(name, { exact: true })).toBeVisible()
    await expect(page.getByText(/Personal best/)).toHaveCount(0)
  }
  await page.getByRole('button', { name: /Grand Prix/ }).click()
  await button(page, 'Start Grand Prix').click()
  await button(page, 'Race menu').click()
  await button(page, 'Restart cup').click()
  await expect(page.getByRole('timer', { name: 'Starting lights' })).toBeVisible()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await button(page, 'Aurora Run').click()
  await expect(page.getByText(/Personal best/)).toBeVisible()
})
test('guests inherit the cup and keep it when the host leaves', async ({ page, context }) => {
  const friend = await context.newPage()
  await page.goto('/?mode=race&track=golden-paw')
  await button(page, 'Host').click()
  await button(page, 'Create room').click()
  const code = await page.getByRole('heading', { name: /^[A-Z0-9]{5}$/ }).textContent()
  if (!code) throw new Error('Missing cup room code')
  await garage(friend)
  await button(friend, 'Join').click()
  await friend.getByLabel('Room code').fill(code)
  await button(friend, 'Join room').click()
  await expect(friend.getByText(/Golden Paw Cup · Sunflower Speedway/)).toBeVisible()
  await button(page, 'Leave room').click()
  await button(friend, 'Start race').click()
  await expect(friend.getByLabel('Sunflower Speedway', { exact: true })).toBeVisible()
  await expect(button(friend, 'Race menu')).toBeVisible()
  await friend.close()
})
