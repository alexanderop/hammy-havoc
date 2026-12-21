import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('edit mirrored cover, validate, save, export and play a private layout', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  await button(page, 'Tidebreak Cove').click()
  await button(page, 'Map workshop').click()
  const status = page.getByRole('status')
  await expect(status).toContainText('Layout checks passed')
  await button(page, 'Check all layouts').click()
  await expect(status).toContainText('Passed all 27 layouts')
  const pair = page.getByLabel('Selected pair')
  const cover = page.getByLabel('Cover material')
  await expect(cover).toBeDisabled()
  await pair.selectOption('7')
  await expect(cover).toHaveValue('wood')
  await cover.selectOption('glass')
  await expect(button(page, 'Add stairs')).toBeDisabled()
  await button(page, 'Undo').click()
  await pair.selectOption('7')
  await expect(cover).toHaveValue('wood')
  await cover.selectOption('glass')
  await pair.selectOption('0')
  const x = page.getByLabel('X', { exact: true })
  const picker = page.getByLabel('Import yard file')
  await picker.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(status).toContainText('Invalid yard file')
  await expect(x).toHaveValue('-10')
  const board = page.getByLabel('Top-down arena layout')
  const box = (await board.boundingBox())!
  await page.mouse.move(box.x + box.width * (32 / 84), box.y + box.height * (54 / 84))
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * (36 / 84), box.y + box.height * (54 / 84))
  await page.mouse.up()
  await expect(x).toHaveValue('-6')
  await button(page, 'Undo').click()
  await x.fill('0')
  await x.press('Tab')
  await page.getByLabel('Z', { exact: true }).fill('0')
  await page.getByLabel('Z', { exact: true }).press('Tab')
  await expect(button(page, 'Test with bots')).toBeDisabled()
  await button(page, 'Undo').click()
  await button(page, 'Undo').click()
  await expect(x).toHaveValue('-10')
  await button(page, 'Add').click()
  await expect(page.getByLabel('Selected pair')).toHaveValue('9')
  await button(page, 'Remove pair').click()
  await page.getByLabel('Selected pair').selectOption('0')
  await page.getByLabel('Height', { exact: true }).fill('2.3')
  await page.getByLabel('Height', { exact: true }).press('Tab')
  const download = page.waitForEvent('download')
  await button(page, 'Export').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('yard.json')
  await button(page, 'Reset').click()
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('2.4')
  await picker.setInputFiles(await file.path())
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('2.3')
  await page.goto('/?editor')
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('2.3')
  await pair.selectOption('7')
  await expect(cover).toHaveValue('glass')
  await page.getByLabel('Ground routes').selectOption({ label: 'After destruction' })
  await expect(status).toContainText('Layout checks passed')
  await page
    .getByRole('combobox', { name: 'Mode', exact: true })
    .selectOption({ label: 'Capture the Flag' })
  await button(page, 'Test with bots').click()
  await expect(page.getByLabel('Capture the Flag')).toBeVisible({ timeout: 15_000 })
  await button(page, 'Pause').click()
  await button(page, 'Back to workshop').click()
  await expect(cover).toHaveValue('glass')
  await pair.selectOption('0')
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('2.3')
  await button(page, 'Back to lobby').click()
  await expect(button(page, 'Tidebreak Cove')).toBeVisible()
  expect(errors).toEqual([])
})

for (const [name, query, size] of [
  ['Hamster Heaven', 'hamster-heaven&mode=ctf', '48 × 64'],
  ['Frostline', 'frostline', '48 × 56'],
  ['Stormhold', 'stormhold', '52 × 72'],
  ['Canopy', 'canopy', '52 × 62'],
  ['Overdrive', 'overdrive&mode=ctf', '116 × 132'],
  ['Switchyard', 'switchyard', '84 × 84'],
  ['Splash Club', 'splash-club&mode=ctf', '44 × 56'],
])
  test(name + ' hosts an online room and overrides the joining map', async ({ page, browser }) => {
    const guest = await browser.newPage()
    const errors: string[] = []
    for (const p of [page, guest]) p.on('pageerror', (err) => errors.push(err.message))
    try {
      await page.goto('/?map=' + query)
      await expect(button(page, name)).toBeVisible()
      await button(page, 'Instant room').click()
      const code = await roomCode(page)
      await guest.goto('/')
      await button(guest, 'Join with room code').click()
      await guest.getByRole('textbox', { name: 'Room code' }).fill(code)
      await button(guest, 'Join match').click()
      await expect(button(guest, 'Pause')).toBeVisible({ timeout: 15_000 })
      if (query.includes('mode=ctf'))
        await expect(guest.getByLabel('Capture the Flag')).toBeVisible()
      await button(guest, 'Pause').click()
      await expect(guest.getByText(name + ' · 4 players · ' + size)).toBeVisible()
      expect(errors).toEqual([])
    } finally {
      await guest.close()
    }
  })
