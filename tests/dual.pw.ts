import { test, expect, type Page } from '@playwright/test'
import { equip, gear } from '../src/equipment'
import { Game, joinPlayer } from '../src/game'
import { parseInput, updateFrame, welcomeFrame } from '../src/roomProtocol'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function start(page: Page, online = false, weapon = 'Pulse Carbine') {
  await page.goto('/')
  await button(page, online ? 'Online' : 'Bots').click()
  await button(page, online ? 'Instant room' : 'Start Match').click()
  await expect(page.getByLabel('Equipment')).toContainText(weapon, { timeout: 15_000 })
}

test('X pairs the starting gear, each trigger fires separately and X stows', async ({ page }) => {
  await start(page)
  const main = page.getByLabel('Main hand', { exact: true })
  const left = page.getByLabel('Offhand', { exact: true })
  await page.keyboard.press('x')
  await expect(left).toContainText('Pip Pistol')
  await expect(main).toContainText('Pulse Carbine')
  await page.mouse.click(480, 310, { button: 'right' })
  await expect(left).toContainText('9/ 50')
  await expect(main).toContainText('24/ 96')
  await page.keyboard.down('f')
  await expect(main).toContainText(/(?:1[0-9]|2[0-3])\/ 96/)
  await page.keyboard.up('f')
  await page.keyboard.press('v')
  await expect(page.getByRole('main').filter({ has: main })).toHaveAttribute(
    'data-view',
    'third-person',
  )
  await page.keyboard.press('r')
  await expect(left).toContainText('10/ 49')
  await page.keyboard.press('t')
  await expect(left).toContainText('9/ 49')
  await page.keyboard.down('f')
  await expect(main).toContainText(/(?:1[0-9]|2[0-3])\/ 9[0-5]/)
  await page.keyboard.up('f')
  await page.keyboard.press('r')
  await expect(main).toContainText('Reloading')
  await expect(left).toContainText('Reloading')
  await expect(left).toContainText('10/ 48')
  await page.keyboard.press('x')
  await expect(left).toHaveCount(0)
  await expect(page.getByLabel('Equipment')).toContainText('X · Dual wield')
})

test('dual input reaches the live room server', async ({ page }) => {
  await start(page, true)
  await page.keyboard.press('x')
  const left = page.getByLabel('Offhand', { exact: true })
  await expect(left).toContainText('Pip Pistol')
  await page.keyboard.press('t')
  await expect(left).toContainText('9/ 50')
  await page.keyboard.press('q')
  await expect(left).toHaveCount(0)
  await expect(page.getByLabel('Equipment')).toContainText('Pip Pistol')
})

async function pairAtPad(page: Page, kind: 'pulse' | 'flux' | 'aurora') {
  const game = new Game({
    map: 2,
    players: 2,
    mode: 0,
    level: 1,
    skin: 0,
    name: 'Pip',
    online: true,
    room: 'TWINS',
  })
  const { state } = game
  const pad = state.pads.find((p) => p.kind === kind)!
  const pilot = state.players[0]
  pilot.slots[0] = equip(kind)
  pilot.p = { ...pad.p }
  joinPlayer(state, 1, 1, 'Ace')
  await page.routeWebSocket('**/arena', (ws) => {
    let joined = false
    ws.onMessage((data) => {
      if (!joined) {
        joined = true
        ws.send(welcomeFrame(game, 0))
        return
      }
      game.inputs[0] = parseInput(data.toString(), game.inputs[0])
      game.step(1 / 60)
      game.step(1 / 60)
      ws.send(updateFrame(state, game.shots.splice(0)))
    })
  })
  const name = gear[kind].name
  await start(page, true, name)
  await expect(button(page, 'X Pair ' + name + ' Replaces Pip Pistol')).toBeVisible()
  await page.keyboard.press('x')
  await expect(page.getByLabel('Offhand', { exact: true })).toContainText(name)
  expect(pad.wait).toBeGreaterThan(0)
  return pilot
}

test('take a second carbine at the Neon Heights pad and fire both', async ({ page }) => {
  const pilot = await pairAtPad(page, 'pulse')
  await page.mouse.move(480, 310)
  await page.mouse.down({ button: 'left' })
  await page.mouse.down({ button: 'right' })
  await expect.poll(() => pilot.slots.every((s) => s.ammo < 22)).toBe(true)
  await page.mouse.up({ button: 'left' })
  await expect.poll(() => pilot.triggerDown).toBe(false)
  const [main, left] = pilot.slots.map((slot) => slot.ammo)
  await expect.poll(() => pilot.slots[1].ammo).toBeLessThan(left)
  expect(pilot.slots[0].ammo).toBe(main)
  await page.mouse.up({ button: 'right' })
})

for (const kind of ['flux', 'aurora'] as const) {
  test('twin ' + gear[kind].name + ' vents only the hand that fired', async ({ page }) => {
    const pilot = await pairAtPad(page, kind)
    const left = page.getByLabel('Offhand', { exact: true })
    await page.keyboard.down('t')
    if (kind === 'flux') {
      await expect(left).toContainText('Release')
      await page.keyboard.up('t')
    }
    await expect(left).toContainText('Venting', { timeout: 12_000 })
    await page.keyboard.up('t')
    expect(pilot[kind].heat).toBe(0)
    await expect(page.getByLabel('Main hand', { exact: true })).toContainText(gear[kind].name)
    await page.keyboard.press('f')
    await expect.poll(() => pilot.slots[0].ammo).toBeLessThan(gear[kind].size)
  })
}

test('touch shows an offhand trigger and restores zoom when stowed', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    await start(page)
    await button(page, 'Dual wield').tap()
    await expect(button(page, 'Zoom')).toHaveCount(0)
    await button(page, 'Fire offhand').tap()
    await expect(page.getByLabel('Offhand', { exact: true })).toContainText('9/ 50')
    await page.setViewportSize({ width: 844, height: 390 })
    const trigger = await button(page, 'Fire offhand').boundingBox()
    const stick = await page.getByLabel('Movement stick').boundingBox()
    expect(trigger!.y + trigger!.height).toBeLessThan(stick!.y)
    await button(page, 'Fire').tap()
    await expect(page.getByLabel('Main hand', { exact: true })).not.toContainText('24/ 96')
    await button(page, 'Dual wield').tap()
    await expect(button(page, 'Zoom')).toBeVisible()
    await expect(button(page, 'Fire offhand')).toHaveCount(0)
  } finally {
    await page.close()
  }
})
