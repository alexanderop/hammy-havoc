import { parseInput, welcomeFrame, updateFrame } from '../src/roomProtocol'
import { test, expect, type Page } from '@playwright/test'
import { Game, pt } from '../src/game'
import { basin } from '../src/catalog'
import { valleySites } from '../src/valleySites'
import { crossing } from '../src/valley'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('Invasion is exclusive to Sunspire and can start with bots', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/?mode=invasion')
  await expect(button(page, 'Invasion')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Next map').click()
  await expect(button(page, 'Invasion')).toHaveCount(0)
  await expect(button(page, 'Free for All')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Previous map').click()
  await button(page, 'Invasion').click()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await expect(page.getByText('Invasion', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('0 / 6', { exact: true })).toBeVisible()
  await button(page, 'Pause').click()
  await page.getByRole('combobox', { name: 'Waypoint' }).selectOption({ label: 'Dust Mine' })
  await button(page, 'Resume').click()
  await expect(page.getByText(/Dust Mine · [0-9]+ m/)).toBeVisible()
  expect(errors).toEqual([])
})

test('a late join sees the crossing, rides a sky port and collects a personal crab', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const game = new Game({
    players: 2,
    map: basin,
    mode: 0,
    level: 1,
    skin: 5,
    online: true,
    name: 'Pip',
    room: 'CROSS',
  })
  const { state } = game
  const p = state.players[0],
    sites = valleySites(state.radius)
  const center = crossing(state, 1)
  p.p = pt(center.x, center.y, center.z + 9)
  game.inputs[0].yaw = 0
  for (let n = 0; n < 120; n++) game.step(1 / 60)
  let send: () => void
  await page.routeWebSocket('**/arena', (ws) => {
    let joined = false
    send = () => ws.send(updateFrame(state, game.shots.splice(0)))
    ws.onMessage((data) => {
      if (!joined) {
        joined = true
        ws.send(welcomeFrame(game, 0))
        return
      }
      game.inputs[0] = parseInput(data.toString(), game.inputs[0])
      if (game.inputs[0].take) {
        game.step(1 / 60)
        send()
      }
    })
  })
  await page.goto('/?map=sunspire')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  await expect(page.getByText(/yield to prehistoric/)).toBeVisible({ timeout: 15_000 })
  p.p = { ...sites.sky[0].foot }
  send!()
  await expect(page.getByRole('button', { name: /Launch to sky island/ })).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.getByRole('button', { name: /Island resupply/ })).toBeVisible()
  expect(p.p.y).toBe(38)
  p.p = { ...sites.crabs[0] }
  game.step(1 / 60)
  send!()
  await expect(page.getByText(/Golden crabs · 1/)).toBeVisible()
  expect(errors).toEqual([])
})
