import { readControls, storageKey } from '../src/arenaControls'
import { traceVoicePlayback } from './traceVoicePlayback'
import { parseInput, welcomeFrame, updateFrame } from '../src/roomProtocol'
import { roomCode } from './roomCode'
import { applyHit, advanceVitals, recover } from '../src/vitals'
import { chompHealth } from '../src/chomp'
import { basin, oddballMode } from '../src/catalog'
import { coast } from '../src/maps/registry'
import { Game, joinPlayer, pt } from '../src/game'
import { test, expect, type Page } from '@playwright/test'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function checkHudPlacement(page: Page) {
  const size = page.viewportSize()!
  const radar = page.getByRole('img', { name: 'Radar' })
  await expect(radar).toBeInViewport({ ratio: 1 })
  const dial = (await radar.boundingBox())!
  expect(dial.x + dial.width / 2).toBeLessThan(size.width / 4)
  expect(dial.y).toBeGreaterThan(size.height / 2)
  const shield = (await page.getByRole('meter', { name: 'Shield' }).boundingBox())!
  expect(shield.x + shield.width / 2).toBeCloseTo(size.width / 2, 0)
  expect(shield.y).toBeLessThan(size.height / 10)
}

test('the lobby remembers the selected player count and updates the arena size', async ({
  page,
}) => {
  await page.goto('/')
  const total = page.getByLabel('Total players')
  const more = button(page, 'More players')
  const fewer = button(page, 'Fewer players')
  await expect(total).toHaveText('4')
  await expect(page.getByText('Bots fill open slots')).toBeVisible()
  await button(page, 'Bots').click()
  await expect(page.getByText('You + 3 bots')).toBeVisible()
  await expect(page.getByText(/84 × 84/)).toBeVisible()
  await fewer.click()
  await fewer.click()
  await expect(fewer).toBeDisabled()
  await expect(page.getByText('You + 1 bot')).toBeVisible()
  await expect(page.getByText(/60 × 60/)).toBeVisible()
  for (let i = 2; i < 8; i++) await more.click()
  await expect(more).toBeDisabled()
  await page.reload()
  await expect(total).toHaveText('8')
  await expect(page.getByText(/116 × 116/)).toBeVisible()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await button(page, 'Pause').click()
  await expect(page.getByText(/8 players · 116 × 116/)).toBeVisible()
  await expect(page.getByText(/· Bot$/)).toHaveCount(7)
  await button(page, 'Leave match').click()
  await expect(total).toHaveText('8')
})

test('bot match with custom Ranger, mode and map, flight and pause', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Locker').click()
  await button(page, 'Orchid').click()
  await button(page, 'Lucky Duck').click()
  await button(page, 'Ready').click()
  await button(page, 'Tidebreak Cove').click()
  await button(page, 'Ember Canyon').click()
  await button(page, 'Zone Control').click()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await expect(page.getByText('Ember Canyon', { exact: false })).toBeVisible()
  await page.keyboard.down('Space')
  await expect(page.getByText(/^([1-9]?[0-9])%$/)).toBeVisible()
  await page.keyboard.up('Space')
  await page.mouse.click(480, 310)
  if (!(await button(page, 'Resume').isVisible())) await page.keyboard.press('Escape')
  await expect(button(page, 'Resume')).toBeVisible()
  await button(page, 'Resume').click()
  if (!(await button(page, 'Resume').isVisible())) await page.keyboard.press('Escape')
  await button(page, 'Leave match').click()
  await expect(page.getByRole('img', { name: 'Reef Ranger · Orchid · Lucky Duck' })).toBeVisible()
})
test('the room awards a distant weapon to a grappling player and starts cooldown', async ({
  page,
}) => {
  await page.goto('/?map=tidebreak-cove')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  await expect(page.getByText('Q · Retrieve')).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('q')
  await expect(page.getByLabel('Equipment')).toContainText('Firefly Launcher')
  await expect(page.getByText(/Q · [0-5]\.\ds/)).toBeVisible()
})

test('online jetpack shows depletion, ground recharge and a fresh launch', async ({ page }) => {
  await page.goto('/?map=sunspire')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const tank = page.getByRole('meter', { name: 'Jetpack fuel' })
  await expect(tank).toHaveAttribute('aria-valuenow', '100', { timeout: 15_000 })
  await page.keyboard.down('Space')
  // Watch short-lived prompts every frame, even when the first GPU frame is slow.
  await page.getByText('Land to refuel').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByText(/Charging · .*s/).waitFor({ state: 'visible' })
  const release = page.getByText('Release Space', { exact: true })
  await expect(release).toBeVisible()
  await expect(tank).toHaveAttribute('aria-valuenow', '100')
  await page.keyboard.up('Space')
  await expect(release).toBeHidden()
  await page.keyboard.down('Space')
  await expect(tank).toHaveAttribute('aria-valuenow', /^\d{1,2}$/)
  await page.keyboard.up('Space')
})

