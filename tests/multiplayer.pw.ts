import { Matchmaker, type ArenaRoom } from '../matchmaker'
import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('friends use a party invite, vote, cancel and start in the same room', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
  })
  const errors: Error[] = []
  for (const client of [page, friend]) client.on('pageerror', (error) => errors.push(error))
  try {
    await page.goto('/')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await page.getByLabel('Vote for an arena').selectOption({ label: 'Skyfall Isles' })
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await expect(friend.getByLabel('Room code', { exact: true })).toHaveValue(code)
    await button(friend, 'Join match').click()
    await expect(page.getByText('2 of 4 players', { exact: false })).toBeVisible()
    const chat = friend.getByRole('textbox', { name: 'Chat message' })
    await chat.fill('Skyfall next? <b>Yes!</b>')
    await chat.press('Enter')
    await expect(page.getByRole('log')).toContainText('Skyfall next? <b>Yes!</b>')
    await button(page, 'Hide chat').click()
    await expect(page.getByRole('log')).toBeHidden()
    await button(page, 'Show chat').click()
    await page.getByRole('textbox', { name: 'Chat message' }).fill('Ready when you are')
    await button(page, 'Send message').click()
    await expect(friend.getByRole('log')).toContainText('Ready when you are')
    await friend.getByLabel('Vote for an arena').selectOption({ label: 'Skyfall Isles' })
    await button(friend, 'Ready up').click()
    await button(page, 'Ready up').click()
    await expect(page.getByRole('status')).toContainText('Starting in')
    await button(friend, 'Cancel ready').click()
    await expect(page.getByRole('status')).toContainText('Everyone must be ready')
    await button(friend, 'Ready up').click()
    for (const client of [page, friend]) {
      await expect(button(client, 'Pause')).toBeVisible({ timeout: 15_000 })
      expect(await roomCode(client)).toBe(code)
    }
    await button(friend, 'Pause').tap()
    await expect(friend.getByText(/Skyfall Isles · 4 players/)).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('host can close the room, reopen it and hand off to a friend', async ({ page, browser }) => {
  const friend = await browser.newPage()
  try {
    await page.goto('/')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await button(page, 'Lock room').click()
    await expect(button(page, 'Unlock room')).toBeEnabled()
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await button(friend, 'Join match').click()
    await expect(friend.getByRole('dialog')).toContainText('Room locked')
    await button(page, 'Unlock room').click()
    await expect(button(page, 'Lock room')).toBeEnabled()
    await button(friend, 'Close').click()
    await button(friend, 'Join with room code').click()
    await friend.getByLabel('Room code', { exact: true }).fill(code)
    await button(friend, 'Join match').click()
    await expect(friend.getByText('2 of 4 players')).toBeVisible()
    await button(page, 'Leave party').click()
    await expect(button(friend, 'Lock room')).toBeEnabled()
    await expect(friend.getByRole('log')).toContainText('left the room')
    await button(friend, 'Leave party').click()
    await expect(button(friend, 'Quick Play')).toBeVisible()
  } finally {
    await friend.close()
  }
})

test('a saved Dusk Tracker joins a Ranger in the lobby and on both scoreboards', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  const errors: string[] = []
  for (const client of [page, guest]) {
    client.on('pageerror', (error) => errors.push(error.message))
    client.on('console', (message) => {
      if (message.text().includes('Shader Error')) errors.push(message.text())
    })
  }
  try {
    await page.goto('/')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await guest.goto(new URL('/', page.url()).href)
    await button(guest, 'Locker').tap()
    await button(guest, 'Crown').tap()
    await button(guest, 'Dusk Tracker').tap()
    await button(guest, 'Reef Ranger').tap()
    await expect(button(guest, 'Crown')).toHaveAttribute('aria-pressed', 'true')
    await button(guest, 'Dusk Tracker').tap()
    await button(guest, 'Graphite').tap()
    await button(guest, 'Fly').tap()
    await expect(guest.getByLabel(/Dusk Tracker · Graphite • Drag/)).toBeVisible()
    await button(guest, 'Ready').tap()
    await guest.reload()
    const name = 'Dusk Tracker · Graphite'
    await expect(guest.getByRole('img', { name })).toBeVisible()
    await guest.goto(new URL('/?room=' + code, page.url()).href)
    await button(guest, 'Join match').tap()
    for (const client of [page, guest]) {
      await expect(client.getByRole('img', { name })).toBeVisible()
      await expect(client.getByRole('img', { name: 'Reef Ranger · Reef · Classic' })).toBeVisible()
    }
    await button(guest, 'Ready up').tap()
    await button(page, 'Ready up').click()
    for (const client of [page, guest]) {
      await button(client, 'Pause').click({ timeout: 15_000 })
      await expect(client.getByRole('img', { name })).toBeVisible()
      await expect(client.getByRole('img', { name: 'Reef Ranger · Reef · Classic' })).toBeVisible()
    }
    expect(errors).toEqual([])
  } finally {
    await guest.close()
  }
})

