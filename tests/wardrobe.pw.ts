import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'
import { styles } from '../src/wardrobe'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
function errors(page: Page, failures: string[]) {
  page.on('pageerror', (err) => failures.push(err.message))
  page.on('console', (message) => {
    if (message.text().includes('Shader Error')) failures.push(message.text())
  })
}

test('all hero models, gear layers and victory poses render in the locker', async ({ page }) => {
  const failures: string[] = []
  errors(page, failures)
  await page.goto('/')
  await button(page, 'Locker').click()
  await button(page, 'Heroes').click()
  for (const label of styles.suit.slice(1)) {
    await button(page, label).click()
    await expect(page.getByLabel(label + ' preview', { exact: true })).toBeVisible()
  }
  await button(page, 'Change lighting').click()
  await expect(button(page, 'Change lighting')).toHaveText('Dusk')
  await button(page, 'Auto rotate').click()
  await expect(button(page, 'Auto rotate')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Style').click()
  await button(page, 'Run').click()
  for (const key of [
    'Costume',
    'Footsteps',
    'Headgear',
    'Back accessory',
    'Cape',
    'Armor finish',
    'Chest emblem',
    'Visor',
  ]) {
    const control = page.getByRole('combobox', { name: key })
    for (const value of await control.locator('option:enabled').allTextContents())
      await control.selectOption({ label: value })
  }
  await button(page, 'Identity').click()
  await button(page, 'Victory').click()
  for (const label of styles.pose) await page.getByLabel('Victory pose').selectOption({ label })
  await button(page, 'Rewards').click()
  await expect(page.getByText('Win your first match')).toBeVisible()
  await expect(button(page, 'Equip Golden visor')).toHaveCount(0)
  expect(failures).toEqual([])
})

test('a saved mobile outfit, title and card persist and travel to another player', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  const failures: string[] = []
  errors(page, failures)
  errors(guest, failures)
  try {
    await page.goto('/')
    await guest.goto(new URL('/', page.url()).href)
    const tap = (name: string) => button(guest, name).tap()
    await tap('Locker')
    await tap('Heroes')
    await tap('Night Guardian')
    await tap('Style')
    await guest.getByLabel('Back accessory').selectOption({ label: 'Little pilot' })
    await guest.getByLabel('Footsteps').selectOption({ label: 'Paw prints' })
    await tap('Identity')
    await guest.getByLabel('Player title').selectOption({ label: 'Snack Captain' })
    await guest.getByLabel('Player card').selectOption({ label: 'Inferno' })
    await guest.getByLabel('Victory pose').selectOption({ label: 'Backflip' })
    await tap('Change lighting')
    await tap('Saved')
    await tap('Save outfit 1')
    await tap('Randomize outfit')
    await tap('Undo outfit change')
    await expect(button(guest, 'Save outfit 1')).toBeDisabled()
    await tap('Heroes')
    await tap('Astronaut')
    await guest.reload()
    await tap('Locker')
    await tap('Saved')
    await tap('Wear outfit 1')
    await tap('Style')
    await expect(guest.getByLabel('Back accessory')).toHaveValue('4')
    await tap('Ready')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await guest.goto(new URL('/?room=' + code, page.url()).href)
    await tap('Join match')
    for (const client of [guest, page]) {
      await expect(client.getByText('Snack Captain', { exact: true })).toBeVisible()
      await expect(client.getByRole('img', { name: /Night Guardian · Graphite/ })).toBeVisible()
    }
    await tap('Ready up')
    await button(page, 'Ready up').click()
    for (const client of [guest, page]) {
      await button(client, 'Pause').click({ timeout: 15_000 })
      await expect(
        client.locator('.rank').getByText('Snack Captain', { exact: true }),
      ).toBeVisible()
      await expect(
        client
          .locator('.rank')
          .filter({ hasText: 'Snack Captain' })
          .getByRole('img', { name: /Night Guardian · Graphite/ }),
      ).toBeVisible()
    }
    expect(failures).toEqual([])
  } finally {
    await guest.close()
  }
})

test('both clients see the same six distinct bot heroes in an eight-player room', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage()
  const failures: string[] = []
  errors(page, failures)
  errors(friend, failures)
  try {
    await page.goto('/?mode=tdm')
    for (let i = 0; i < 2; i++) await button(page, 'More players').click()
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await button(friend, 'Join match').click()
    await button(friend, 'Ready up').click()
    await button(page, 'Ready up').click()
    const rosters = []
    for (const client of [page, friend]) {
      await button(client, 'Pause').click({ timeout: 15_000 })
      const bots = client.locator('.rank').filter({ hasText: '· Bot' }).getByRole('img')
      await expect(bots).toHaveCount(6)
      const looks = await bots.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('aria-label') ?? '').sort(),
      )
      const heroes = looks.map((label) => label.split(' · ')[0])
      expect(new Set(heroes).size).toBe(6)
      for (const name of heroes) expect(styles.suit.slice(1)).toContain(name)
      rosters.push(looks)
    }
    expect(rosters[0]).toEqual(rosters[1])
    expect(failures).toEqual([])
  } finally {
    await friend.close()
  }
})