test('the host sets room size, extra guests are rejected and bots fill empty slots', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage()
  await page.goto('/')
  await button(page, 'Locker').click()
  await button(page, 'Mango').click()
  await button(page, 'Crown').click()
  await button(page, 'Ready').click()
  await button(page, 'Online').click()
  await button(page, 'Fewer players').click()
  await button(page, 'Fewer players').click()
  await button(page, 'Instant room').click()
  const code = await roomCode(page, 5000)
  await friend.goto('/')
  await button(friend, 'Locker').click()
  await button(friend, 'Graphite').click()
  await button(friend, 'Lucky Duck').click()
  await button(friend, 'Ready').click()
  await button(friend, 'Settings').click()
  await friend.getByLabel('Player name').fill('Pudding')
  await button(friend, 'Done').click()
  await button(friend, 'Online').click()
  await button(friend, 'Join with room code').click()
  await friend.getByLabel('Room code', { exact: true }).fill(code)
  await button(friend, 'Join match').click()
  await expect(button(friend, 'Pause')).toBeVisible({ timeout: 12_000 })
  await friend.keyboard.press('Escape')
  await expect(friend.getByText(/Tidebreak Cove · 2 players · 60 × 60/)).toBeVisible()
  await expect(friend.getByText('Pudding (You)')).toBeVisible()
  await expect(friend.getByRole('strong').filter({ hasText: /^Hammy *$/ })).toBeVisible()
  if (!(await button(page, 'Resume').isVisible())) await page.keyboard.press('Escape')
  await expect(page.getByRole('strong').filter({ hasText: /^Pudding *$/ })).toBeVisible()
  await expect(page.getByText(/2 players · 60 × 60/)).toBeVisible()
  for (const client of [page, friend]) {
    await expect(client.getByRole('img', { name: 'Reef Ranger · Mango · Crown' })).toBeVisible()
    await expect(
      client.getByRole('img', { name: 'Reef Ranger · Graphite · Lucky Duck' }),
    ).toBeVisible()
  }
  const extra = await browser.newPage()
  await extra.goto('/')
  await button(extra, 'Online').click()
  await button(extra, 'Join with room code').click()
  await extra.getByLabel('Room code', { exact: true }).fill(code)
  await button(extra, 'Join match').click()
  await expect(extra.getByText('This room is full.')).toBeVisible()
  await extra.close()
  await friend.close()
  await expect(page.getByText(/Bot 2 · Bot/)).toBeVisible()
})

test('phone players can cycle armor colors, tap to dash, fly and return to the lobby', async ({
  browser,
}) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Reef Ranger' })).toBeVisible()
  await button(page, 'Next color').tap()
  await expect(page.getByRole('img', { name: 'Reef Ranger · Coral · Classic' })).toBeVisible()
  await button(page, 'Next color').tap()
  await expect(page.getByRole('img', { name: 'Reef Ranger · Cobalt · Classic' })).toBeVisible()
  await button(page, 'Locker').tap()
  await button(page, 'Sprout').tap()
  await expect(button(page, 'Ready')).toBeInViewport({ ratio: 1 })
  await button(page, 'Ready').tap()
  await expect(page.getByRole('img', { name: 'Reef Ranger · Cobalt · Sprout' })).toBeVisible()
  await button(page, 'Bots').tap()
  await button(page, 'Start Match').tap()
  await checkHudPlacement(page)
  await button(page, 'Swap').tap()
  await expect(page.getByLabel('Equipment')).toContainText('Swap · Pulse Carbine')
  await button(page, 'Throw grenade').tap()
  await expect(page.getByLabel('Equipment')).toContainText('Bounce × 1')
  await button(page, 'Dash').tap()
  await expect(page.getByText(/^\d\.\ds$/)).toBeVisible()
  const fly = button(page, 'Fly')
  const fuel = page.getByRole('meter', { name: 'Jetpack fuel' })
  await Promise.all([page.getByText('Hold to fly', { exact: true }).waitFor(), fly.tap()])
  await expect(fuel).toHaveAttribute('aria-valuenow', '100')
  // Hold on the same button to engage powered flight.
  const pad = await fly.boundingBox()
  await page.mouse.move(pad!.x + pad!.width / 2, pad!.y + pad!.height / 2)
  await page.mouse.down()
  await expect(fuel).toHaveAttribute('aria-valuenow', /^\d{1,2}$/)
  await page.mouse.up()
  await expect(page.getByLabel('Equipment').getByRole('strong')).toContainText(/10\s*\/\s*50/)
  await button(page, 'Pause').tap()
  await button(page, 'Leave match').tap()
  await expect(button(page, 'Start Match')).toBeVisible()
  await page.close()
})

test('a phone guest can switch and throw beside the Riptide without boarding it', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 667 },
  })
  try {
    await page.goto('/')
    await button(page, 'Fewer players').click()
    await button(page, 'Fewer players').click()
    await button(page, 'Instant room').click()
    await guest.goto('/?room=' + (await roomCode(page)))
    await button(guest, 'Join match').tap()
    const drive = guest.getByRole('button', { name: /Drive · Riptide/ })
    await expect(drive).toBeVisible({ timeout: 15_000 })
    await button(guest, 'Change grenade').tap()
    await expect(guest.getByLabel('Equipment')).toContainText('Sticky ∞')
    await button(guest, 'Throw grenade').tap()
    await expect(guest.getByRole('progressbar', { name: 'Grenade cooldown' })).toBeVisible()
    await expect(page.getByLabel('Equipment')).toContainText('Bounce ∞')
    await drive.tap()
    await expect(guest.getByLabel('Vehicle')).toContainText('Riptide · Driver')
  } finally {
    await guest.close()
  }
})

test('equipment actions work through the online server', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const gear = page.getByLabel('Equipment')
  await expect(gear).toContainText('Pulse Carbine')
  await page.keyboard.press('3')
  await expect(page.getByText(/3 · \d+s/)).toBeVisible()
  await expect(gear).toContainText('V · Pip Pistol')
  await page.keyboard.press('v')
  await expect(gear).toContainText('Pip Pistol')
  await expect(gear).toContainText('V · Pulse Carbine')
  await page.keyboard.press('n')
  await expect(gear).toContainText('Sticky ∞')
  await expect(gear).toContainText('N · Bounce')
  await page.keyboard.press('g')
  const cooldown = gear.getByRole('progressbar', { name: 'Grenade cooldown' })
  await expect(cooldown).toBeVisible()
  await expect(gear).toContainText('Sticky ∞')
  await page.keyboard.press('n')
  await expect(gear).toContainText('Bounce ∞')
  await expect(cooldown).toBeHidden()
  await page.keyboard.press('h')
  await page.keyboard.down('j')
  await expect(gear.getByRole('strong')).toContainText(/\b[1-9]\s*\/\s*50/)
  await page.keyboard.up('j')
  await page.keyboard.press('r')
  await expect(page.getByText('Reloading…')).toBeVisible()
})