test('quick play joins a compatible public game', async ({ page, browser }) => {
  const friend = await browser.newPage()
  try {
    await page.goto('/')
    await button(page, 'Quick Play').click()
    const code = await roomCode(page)
    await friend.goto('/')
    await button(friend, 'Quick Play').click()
    expect(await roomCode(friend)).toBe(code)
    await friend.keyboard.press('Escape')
    await expect(friend.getByText(/Hammy 2 \(You\)/)).toBeVisible()
  } finally {
    await friend.close()
  }
})

test('a broken socket reconnects to the same arena and accepts new movement', async ({ page }) => {
  let connections = 0
  let disconnect: (() => Promise<void>) | undefined
  await page.routeWebSocket('**/arena', (client) => {
    const server = client.connectToServer()
    connections++
    disconnect = async () => {
      await server.close()
      await client.close()
    }
  })
  await page.goto('/')
  await button(page, 'Instant room').click()
  const code = await roomCode(page)
  if (!disconnect) throw new Error('Missing arena connection')
  await disconnect()
  await expect.poll(() => connections).toBe(2)
  await expect(page.getByText(/Reconnecting/)).toHaveCount(0)
  expect(await roomCode(page)).toBe(code)
  await page.keyboard.down('Space')
  await expect(page.getByRole('meter', { name: /Jetpack fuel/ })).toHaveAttribute(
    'aria-valuenow',
    /^\d{1,2}$/,
  )
  await page.keyboard.up('Space')
})

test('a silent arena stream recovers even when the socket stays open', async ({ page }) => {
  let connections = 0
  let stalled = false
  await page.routeWebSocket('**/arena', (client) => {
    const server = client.connectToServer()
    const first = ++connections === 1
    server.onMessage((packet) => {
      if (!first || !stalled) client.send(packet)
    })
  })
  await page.goto('/')
  await button(page, 'Instant room').click()
  const code = await roomCode(page)
  stalled = true
  await expect.poll(() => connections, { timeout: 10_000 }).toBe(2)
  await expect(page.getByText(/Reconnecting/)).toHaveCount(0)
  expect(await roomCode(page)).toBe(code)
  await page.keyboard.down('Space')
  await expect(page.getByRole('meter', { name: /Jetpack fuel/ })).toHaveAttribute(
    'aria-valuenow',
    /^\d{1,2}$/,
  )
})

// Use the real matchmaker with an accelerated clock so we can exercise the
// round boundary without a three-minute wait or any server-only test routes.
test('a finished match opens voting and starts a fresh round in the same room', async ({
  page,
}) => {
  const games = new Matchmaker()
  let arena: ArenaRoom | undefined
  let disconnect: (() => Promise<void>) | undefined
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
    disconnect = async () => {
      arena?.leave(peer, true, now)
      await ws.close()
    }
    ws.onMessage((packet) => {
      if (typeof packet !== 'string') throw new TypeError('Expected controls')
      if (!arena?.clients.has(peer)) {
        arena = games.join(peer, packet, now)
        return
      }
      arena.receive(peer, packet, now)
      now += 34
      games.tick(now)
    })
  })
  await page.goto('/')
  await button(page, 'Instant room').click()
  const code = await roomCode(page)
  if (!arena) throw new Error('Missing arena')
  arena.game.state.time = 0.01
  await button(page, 'Back to party').click({ timeout: 5000 })
  const vote = page.getByLabel('Vote for an arena')
  await vote.selectOption({ label: 'Skyfall Isles' })
  await expect(page.getByLabel('Players', { exact: true })).toContainText('Skyfall Isles')
  if (!disconnect) throw new Error('Missing arena connection')
  await disconnect()
  await expect(page.getByRole('log')).toContainText('joined the room')
  await expect(vote.locator('option:checked')).toHaveText('Skyfall Isles')
  await button(page, 'Ready up').click()
  await expect(page.getByRole('status')).toContainText('Starting in')
  games.tick((now += 3100))
  await expect(button(page, 'Pause')).toBeVisible()
  expect(await roomCode(page)).toBe(code)
  await page.keyboard.press('Escape')
  await expect(page.getByText(/Skyfall Isles · 4 players/)).toBeVisible()
  await button(page, 'Resume').click()
  arena.game.state.time = 0.01
  await expect(button(page, 'Back to party')).toBeVisible()
  await expect(page.getByLabel('Game mode')).toBeVisible({ timeout: 20_000 })
  await page.getByLabel('Game mode').selectOption({ label: 'Team Deathmatch' })
  await button(page, 'Pick map').click()
  await button(page, 'Ember Canyon').click()
  await expect(page.getByRole('combobox', { name: 'Arena', exact: true })).toHaveValue('1')
  await button(page, 'Ready up').click()
  await expect(page.getByRole('status')).toContainText('Starting in')
  games.tick((now += 3100))
  await expect(page.getByLabel('Team Deathmatch', { exact: true })).toBeVisible()
  expect(await roomCode(page)).toBe(code)
})

