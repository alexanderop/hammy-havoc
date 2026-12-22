import { expect, test, type Page } from '@playwright/test'

const torch = 'Torch on'
async function land(page: Page, query: string) {
  await page.goto('/?campaign=shipwreck' + query)
  await expect(page.getByLabel('Objective')).toBeVisible({ timeout: 20_000 })
}

test('Shipwreck starts at an act, lights the torch and survives leaving', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await land(page, '&act=3')
  await expect(page.getByText('The dark', { exact: true })).toBeVisible()
  await expect(page.getByText(torch)).toBeVisible()
  await page.keyboard.press('Escape')
  const paused = page.getByRole('dialog', { name: 'Mission paused' })
  await expect(paused).toBeVisible()
  await paused.getByRole('button', { name: 'Restart mission' }).click()
  await expect(page.getByText(torch)).toBeVisible({ timeout: 20_000 })
  await page.keyboard.press('Escape')
  await paused.getByRole('button', { name: 'All missions' }).click()
  await expect(page).not.toHaveURL(/act=/)
  // From the board the mission starts at the beginning again.
  await page.getByRole('button', { name: /Shipwreck/ }).click()
  await expect(page.getByLabel('Objective')).toContainText('Find two power cells', {
    timeout: 20_000,
  })
  await expect(page.getByLabel('Objective').getByRole('listitem')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('the lobby menu opens the campaign and gets the player back', async ({ page }) => {
  await page.goto('/?map=sunspire')
  await page.getByRole('button', { name: 'Campaign', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Campaign' })).toBeVisible()
  await page.getByRole('button', { name: /Shipwreck/ }).click()
  await expect(page.getByLabel('Objective')).toBeVisible({ timeout: 20_000 })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'All missions' }).click()
  await page.getByRole('button', { name: 'Back to lobby' }).click()
  await expect(page).toHaveURL(/\?map=sunspire$/)
  await expect(page.getByRole('button', { name: 'Campaign', exact: true })).toBeVisible()
})

test('the buggy can be driven from the keyboard', async ({ page }) => {
  await land(page, '')
  await page.keyboard.down('w')
  await expect(page.getByRole('button', { name: /Drive · Riptide/ })).toBeVisible()
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Vehicle', { exact: true })).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Vehicle', { exact: true })).toBeHidden()
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } })
  test('the torch has a button and the buggy has a stick', async ({ page }) => {
    await land(page, '&act=3')
    const button = page.getByRole('button', { name: 'Torch', exact: true })
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await button.tap()
    await expect(button).toHaveAttribute('aria-pressed', 'false')

    await land(page, '')
    const stick = page.getByRole('group', { name: 'Movement stick' })
    const area = await stick.boundingBox()
    if (!area) throw new Error('No stick on a touch screen')
    const finger = { pointerId: 7, pointerType: 'touch', isPrimary: true }
    const at = (x: number, y: number) => ({
      ...finger,
      clientX: area.x + area.width * x,
      clientY: area.y + area.height * y,
    })
    // Pointer capture needs a real pointer, so the page gets one that is always captured.
    await stick.evaluate((node) => {
      node.setPointerCapture = () => undefined
      node.hasPointerCapture = () => true
    })
    await stick.dispatchEvent('pointerdown', at(0.5, 0))
    const drive = page.getByRole('button', { name: /Drive/ })
    await expect(drive).toBeVisible()
    await stick.dispatchEvent('lostpointercapture', at(0.5, 0.5))
    await drive.tap()
    await expect(page.getByRole('button', { name: 'Exit vehicle' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Handbrake' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Boost' })).toBeVisible()
  })
})