test('the online Pip fires once on hold and melee cancels the reload without spending ammo', async ({
  page,
}) => {
  await page.goto('/?map=sunspire')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const kit = page.getByLabel('Equipment')
  const count = kit.getByRole('strong')
  await expect(kit).toContainText('Pulse Carbine')
  await page.keyboard.press('v')
  await expect(kit).toContainText('V · Pulse Carbine')
  await page.keyboard.press('z')
  await expect(page.getByRole('img', { name: 'Pip Pistol scope' })).toHaveCSS('opacity', '1')
  await page.keyboard.down('j')
  await expect(count).toContainText(/9\s*\/\s*50/)
  // oxlint-disable-next-line no-restricted-properties -- The test measures a held key across two recovery windows.
  await page.waitForTimeout(660)
  await page.keyboard.up('j')
  await expect(count).toContainText(/9\s*\/\s*50/)
  await page.keyboard.press('j')
  await expect(count).toContainText(/8\s*\/\s*50/)
  await page.keyboard.press('r')
  const loading = page.getByText('Reloading…')
  await expect(loading).toBeVisible()
  await page.keyboard.press('f')
  await expect(loading).toBeHidden({ timeout: 900 })
  await expect(count).toContainText(/8\s*\/\s*50/)
  await expect(page.getByRole('img', { name: 'Pip Pistol scope' })).toHaveCSS('opacity', '1')
})

test('the Locker previews the actual model, supports rotation and switches animations', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (message) => {
    if (message.text().includes('Shader Error')) errors.push(message.text())
  })
  await page.addInitScript(() => {
    localStorage.setItem('suit', '3')
  })
  await page.goto('/')
  await button(page, 'Preview animations in Locker').click()
  const rig = page.getByLabel(/Reef Ranger · Reef · Classic • Drag/)
  await expect(rig).toBeVisible()
  await rig.press('ArrowRight')
  await button(page, 'Run').click()
  await expect(button(page, 'Run')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Fly').click()
  await expect(button(page, 'Fly')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Reset rotation').click()
  await expect(page.getByRole('group', { name: 'Helmet' }).getByRole('button')).toHaveCount(6)
  await button(page, 'Mango').click()
  await button(page, 'Crown').click()
  await expect(page.getByLabel(/Reef Ranger · Mango · Crown • Drag/)).toBeVisible()
  await button(page, 'Next color').click()
  await expect(button(page, 'Lime')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Crown')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Propeller').click()
  await expect(page.getByLabel(/Reef Ranger · Lime · Propeller • Drag/)).toBeVisible()
  await button(page, 'Idle').click()
  await button(page, 'Ready').click()
  await page.reload()
  await expect(page.getByRole('img', { name: 'Reef Ranger · Lime · Propeller' })).toBeVisible()
  expect(errors).toEqual([])
})

// WebGL reports shader failures to the console even if the HUD still renders.
function renderingErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL: INVALID|FRAMEBUFFER_INCOMPLETE/.test(m.text()))
      errors.push(m.text())
  })
  return errors
}

test('the cove opens in first person and remembers a camera change', async ({ page }) => {
  const errors = renderingErrors(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Tidebreak Cove' })).toBeVisible()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  const arena = page.getByRole('main').filter({ has: page.getByLabel('Arena', { exact: true }) })
  await expect(arena).toHaveAttribute('data-view', 'first-person')
  const shield = page.getByRole('meter', { name: 'Shield' })
  const health = page.getByRole('meter', { name: 'Health' })
  await expect(shield).toHaveAttribute('aria-valuemax', '90')
  await expect(shield).toHaveAttribute('aria-valuenow', '90')
  await expect(health).toHaveAttribute('aria-valuemax', '60')
  await expect(health).toHaveAttribute('aria-valuenow', '60')
  await expect(page.getByLabel('Equipment')).toContainText('Pulse Carbine')
  await page.keyboard.press('h')
  await expect(arena).toHaveAttribute('data-view', 'third-person')
  await page.reload()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await expect(page.getByLabel('Equipment')).toBeVisible()
  await expect(arena).toHaveAttribute('data-view', 'third-person')
  expect(errors).toEqual([])
})

test('the Locker rotates all fourteen gear designs and returns to the pilot', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('Using procedural')) errors.push(msg.text())
  })
  const models = ['suit', 'gear', 'ranger', 'prism'].map((name) =>
    page.waitForResponse(
      (response) => response.url().includes('/' + name + '-') && response.url().endsWith('.glb'),
    ),
  )
  await page.goto('/')
  await button(page, 'Locker').click()
  await button(page, 'Gear').click()
  for (const name of [
    'Pulse Carbine',
    'Pip Pistol',
    'Popcorn Shotgun',
    'Comet Sniper',
    'Firefly Launcher',
    'Starbloom',
    'Flux Pistol',
    'Nova Sword',
    'Aurora Blaster',
    'Meteor Lobber',
    'Dragonfruit',
    'Arc Rifle',
    'Thorn Pistol',
    'Striker Burst Rifle',
  ]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible()
    await page.getByLabel(name + ' • Drag or use arrow keys to rotate').press('ArrowLeft')
    await button(page, 'Next gear').click()
  }
  await expect(page.getByText('Pulse Carbine', { exact: true })).toBeVisible()
  for (const response of await Promise.all(models)) expect(response.ok()).toBe(true)
  await button(page, 'Previous gear').click()
  await expect(page.getByText('Striker Burst Rifle', { exact: true })).toBeVisible()
  await button(page, 'Idle').click()
  await expect(page.getByLabel(/Reef Ranger · Reef · Classic • Drag/)).toBeVisible()
  expect(errors).toEqual([])
})