test('one invite follows the host from arenas to Slipstream and back', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  const late = await browser.newPage()
  const errors: Error[] = []
  const mode = (p: Page) => p.getByRole('combobox', { name: 'Game mode' })
  for (const p of [page, friend, late]) p.on('pageerror', (e) => errors.push(e))
  try {
    await page.goto('/')
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
    await button(page, 'Copy invite link').click()
    const invite = await page.evaluate(() => navigator.clipboard.readText())
    expect(new URL(invite).searchParams.get('room')).toBe(code)
    await friend.goto(invite)
    await button(friend, 'Join match').tap()
    await expect(mode(friend)).toBeDisabled()
    await button(friend, 'Change look').tap()
    await button(friend, 'Dusk Tracker').tap()
    await button(friend, 'Graphite').tap()
    await button(friend, 'Apply look').tap()
    await expect(page.getByRole('img', { name: 'Dusk Tracker · Graphite' })).toBeVisible()
    await page.getByLabel('Seats').selectOption('5')
    await button(friend, 'Ready up').tap()
    await mode(page).selectOption({ label: 'Escort' })
    await expect(friend.getByLabel('Seats')).toHaveValue('6')
    await expect(button(friend, 'Ready up')).toBeVisible()
    await mode(page).selectOption({ label: 'Fiesta' })
    await button(page, 'Pin arena for everyone').click()
    await page
      .getByRole('combobox', { name: 'Arena', exact: true })
      .selectOption({ label: 'Skyfall Isles' })
    await expect(friend.getByRole('combobox', { name: 'Arena', exact: true })).toBeDisabled()
    await button(page, 'Lock room').click()
    await mode(page).selectOption({ label: 'Slipstream' })
    await expect(friend.getByLabel('Vote for a race')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('2 of 8 players')).toBeVisible({ timeout: 15_000 })
    await expect(mode(friend)).toBeDisabled()
    await button(friend, 'Driver & car').tap()
    await button(friend, 'Manta').tap()
    await button(friend, 'Princess Hamcrab').tap()
    await button(friend, 'Apply changes').tap()
    await expect(page.getByLabel('Players', { exact: true })).toContainText('Manta')
    await button(page, 'Unlock room').click()
    await button(page, 'Copy invite link').click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(invite)
    await late.goto(invite)
    await button(late, 'Join match').click()
    await expect(late.getByLabel('Vote for a race')).toBeVisible({ timeout: 15_000 })
    await mode(page).selectOption({ label: 'Fiesta' })
    for (const p of [page, friend, late]) {
      await expect(p.getByText('3 of 6 players')).toBeVisible({ timeout: 15_000 })
      expect(await roomCode(p)).toBe(code)
      await expect(p.getByRole('combobox', { name: 'Arena', exact: true })).toHaveValue('0')
      await expect(p.getByRole('img', { name: 'Dusk Tracker · Graphite' })).toBeVisible()
    }
    await expect(mode(page)).toBeEnabled()
    await expect(mode(friend)).toBeDisabled()
    expect(errors).toEqual([])
  } finally {
    await friend.close()
    await late.close()
  }
})
