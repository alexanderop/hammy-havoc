import { expect, test } from '@playwright/test'
import { Game, pt, type Shot } from '../src/game'
import { arenaSlot } from '../src/maps/registry'
import { updateFrame, welcomeFrame } from '../src/roomProtocol'
import { advanceVitals, applyHit } from '../src/vitals'

test('Splash Club shows crossfire without restarting a full-strength visor flash', async ({
  page,
}) => {
  const match = new Game({
    map: arenaSlot('splash-club')!,
    players: 8,
    mode: 0,
    level: 1,
    name: 'Pip',
    skin: 0,
    online: true,
    room: 'SWIMM',
  })
  const pilot = match.state.players[0]
  pilot.p = pt(0, 0, 6)
  pilot.immune = 0
  let send!: (shots: Shot[]) => void
  await page.routeWebSocket('**/arena', (socket) => {
    let joined = false
    socket.onMessage(() => {
      if (joined) return
      joined = true
      socket.send(welcomeFrame(match, 0))
    })
    send = (shots) => socket.send(updateFrame(match.state, shots))
  })
  await page.goto('/?map=splash-club')
  await page.getByRole('button', { name: 'Instant room' }).click()
  const shield = page.getByRole('meter', { name: 'Shield' })
  await expect(shield).toHaveAttribute('aria-valuenow', '90', { timeout: 15_000 })

  const left: Shot = {
    id: 1,
    hit: 0,
    kind: 'pulse',
    start: pt(-5, 1, 6),
    end: pilot.p,
    ko: false,
  }
  applyHit(pilot, 18)
  send([left, { ...left, id: 2, start: pt(5, 1, 6) }])
  await expect(shield).toHaveAttribute('aria-valuenow', '72')
  const field = page.locator('.suit .field')
  const opacity = () => field.evaluate((el) => Number(getComputedStyle(el).opacity))
  await expect.poll(opacity).toBeGreaterThan(0.35)
  expect(await opacity()).toBeLessThanOrEqual(0.5)
  await expect(page.locator('.incoming')).toHaveCount(2)
  advanceVitals(pilot, 0.5)
  send([])
  await expect(field).toHaveCount(0)
  await expect(page.locator('.incoming')).toHaveCount(0)
})