test('the announcer preview plays all six calls and can be muted independently', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Preview announcer').click()
  for (const label of [
    'Kill',
    'Double Kill',
    'Multi Kill',
    'Ultra Kill',
    'Unstoppable',
    'Total Havoc',
  ]) {
    await expect(button(page, 'Stop preview')).toHaveText(label)
  }
  await expect(button(page, 'Preview announcer')).toBeEnabled()
  await button(page, 'Announcer on').click()
  await expect(button(page, 'Preview announcer')).toBeDisabled()
  await page.reload()
  await button(page, 'Settings').click()
  await expect(button(page, 'Announcer off')).toBeVisible()
  await expect(button(page, 'Sound on')).toBeVisible()
  await button(page, 'Announcer off').click()
  await button(page, 'Preview announcer').click()
  await expect(button(page, 'Stop preview')).toHaveText('Kill')
  await button(page, 'Sound on').click()
  await expect(button(page, 'Preview announcer')).toBeDisabled()
})

test('online KOs announce only the local player’s highest award in one update', async ({
  page,
}) => {
  const match = new Game({
    map: 0,
    players: 4,
    mode: 0,
    level: 1,
    skin: 0,
    name: 'Hammy',
    online: true,
    room: 'TESTS',
  })
  const { state } = match
  const [pilot, second, third, fourth] = state.players
  pilot.p = pt(10)
  second.p = pt()
  third.p = pt(0.5)
  fourth.p = pt(-10)
  for (const p of state.players) p.immune = 0
  await traceVoicePlayback(page)
  await page.routeWebSocket('**/arena', (ws) => {
    let count = 0
    ws.onMessage(() => {
      if (++count === 1) ws.send(welcomeFrame(match, 0))
      if (count !== 2) return
      for (const [owner, x] of [
        [0, 0],
        [1, -10],
      ]) {
        state.orbs.push({
          id: owner,
          owner,
          kind: 'pop',
          p: pt(x, 1.18, 0),
          v: pt(),
          time: 0,
          attached: -1,
        })
      }
      match.combat.tick(1 / 60, [])
      ws.send(updateFrame(state, match.shots))
    })
  })
  await page.goto('/')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const announcer = page.getByRole('status').filter({ hasText: 'Double Kill' })
  await expect(announcer).toContainText('×2')
  await expect(page.getByRole('status', { name: 'Combat medal' })).toContainText('Double KO')
  await expect(page.locator('body')).toHaveAttribute('data-speech', 'double-kill.mp3')
})

test('two browsers share a Riptide online and can change seats when the driver leaves', async ({
  page,
  browser,
}) => {
  test.setTimeout(80_000)
  // A third player would attack the parked crew during the handover.
  await page.setViewportSize({ width: 720, height: 460 })
  const friend = await browser.newPage({ viewport: { width: 720, height: 460 } })
  try {
    await page.goto('/')
    await button(page, 'Online').click()
    await button(page, 'Fewer players').click()
    await button(page, 'Fewer players').click()
    await button(page, 'Instant room').click()
    const code = await roomCode(page)
    await expect(page.getByRole('button', { name: /Drive · Riptide/ })).toBeVisible()
    await page.keyboard.press('e')
    await expect(page.getByLabel('Vehicle')).toContainText('Riptide · Driver')
    await friend.goto('/')
    await button(friend, 'Online').click()
    await button(friend, 'Join with room code').click()
    await friend.getByLabel('Room code', { exact: true }).fill(code)
    await friend.getByRole('checkbox', { name: /gunner seat/ }).check()
    await button(friend, 'Join match').click()
    await expect(friend.getByLabel('Vehicle')).toContainText('Riptide · Gunner', {
      timeout: 15_000,
    })
    await expect(page.getByLabel('Vehicle')).toContainText('Gunner · Hammy 2', { timeout: 8000 })
    await friend.keyboard.down('j')
    await expect(friend.getByLabel('Vehicle')).toContainText('Cooling', { timeout: 9000 })
    await friend.keyboard.up('j')
    await page.keyboard.press('e')
    await expect(page.getByLabel('Equipment')).toBeVisible({ timeout: 8000 })
    await expect(friend.getByLabel('Vehicle')).toContainText('Seat open')
    await friend.keyboard.press('q')
    await expect(friend.getByLabel('Vehicle')).toContainText('Riptide · Driver')
    await friend.keyboard.down('w')
    await expect(friend.getByLabel('Vehicle')).toContainText(/[1-9]\d* km\/h/)
    await friend.keyboard.up('w')
  } finally {
    await friend.close()
  }
})

test('touch drivers can brake, switch seats and exit the Riptide', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  })
  try {
    await page.goto('/')
    await button(page, 'Fewer players').tap()
    await button(page, 'Bots').tap()
    await button(page, 'Start Match').tap()
    await page.getByRole('button', { name: /Drive · Riptide/ }).tap()
    await button(page, 'Handbrake').tap()
    await button(page, 'Switch to Gunner').tap()
    await expect(page.getByLabel('Vehicle')).toContainText('Riptide · Gunner')
    await page.setViewportSize({ width: 390, height: 844 })
    await button(page, 'Switch to Driver').tap()
    await expect(page.getByLabel('Vehicle')).toContainText('Riptide · Driver')
    await button(page, 'Exit vehicle').tap()
    await expect(page.getByLabel('Equipment')).toBeVisible()
  } finally {
    await page.close()
  }
})

