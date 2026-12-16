import { test, expect } from '@playwright/test'
import { joinPlayer, Game } from '../src/game'
import { gear } from '../src/equipment'
import { parseInput, updateFrame, welcomeFrame } from '../src/roomProtocol'

for (const [kind, map] of [
  ['aurora', 0],
  ['meteor', 3],
  ['dragon', 1],
] as const) {
  test(`collect, fire and cool ${gear[kind].name} in a room`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('Using procedural')) errors.push(m.text())
    })
    const match = new Game({
      map,
      players: 2,
      mode: 0,
      level: 1,
      skin: 0,
      name: 'Hammy',
      online: true,
      room: 'PRISM',
    })
    const { state } = match
    const pad = state.pads.find((d) => d.kind === kind && d.p.x > 0)!
    const pilot = state.players[0]
    pilot.p = { ...pad.p }
    pilot.yaw = kind === 'meteor' ? -1.35 : kind === 'dragon' ? -0.42 : -0.63
    joinPlayer(state, 1, 1, 'Pip')
    await page.routeWebSocket('**/arena', (ws) => {
      let joined = false
      ws.onMessage((data) => {
        if (!joined) {
          joined = true
          ws.send(welcomeFrame(match, 0))
          return
        }
        match.inputs[0] = parseInput(data.toString(), match.inputs[0])
        match.step(1 / 60)
        match.step(1 / 60)
        ws.send(updateFrame(state, match.shots.splice(0)))
      })
    })
    await page.goto('/')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Online').click()
    await button('Instant room').click()
    await expect(page.getByText('Take ' + gear[kind].name, { exact: false })).toBeVisible({
      timeout: 15_000,
    })
    const arena = page.getByRole('main').filter({ has: page.getByLabel('Arena', { exact: true }) })
    if ((await arena.getAttribute('data-view')) !== 'first-person') await page.keyboard.press('v')
    await expect(arena).toHaveAttribute('data-view', 'first-person')
    await page.keyboard.press('e')
    await expect(page.getByLabel('Equipment')).toContainText(gear[kind].name)
    await expect.poll(() => pilot.swapTime).toBe(0)
    await page.keyboard.down('f')
    await expect.poll(() => pilot.slots[0].ammo).toBeLessThan(gear[kind].size)
    await expect(page.getByText('Venting…')).toBeVisible({ timeout: 12_000 })
    await page.keyboard.up('f')
    await expect(page.getByText('Venting…')).toBeHidden({ timeout: 10_000 })
    await page.keyboard.press('z')
    await expect.poll(() => pilot.zoom).toBe(true)
    expect(errors).toEqual([])
  })
}
