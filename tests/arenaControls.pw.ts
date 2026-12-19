import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function enterRoom(page: Page) {
  await page.goto('/?map=tidebreak-cove')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  await expect(button(page, 'Pause')).toBeVisible({ timeout: 15_000 })
}
test('thumb buttons retrieve a weapon and throw a grenade without leaving the room', async ({
  page,
}) => {
  await page.goto('/')
  await enterRoom(page)
  const session = await page.context().newCDPSession(page)
  async function thumb(button: 'back' | 'forward') {
    for (const type of ['mousePressed', 'mouseReleased'] as const) {
      const buttons = type === 'mouseReleased' ? 0 : button === 'back' ? 8 : 16
      await session.send('Input.dispatchMouseEvent', {
        type,
        button,
        buttons,
        x: 480,
        y: 310,
        clickCount: 1,
      })
    }
  }
  await expect(page.getByText('F · Retrieve')).toBeVisible()
  await thumb('forward')
  await expect(page.getByLabel('Equipment')).toContainText('Firefly Launcher')
  await thumb('back')
  await expect(page.getByRole('progressbar', { name: 'Grenade cooldown' })).toBeVisible()
  await expect(page).toHaveURL(/map=tidebreak-cove/)
})
test('standard mouse, conflicts, keyboard changes and reset work across settings and pause', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Keyboard & Mouse').click()
  const editor = page.getByRole('dialog', { name: 'Keyboard & Mouse' })
  await editor.getByRole('button', { name: /Standard/ }).click()
  const grapple = editor.getByRole('button', { name: /Grapple \/ release primary/ })
  await grapple.click()
  await page.keyboard.press('g')
  await expect(editor.getByRole('alert')).toContainText('already bound to Throw grenade')
  await page.keyboard.press('Escape')
  await expect(grapple).toHaveText('F')
  await grapple.click()
  await page.keyboard.press('k')
  await editor.getByRole('checkbox', { name: 'Invert vertical axis' }).check()
  const lowered = editor.getByRole('checkbox', { name: 'Lowered crosshair' })
  await lowered.check()
  await editor.getByRole('button', { name: 'Done' }).click()
  await enterRoom(page)
  await expect(page.getByText('K · Retrieve')).toBeVisible()
  await page.keyboard.press('k')
  await expect(page.getByLabel('Equipment')).toContainText('Firefly Launcher')
  await page.mouse.click(480, 310, { button: 'middle' })
  await expect(page.getByRole('progressbar', { name: 'Grenade cooldown' })).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, 'Keyboard & Mouse').click()
  await expect(editor.getByRole('checkbox', { name: 'Invert vertical axis' })).toBeChecked()
  await expect(lowered).toBeChecked()
  await grapple.click()
  await page.keyboard.press('g')
  await button(page, 'Move binding').click()
  await expect(grapple).toHaveText('G')
  await expect(editor.getByRole('button', { name: /Throw grenade primary/ })).toHaveText('—')
  await button(page, 'Reset defaults').click()
  await expect(lowered).not.toBeChecked()
  await expect(grapple).toHaveText('F')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Resume')).toBeVisible()
})

test('a mouse binding and its keyboard alternative stay held independently', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Keyboard & Mouse').click()
  const editor = page.getByRole('dialog', { name: 'Keyboard & Mouse' })
  const score = editor.getByRole('button', { name: /Scoreboard secondary/ })
  await score.click()
  await editor
    .getByRole('alert')
    .getByText('Press a key or mouse button')
    .click({ button: 'middle' })
  await expect(editor.getByRole('alert')).toContainText('Team ping')
  await button(page, 'Move binding').click()
  await expect(score).toHaveText('Middle click')
  await editor.getByRole('button', { name: 'Done' }).click()
  await enterRoom(page)
  const standings = page.getByRole('heading', { name: 'Standings' })
  await page.mouse.move(480, 310)
  await page.mouse.down({ button: 'middle' })
  await expect(standings).toBeVisible()
  await page.keyboard.down('Tab')
  await page.mouse.up({ button: 'middle' })
  await expect(standings).toBeVisible()
  await page.keyboard.up('Tab')
  await expect(standings).toBeHidden()
  await page.mouse.wheel(0, -100)
  await expect(page.getByLabel('Equipment')).toContainText('Q · Pulse Carbine')
})