test('three friends ride together, brake and hand off the Riptide online', async ({
  page,
  browser,
}) => {
  test.setTimeout(80_000)
  const viewport = { width: 720, height: 460 }
  await page.setViewportSize(viewport)
  const rear = await browser.newPage({ viewport })
  const front = await browser.newPage({ viewport })
  try {
    // Prepare the guests first so the last bot has little time to attack the parked crew.
    await Promise.all(
      [rear, front].map(async (guest) => {
        await guest.goto('/')
        await button(guest, 'Online').click()
        await button(guest, 'Join with room code').click()
        await guest.getByRole('checkbox', { name: /Ride with host/ }).check()
      }),
    )
    await page.goto('/')
    await button(page, 'Online').click()
    await button(page, 'Fewer players').click()
    await button(page, 'Instant room').click()
    const code = await roomCode(page)
    for (const guest of [rear, front])
      await guest.getByLabel('Room code', { exact: true }).fill(code)
    await page.keyboard.press('e')
    const car = page.getByLabel('Vehicle')
    await expect(car).toContainText('Riptide · Driver')
    await button(rear, 'Join match').click()
    await expect(car).toContainText('Gunner · Hammy 2', { timeout: 10_000 })
    await button(front, 'Join match').click()
    await expect(rear.getByLabel('Vehicle')).toContainText('Riptide · Gunner', { timeout: 20_000 })
    await expect(front.getByLabel('Vehicle')).toContainText('Riptide · Passenger', {
      timeout: 20_000,
    })
    await expect(car).toContainText('Passenger · Hammy 3')
    await expect(car).toContainText('Gunner · Hammy 2')
    await front.keyboard.down('w')
    await front.keyboard.press('q')
    await expect(front.getByLabel('Vehicle')).toContainText('Riptide · Passenger')
    await expect(car).toContainText(/Driver\s*0 km\/h/)
    await front.keyboard.up('w')
    await page.keyboard.down('w')
    await expect(front.getByLabel('Vehicle')).toContainText(/[1-9]\d* km\/h/)
    await page.keyboard.down('Space')
    await expect(rear.getByLabel('Vehicle')).toContainText('Brake')
    await page.keyboard.up('Space')
    await page.keyboard.up('w')
    await page.keyboard.press('e')
    await expect(front.getByLabel('Vehicle')).toContainText('Driver · Seat open')
    await front.keyboard.press('q')
    await expect(rear.getByLabel('Vehicle')).toContainText('Driver · Hammy 3')
    await rear.close()
    await expect(front.getByLabel('Vehicle')).toContainText('Gunner · Seat open')
  } finally {
    await rear.close()
    await front.close()
  }
})

test('Sunspire Basin keeps its extended dimensions in an online room', async ({ page }) => {
  const errors = renderingErrors(page)
  await page.goto('/')
  await button(page, 'Next map').click()
  await expect(button(page, 'Sunspire Basin')).toBeVisible()
  await expect(page.getByText(/192 × 256/)).toBeVisible()
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  await expect(page.getByRole('button', { name: /Room [A-Z0-9]{5}/ })).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.locator('main.arena')).toHaveAttribute('data-view', 'first-person')
  await button(page, 'Pause').click()
  await expect(page.getByText(/Sunspire Basin · 4 players · 192 × 256/)).toBeVisible()
  expect(errors).toEqual([])
})

test('old story links open the multiplayer lobby even with progress saved', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starfallRoom', '4')
    localStorage.setItem('starfallFlight', '2')
  })
  for (const query of ['starfall=2', 'marigold', 'escape', 'invasion']) {
    await page.goto('/?' + query)
    await expect(button(page, 'Online')).toHaveAttribute('aria-pressed', 'true')
    await expect(button(page, 'Create room')).toBeVisible()
    await expect(button(page, 'Join with room code')).toBeVisible()
    await expect(page.getByRole('button', { name: /Starfall|Campaign|Marigold/i })).toHaveCount(0)
  }
  await button(page, 'Settings').click()
  await expect(page.getByRole('button', { name: /campaign/i })).toHaveCount(0)
})

test('Settings opens the Alien Lab and returns to the same lobby', async ({ page }) => {
  await page.goto('/?map=sunspire')
  await button(page, 'Settings').click()
  await button(page, 'Alien Lab').click()
  await expect(page.getByRole('heading', { name: 'Alien Lab' })).toBeVisible()
  const tag = page.locator('.tag').last()
  await tag.click()
  await expect(tag).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('tab', { name: 'inspect' }).click()
  await expect(page).toHaveURL(/campaign=lab/)
  await button(page, 'Exit').click()
  await expect(page).toHaveURL(/\?map=sunspire$/)
  await expect(button(page, 'Create room')).toBeVisible()
})

test('the Mission Workshop finds a mistake, takes it back and plays the map', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await button(page, 'Settings').click()
  await button(page, 'Missions').click()
  await page.getByRole('button', { name: /Mission Workshop/ }).click()
  await expect(page.getByText('Ready to play')).toBeVisible()
  // A start inside the corner of the cliff leaves everything out of reach.
  await page.getByRole('button', { name: /Player start/ }).click()
  await page.getByLabel('Map. North is up.').click({ position: { x: 11, y: 11 } })
  await expect(page.getByText(/cannot be reached/).first()).toBeVisible()
  await expect(button(page, 'Play')).toBeDisabled()
  await button(page, 'Undo').click()
  await expect(page.getByText('Ready to play')).toBeVisible()
  await button(page, 'Play').click()
  await expect(page.getByText('Clear the camp')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(/The relay is straight north/)).toBeVisible()
  expect(errors).toEqual([])
})

