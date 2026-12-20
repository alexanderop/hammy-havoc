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
  await expect(page.getByText('Q · Retrieve')).toBeVisible()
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
  await button(page, 'Keybindings').click()
  const grapple = editor.getByRole('button', { name: /Grapple \/ release primary/ })
  await grapple.click()
  await page.keyboard.press('g')
  await expect(editor.getByRole('alert')).toContainText('already bound to Throw grenade')
  await page.keyboard.press('Escape')
  await expect(grapple).toHaveText('Q')
  await grapple.click()
  await page.keyboard.press('k')
  await button(page, 'Mouse').click()
  await editor.getByRole('checkbox', { name: 'Invert vertical axis' }).check()
  await button(page, 'Gameplay').click()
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
  await button(page, 'Gameplay').click()
  await expect(lowered).toBeChecked()
  await button(page, 'Keybindings').click()
  await grapple.click()
  await page.keyboard.press('g')
  await button(page, 'Move binding').click()
  await expect(grapple).toHaveText('G')
  await expect(editor.getByRole('button', { name: /Throw grenade primary/ })).toHaveText('—')
  await button(page, 'Reset defaults').click()
  await button(page, 'Gameplay').click()
  await expect(lowered).not.toBeChecked()
  await button(page, 'Keybindings').click()
  await expect(grapple).toHaveText('Q')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Resume')).toBeVisible()
})

test('a mouse binding and its keyboard alternative stay held independently', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Keyboard & Mouse').click()
  const editor = page.getByRole('dialog', { name: 'Keyboard & Mouse' })
  await button(page, 'Keybindings').click()
  const score = editor.getByRole('button', { name: /Scoreboard secondary/ })
  await score.click()
  await editor
    .getByRole('alert')
    .getByText('Press a key or mouse button')
    .click({ button: 'middle' })
  await expect(editor.getByRole('alert')).toContainText('Toggle zoom')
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
  await expect(page.getByLabel('Equipment')).toContainText('V · Pulse Carbine')
})

test('calibration and gameplay preferences survive reload and weapon slots reach the room', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Keyboard & Mouse').click()
  const editor = page.getByRole('dialog', { name: 'Keyboard & Mouse' })
  await expect(editor.getByLabel('Raw mouse input')).toBeChecked()
  const cm = editor.getByLabel('cm / 360°')
  await cm.fill('35')
  await cm.press('Tab')
  await expect(editor.getByLabel('Look sensitivity value')).toHaveValue('19.65')
  await button(page, 'Gameplay').click()
  await button(page, 'Aim Toggle').click()
  await editor.getByRole('button', { name: 'Done' }).click()
  await enterRoom(page)
  const gear = page.getByLabel('Equipment')
  await page.keyboard.press('2')
  await expect(gear).toContainText('V · Pulse Carbine')
  await page.mouse.click(480, 310, { button: 'right' })
  await expect(page.getByRole('img', { name: 'Pip Pistol scope' })).toHaveCSS('opacity', '1')
  await page.keyboard.press('1')
  await expect(gear).toContainText('V · Pip Pistol')
  await page.keyboard.press('Escape')
  await button(page, 'Keyboard & Mouse').click()
  await expect(editor.getByLabel('Look sensitivity value')).toHaveValue('19.65')
})

test('rebinding wheel up keeps wheel down and survives reload', async ({ page }) => {
  async function edit() {
    await page.goto('/')
    await button(page, 'Settings').click()
    await button(page, 'Keyboard & Mouse').click()
    await button(page, 'Keybindings').click()
  }
  await edit()
  const slot = page.getByRole('button', { name: /Weapon slot 1 secondary/ })
  await slot.click()
  await page.getByRole('alert').hover()
  await page.mouse.wheel(0, -100)
  await button(page, 'Move binding').click()
  await expect(slot).toHaveText('Wheel up')
  await edit()
  await expect(slot).toHaveText('Wheel up')
  await expect(page.getByRole('button', { name: /Switch weapon secondary/ })).toHaveText(
    'Wheel down',
  )
  await button(page, 'Reset Weapon slot 1').click()
  await expect(slot).toHaveText('—')
  await button(page, 'Reset Switch weapon').click()
  await expect(page.getByRole('button', { name: /Switch weapon secondary/ })).toHaveText('Wheel')
})

test('training measures horizontal turns and stops on pause', async ({ page }) => {
  await page.goto('/?tutorial')
  await button(page, 'Start tutorial').click()
  await expect(page.getByRole('status', { name: 'Tutorial' })).toBeVisible({ timeout: 15_000 })
  await button(page, 'Pause').click()
  await button(page, 'Keyboard & Mouse').click()
  await button(page, 'Measure a turn in training').click()
  const meter = page.getByText(/Mouse turn ·/)
  await expect(meter).toBeVisible()
  await page.mouse.move(600, 300)
  await page.mouse.down()
  await page.mouse.move(800, 300)
  await page.mouse.up()
  await expect(meter).toHaveText(/Mouse turn · [1-9]/)
  await page.keyboard.press('Escape')
  await expect(meter).toBeHidden()
  await expect(button(page, 'Resume')).toBeVisible()
})
