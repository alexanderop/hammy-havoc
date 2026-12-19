import { test, expect, type Page } from '@playwright/test'
import { Matchmaker, type ArenaRoom } from '../matchmaker'
import { roomCode } from './roomCode'
import { gear } from '../src/equipment'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('Team Deathmatch shares touch and keyboard pings with teammates only', async ({
  page,
  browser,
}) => {
  const blue = await browser.newPage()
  const ally = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 667 },
  })
  try {
    await page.goto('/')
    await button(page, 'Team Deathmatch').click()
    await expect(button(page, 'Fewer players')).toBeDisabled()
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    for (const client of [blue, ally]) {
      await client.goto(new URL('/?room=' + code, page.url()).href)
      await button(client, 'Join match').click()
      await button(client, 'Ready up').click()
    }
    await button(page, 'Ready up').click()
    for (const client of [blue, ally, page]) {
      await expect(client.getByLabel('Team Deathmatch', { exact: true })).toContainText(
        client === blue ? 'Blue · You' : 'Red · You',
        { timeout: 15_000 },
      )
    }
    await ally.getByRole('button', { name: 'Ping enemy or location' }).tap()
    await expect(page.getByLabel('Team ping')).toContainText(/Rally|Enemy/)
    await expect(ally.getByLabel('Team ping')).toContainText('You')
    await expect(blue.getByLabel('Team ping')).toHaveCount(0)
    await page.keyboard.press('p')
    await expect(ally.getByLabel('Team ping')).toContainText('Hammy ·')
    await expect(blue.getByLabel('Team ping')).toHaveCount(0)
  } finally {
    await ally.close()
    await blue.close()
  }
})
test('Fiesta offers two different items in both solo and live rooms', async ({ page }) => {
  for (const online of [false, true]) {
    await page.goto('/?mode=fiesta')
    await expect(button(page, 'Fiesta')).toHaveAttribute('aria-pressed', 'true')
    if (!online) await button(page, 'Bots').click()
    await button(page, online ? 'Instant room' : 'Start Match').click()
    const kit = page.getByLabel('Equipment', { exact: true })
    await expect(kit).toBeVisible({ timeout: 15_000 })
    const text = (await kit.textContent()) ?? ''
    expect(
      Object.values(gear).filter((g) => text.toLowerCase().includes(g.name.toLowerCase())),
    ).toHaveLength(2)
    await expect(button(page, 'Ping enemy or location')).toHaveCount(0)
    await button(page, 'Pause').click()
    await button(page, 'Leave match').click()
  }
})
// Exercise a real round ending without exposing a test route on the server.
test('a team victory shows per-player reports and banks achievements after reload', async ({
  page,
}) => {
  const games = new Matchmaker()
  let arena: ArenaRoom | undefined
  let now = 1000
  await page.routeWebSocket('**/arena', (ws) => {
    const peer = {
      readyState: 1,
      bufferedAmount: 0,
      send(packet: string | Uint8Array) {
        ws.send(typeof packet === 'string' ? packet : Buffer.from(packet))
      },
      close(code: number, reason: string) {
        void ws.close({ code, reason })
      },
    }
    ws.onMessage((packet) => {
      if (typeof packet !== 'string') throw new TypeError('Expected text')
      if (!arena) {
        arena = games.join(peer, packet, now)
        return
      }
      arena.receive(peer, packet, now)
      now += 34
      games.tick(now)
    })
  })
  await page.goto('/?mode=tdm')
  await button(page, 'More players').click()
  await button(page, 'More players').click()
  await button(page, 'Instant room').click()
  await expect(button(page, 'Pause')).toBeVisible()
  if (!arena) throw new Error('No room')
  const { game } = arena
  const [p, q] = game.state.players
  game.state.teamScores = [24, 17]
  game.combat.damage(p, q, 200, { kind: 'pulse', id: 0, hit: -1, start: p.p, end: q.p, ko: false })
  await expect(page.getByRole('heading', { name: 'Victory!' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Victory celebration · Hammy/ })).toBeVisible()
  const report = page.getByRole('region', { name: 'Match report' })
  await expect(report).toContainText('First blood')
  await expect(report).toContainText('Long shot')
  await expect(report).toContainText('Champion')
  await expect(report).toContainText('Locker · Golden visor')
  await expect(report).toContainText('150')
  const row = report.getByRole('button', { name: /Mochi/ })
  await row.click()
  await expect(row).toHaveAttribute('aria-pressed', 'true')
  await expect(report.getByLabel('Combat medals')).toContainText('No medals')
  for (const [width, height] of [
    [1200, 760],
    [375, 667],
    [812, 375],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(button(page, 'Back to party')).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Keep results')).toBeInViewport({ ratio: 1 })
  }
  await button(page, 'Keep results').click()
  await page.reload()
  await button(page, 'Stats').click()
  await page.getByRole('button', { name: /Achievements/ }).click()
  await expect(page.getByRole('dialog')).toContainText('4 of 25 earned')
})

test('Oddball shares a live room with keyboard and touch field actions', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  let disconnect: (() => Promise<void>) | undefined
  await friend.routeWebSocket('**/arena', (socket) => {
    const server = socket.connectToServer()
    disconnect = async () => {
      await server.close()
      await socket.close()
    }
  })
  try {
    await page.goto('/?mode=oddball')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await button(friend, 'Join match').click()
    await button(friend, 'Ready up').tap()
    await button(page, 'Ready up').click()
    for (const client of [page, friend]) {
      await expect(client.getByLabel('Oddball', { exact: true })).toContainText('60s', {
        timeout: 15_000,
      })
    }
    const push = button(friend, 'Repulsor')
    const score = await friend.getByLabel('Oddball', { exact: true }).boundingBox()
    expect((await push.boundingBox())!.y).toBeGreaterThan(score!.y + score!.height)
    await push.tap()
    await expect(push).toBeDisabled()
    await button(friend, 'Drop wall').tap()
    await expect(button(friend, 'Drop wall')).toBeDisabled()
    await page.keyboard.press('l')
    await expect(page.getByText(/L · [0-9]+\.[0-9]s/)).toBeVisible()
    await button(friend, 'Drop').tap()
    await expect(button(friend, 'Drop')).toBeDisabled()
    if (!disconnect) throw new Error('Missing arena connection')
    const first = disconnect
    await first()
    await expect.poll(() => disconnect !== first).toBe(true)
    await expect(friend.getByText(/Reconnecting/)).toHaveCount(0)
    expect(await roomCode(friend)).toBe(code)
    await expect(friend.getByLabel('Oddball', { exact: true })).toContainText('60s', {
      timeout: 15_000,
    })
  } finally {
    await friend.close()
  }
})