async function playRoom(page: Page, match: Game, url = '/?map=sunspire') {
  const { state } = match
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
      ws.send(updateFrame(state, match.shots.splice(0)))
    })
  })
  await page.goto(url)
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
}

test('touch carriers see their possession time and can pass to restore fire controls', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    const game = new Game({
      map: coast,
      mode: oddballMode,
      players: 4,
      online: true,
      name: 'Fern',
      room: 'CATCH',
      skin: 0,
      level: 1,
    })
    for (const p of game.state.players) p.bot = false
    game.state.players[0].p = pt()
    await playRoom(page, game, '/?mode=oddball')
    const kit = page.getByLabel('Equipment', { exact: true })
    await expect(kit).toContainText(/Oddball\s*1s/, { timeout: 15_000 })
    await expect(button(page, 'Fire')).toHaveCount(0)
    await button(page, 'Pass').tap()
    await expect(button(page, 'Fire')).toBeVisible()
    await expect(kit).toContainText('Pulse Carbine')
    expect(game.state.ball?.carrier).toBe(-1)
  } finally {
    await page.close()
  }
})

async function boardKestrel(page: Page, altitude = 12) {
  const match = new Game({
    map: basin,
    players: 2,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    online: true,
    room: 'FLYER',
  })
  const { state } = match
  const plane = state.vehicles.find((v) => v.kind === 'plane')!
  state.players[0].p = { ...plane.p }
  match.inputs[0].take = true
  match.step(1 / 60)
  plane.p.y = altitude
  match.step(1 / 60)
  await playRoom(page, match)
  const dashboard = page.getByLabel('Vehicle', { exact: true })
  await expect(dashboard).toContainText('Rocket Ready', { timeout: 15_000 })
  return { dashboard, state }
}

test('Kestrel pilots can roll using the keyboard and see the recovery time', async ({ page }) => {
  const { dashboard, state } = await boardKestrel(page, 21)
  await expect(dashboard).toContainText('Q · Roll')
  await page.keyboard.down('a')
  await page.keyboard.press('q')
  await expect(dashboard).toContainText(/Roll · [12]\.\ds/)
  await page.keyboard.up('a')
  expect(state.vehicles[state.players[0].ride].airframe?.rollSide).toBe(-1)
})

test('the Kestrel climbs to 66 m and can descend again', async ({ page }) => {
  const { dashboard } = await boardKestrel(page, 65.9)
  await expect(dashboard).toContainText('Altitude 65 / 66 m')
  await page.keyboard.down('Space')
  await expect(dashboard).toContainText('Altitude 66 / 66 m', { timeout: 12_000 })
  await page.keyboard.up('Space')
  await page.keyboard.down('c')
  await expect(dashboard).toContainText(/Altitude 6[0-5] \/ 66 m/)
  await page.keyboard.up('c')
})

test('a short right click launches one Kestrel rocket and shows the reload', async ({ page }) => {
  const { dashboard, state } = await boardKestrel(page)
  await expect(dashboard).toContainText('Right click · Rocket Ready')
  await page.mouse.click(480, 310, { button: 'right' })
  await expect(dashboard).toContainText(/Rocket\s*2\.\ds/, { timeout: 12_000 })
  expect(state.orbs.map((o) => o.kind)).toEqual(['rocket'])
  expect(state.players[0].zoom).toBe(false)
})

test('touch pilots can launch a Kestrel rocket and see it reloading', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    const { dashboard, state } = await boardKestrel(page)
    const launch = button(page, 'Launch rocket')
    await launch.tap()
    await expect(launch).toBeDisabled({ timeout: 12_000 })
    await expect(dashboard).toContainText(/Rocket\s*2\.\ds/)
    expect(state.orbs.map((o) => o.kind)).toEqual(['rocket'])
    const roll = button(page, 'Barrel roll')
    await roll.tap()
    await expect(roll).toBeDisabled()
    expect(state.vehicles[state.players[0].ride].airframe?.rollCooldown).toBeGreaterThan(0)
  } finally {
    await page.close()
  }
})

test('recovers a dropped Striker with its remaining ammunition and fires one burst', async ({
  page,
}) => {
  const match = new Game({
    map: basin,
    players: 2,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    online: true,
    room: 'BURST',
  })
  const pilot = match.state.players[0]
  pilot.p = pt(0, 0, 9)
  pilot.yaw = 0
  joinPlayer(match.state, 1, 1, 'Ace', pt(0, 0, -12))
  match.state.drops = [
    { id: 1, slot: { kind: 'striker', ammo: 7, reserve: 31 }, p: pt(0, 0.17, 8), v: pt(), age: 1 },
  ]
  await playRoom(page, match)
  const pickup = page.getByRole('button', { name: /Recover Striker Burst Rifle/ })
  await expect(pickup).toContainText('7 loaded · 31 spare', { timeout: 15_000 })
  await pickup.click()
  await expect(page.getByLabel('Equipment')).toContainText('Striker Burst Rifle')
  await expect.poll(() => pilot.swapTime).toBe(0)
  expect(match.state.drops).toHaveLength(0)
  await page.keyboard.press('j')
  await expect.poll(() => pilot.slots[pilot.slot].ammo).toBe(4)
  expect(pilot.slots[pilot.slot].reserve).toBe(31)
})

for (const touch of [false, true]) {
  test(`Comet cycles both powers and releases on swap with ${touch ? 'touch' : 'mouse and keyboard'}`, async ({
    browser,
  }) => {
    const page = await browser.newPage({
      isMobile: touch,
      hasTouch: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 620 },
    })
    try {
      const match = new Game({
        map: basin,
        players: 2,
        mode: 0,
        level: 1,
        skin: 5,
        name: 'Pip',
        online: true,
        room: 'SCOPE',
      })
      const pilot = match.state.players[0]
      const pad = match.state.pads.find((item) => item.kind === 'sniper' && item.p.z > 0)!
      pilot.p = { ...pad.p }
      pilot.yaw = 0
      // The starting pitch from the ledge puts the helmet on the center ray.
      joinPlayer(match.state, 1, 1, 'Ace', pt(pad.p.x, 0, pad.p.z - 44))
      const target = match.state.players[1]
      target.immune = 0
      if (!touch) {
        const settings = readControls({ getItem: () => null })
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          [storageKey, JSON.stringify({ ...settings, lowered: true })],
        )
      }
      await traceVoicePlayback(page)
      await playRoom(page, match)
      const pickup = page.getByRole('button', { name: /Take Comet Sniper/ })
      await expect(pickup).toBeVisible({ timeout: 15_000 })
      if (touch) await pickup.tap()
      else await page.keyboard.press('e')
      await expect(page.getByLabel('Equipment')).toContainText('Comet Sniper')
      const scope = page.getByRole('img', { name: 'Comet Sniper scope' })
      const cycle = () => (touch ? button(page, 'Zoom').tap() : page.keyboard.press('z'))
      await cycle()
      await expect(scope).toHaveCSS('opacity', '1')
      await expect(scope).toContainText(/4×\s*04/)
      await cycle()
      await expect(scope).toContainText(/8×\s*04/)
      await expect(scope).toContainText('44 M')
      if (touch) await button(page, 'Fire').tap()
      else await page.keyboard.press('j')
      await expect(scope).toContainText(/8×\s*03/)
      expect(target.dead).toBeGreaterThan(0)
      await expect(page.getByLabel('Combat medal')).toContainText('Long shot')
      await expect(page.locator('body')).toHaveAttribute('data-speech', /long-shot\.mp3/)
      await cycle()
      await expect(scope).toHaveCount(0)
      if (touch) {
        await cycle()
        await cycle()
        await expect(scope).toContainText('8×')
        await button(page, 'Swap').tap()
      } else {
        await page.mouse.click(480, 310, { button: 'right' })
        await expect(scope).toContainText('4×')
        await page.mouse.click(480, 310, { button: 'right' })
        await expect(scope).toContainText('8×')
        await page.keyboard.press('v')
      }
      await expect(scope).toHaveCount(0)
      await expect.poll(() => pilot.slot === 1 && !pilot.swapTime).toBe(true)
      expect(pilot.zoom).toBe(false)
      await cycle()
      await expect(page.getByRole('img', { name: 'Pip Pistol scope' })).toContainText('1.9×')
    } finally {
      await page.close()
    }
  })
}

test('right-click zoom stays up while firing and switches to the pistol scope', async ({
  page,
}) => {
  await page.goto('/?map=sunspire')
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await button(page, 'Pause').waitFor()
  await page.mouse.move(480, 310)
  const carbine = page.getByRole('img', { name: 'Pulse Carbine scope' })
  const pistol = page.getByRole('img', { name: 'Pip Pistol scope' })
  await page.mouse.down({ button: 'right' })
  await expect(carbine).toHaveCSS('opacity', '1')
  await expect(carbine).toContainText('1.5×24')
  await page.mouse.down()
  await page.mouse.up()
  await expect(carbine).toContainText('1.5×23')
  await page.keyboard.press('v')
  await expect(carbine).toHaveCount(0)
  await expect(pistol).toHaveCSS('opacity', '1')
  await expect(pistol).toContainText('1.9×10')
  await page.mouse.up({ button: 'right' })
  await expect(pistol).toHaveCount(0)
  await page.keyboard.press('z')
  await expect(pistol).toBeVisible()
  await page.keyboard.press('z')
  await expect(pistol).toHaveCount(0)
})

test('Sunspire shows the egg warning, dodge, defeat and hatch from room snapshots', async ({
  page,
}) => {
  const errors = renderingErrors(page)
  const match = new Game({
    map: basin,
    players: 2,
    mode: 0,
    skin: 5,
    name: 'Pip',
    room: 'CHOMP',
    level: 1,
    online: true,
  })
  const { state } = match
  const c = state.chomp!,
    p = state.players[0]
  p.p = pt(-5, 0, 6)
  p.immune = 0
  p.yaw = 0.66
  c.yaw = 3.56
  c.mark = pt(-5.85, 0, 2.4)
  c.flight = 0.13
  let send: () => void
  await page.routeWebSocket('**/arena', (ws) => {
    send = () => ws.send(updateFrame(state, []))
    let joined = false
    ws.onMessage(() => {
      if (joined) return
      joined = true
      ws.send(welcomeFrame(match, 0))
    })
  })
  await page.goto('/?map=sunspire')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const meter = page.getByRole('meter', { name: 'Dinosaur health' })
  await expect(page.getByRole('alert')).toContainText('Egg incoming', { timeout: 15_000 })
  await expect(meter).toHaveAttribute('aria-valuenow', String(chompHealth))
  c.mark = pt(-8, 0, -1)
  c.life = 144
  send!()
  await expect(meter).toHaveAttribute('aria-valuenow', '144')
  await expect(page.getByRole('alert')).toHaveCount(0)
  c.wait = 18
  c.life = c.flight = 0
  send!()
  await expect(page.getByLabel('Major Chomp')).toContainText('Hatches in 18s')
  await expect(meter).toHaveCount(0)
  c.wait = 0
  c.life = chompHealth
  send!()
  await expect(meter).toHaveAttribute('aria-valuenow', String(chompHealth))
  expect(errors).toEqual([])
})

test('shield warnings, recharge and local pilot speech follow damage in a room', async ({
  page,
}) => {
  const errors = renderingErrors(page)
  const match = new Game({
    map: 0,
    players: 2,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    online: true,
    room: 'GUARD',
  })
  const { state } = match
  const p = state.players[0]
  p.immune = 0
  let send!: () => void
  await traceVoicePlayback(page)
  await page.routeWebSocket('**/arena', (ws) => {
    let joined = false
    send = () => ws.send(updateFrame(state, []))
    ws.onMessage(() => {
      if (joined) return
      joined = true
      ws.send(welcomeFrame(match, 0))
    })
  })
  await page.goto('/')
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  const shield = page.getByRole('meter', { name: 'Shield' })
  const speech = page.locator('body')
  await expect(shield).toHaveAttribute('aria-valuenow', '90', { timeout: 15_000 })
  await checkHudPlacement(page)
  const health = page.getByRole('meter', { name: 'Health' })
  await expect(health).toHaveCSS('opacity', '0')
  applyHit(p, 94)
  send()
  await expect(page.getByRole('status')).toHaveText('Shield broken')
  await expect(speech).toHaveAttribute('data-speech', 'pilot-breach.mp3')
  applyHit(p, 36)
  send()
  await expect(page.getByRole('status')).toHaveText('Health critical')
  await expect(shield).toHaveAttribute('aria-valuenow', '0')
  await expect(health).toHaveCSS('opacity', '1')
  await expect(health).toHaveAttribute('aria-valuenow', '20')
  const wait = (seconds: number) => {
    advanceVitals(p, seconds)
    recover(p, seconds)
    send()
  }
  wait(6)
  await expect(page.getByRole('status')).toHaveText('Recharging')
  await expect(shield).toHaveAttribute('aria-valuenow', '45')
  applyHit(p, 20)
  send()
  await expect(shield).toHaveAttribute('aria-valuenow', '25')
  await expect(page.getByRole('status')).toHaveText('Shield low')
  await expect(speech).toHaveAttribute('data-speech', 'pilot-breach.mp3')
  // oxlint-disable-next-line no-restricted-properties -- Cross the real pilot voice cooldown before sending the next frame.
  await page.waitForTimeout(1450)
  wait(7)
  await expect(shield).toHaveAttribute('aria-valuenow', '90')
  await expect(speech).toHaveAttribute('data-speech', 'pilot-breach.mp3pilot-safe.mp3')
  expect(errors).toEqual([])
})

test('arena graphics survive reload and can change mid-match', async ({ page }) => {
  const errors = renderingErrors(page)
  await page.goto('/')
  await button(page, 'Settings').click()
  await expect(button(page, 'Balanced')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Ultra').click()
  await page.reload()
  await button(page, 'Bots').click()
  await button(page, 'Start Match').click()
  await button(page, 'Pause').click()
  await expect(button(page, 'Ultra')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Competitive').click()
  await expect(button(page, 'Resume')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Leave match')).toBeInViewport({ ratio: 1 })
  await button(page, 'Resume').click()
  await expect(button(page, 'Resume')).toBeHidden()
  await page.keyboard.press('Escape')
  await button(page, 'Leave match').click()
  await button(page, 'Settings').click()
  await expect(button(page, 'Competitive')).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

test('personal replay follows room elimination and yields immediately on respawn', async ({
  page,
}) => {
  const errors = renderingErrors(page)
  const match = new Game({
    map: 0,
    players: 2,
    mode: 0,
    level: 1,
    skin: 0,
    name: 'Pip',
    online: true,
    room: 'FRAME',
  })
  let send!: () => void
  await page.routeWebSocket('**/arena', (ws) => {
    let joined = false
    send = () => ws.send(updateFrame(match.state, []))
    ws.onMessage(() => {
      if (joined) return
      joined = true
      ws.send(welcomeFrame(match, 0))
    })
  })
  await page.goto('/?fps')
  await button(page, 'Settings').click()
  const replay = page.getByRole('checkbox', { name: 'Replay my elimination' })
  await expect(replay).not.toBeChecked()
  await replay.check()
  await button(page, 'Done').click()
  await button(page, 'Online').click()
  await button(page, 'Instant room').click()
  await expect(page.locator('.frame-meter')).toContainText('ms max', { timeout: 15_000 })
  const p = match.state.players[0]
  p.dead = 2.7
  p.life = 0
  p.immune = p.shield = 0
  send()
  const clip = page.getByRole('region', { name: 'Elimination replay' })
  await expect(clip).toBeVisible()
  await expect(clip.getByRole('button', { name: /Skip replay/ })).toBeVisible()
  const canvas = page.locator('.elimination canvas')
  const width = await canvas.evaluate((el) => el instanceof HTMLCanvasElement && el.width)
  expect(width).toBeGreaterThan(0)
  expect(width).toBeLessThanOrEqual(768)
  p.dead = 0
  p.life = 60
  p.shield = 90
  send()
  await expect(clip).toBeHidden({ timeout: 1500 })
  await expect(canvas).toHaveJSProperty('width', 0)
  await expect(page.getByRole('meter', { name: 'Shield' })).toHaveAttribute('aria-valuenow', '90')
  expect(errors).toEqual([])
})
