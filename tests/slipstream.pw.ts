import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'
import { race, step, laps } from '../src/race/simulation'
import { defaultCourse } from '../src/race/tracks/registry'
import { powers } from '../src/race/powerDeck'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slot = (page: Page) => page.getByRole('status', { name: 'Race item' })
const readyItem = new RegExp(powers.join('|'))

const reserve = (page: Page) => page.getByRole('status', { name: 'Reserve item' })

async function aimForCentre(page: Page) {
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  const speed = page.getByRole('meter', { name: 'Speed in km/h' })
  await expect
    .poll(async () => Number(await speed.getAttribute('aria-valuenow')), {
      intervals: [50],
      timeout: 10_000,
    })
    .toBeGreaterThanOrEqual(65)
  await page.keyboard.up('d')
}

async function spendPair(page: Page) {
  const next = reserve(page)
  await expect(next).toContainText(readyItem)
  const label = await next.textContent()
  const held = label?.match(readyItem)?.[0]
  if (!held) throw new Error('Empty reserve')
  await page.keyboard.press('e')
  await expect(next).toContainText('—')
  await expect(slot(page)).toContainText(held)
  await page.keyboard.press('e')
  await expect(slot(page)).toContainText('Empty')
}

async function garage(page: Page) {
  await page.goto('/?mode=race')
  await expect(button(page, 'Start race')).toBeEnabled({ timeout: 15_000 })
}
test('choose a driver independently of the car and keep it across events and reloads', async ({
  page,
}) => {
  await page.goto('/?mode=race')
  await page.evaluate(() => localStorage.setItem('raceCharacter', 'retired'))
  await garage(page)
  await expect(button(page, 'Ranger')).toHaveAttribute('aria-pressed', 'true')
  for (const name of ['Hamcrab', 'Crab', 'Zombie Hamcrab', 'Princess Hamcrab']) {
    await button(page, name).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await button(page, 'Vortex').click()
  await button(page, 'Willow Creek').click()
  await expect(button(page, 'Princess Hamcrab')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(button(page, 'Vortex')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Princess Hamcrab')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Start race').click()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await expect(button(page, 'Princess Hamcrab')).toHaveAttribute('aria-pressed', 'true')
})
test('launch from the lobby, switch cars, drive and restart without a built-in weapon', async ({
  page,
}) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('/')
  await button(page, 'Slipstream').click()
  await button(page, 'Vortex').click({ timeout: 15_000 })
  await expect(button(page, 'Vortex')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Start race').click()
  await page.keyboard.down('w')
  await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
  await page.keyboard.up('w')
  const item = await slot(page).textContent()
  if (!item) throw new Error('Empty item slot')
  await page.getByLabel('Aurora Run', { exact: true }).click()
  await page.keyboard.press('Space')
  await expect(slot(page)).toHaveText(item)
  await expect(page.getByText(/^(Pulse|Venting)$/)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.getByText('Item guide', { exact: false }).click()
  await expect(page.getByText('Auto rush', { exact: true })).toBeVisible()
  await page.getByText('Item guide', { exact: false }).click()
  await button(page, 'Restart race').click()
  await expect(page.getByText(/Accelerate on 1/)).toBeVisible()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await button(page, 'Lobby').click()
  await expect(button(page, 'Slipstream')).toBeVisible()
  expect(errors).toEqual([])
})
test('launch on one, hop into the first right and release the charged slide', async ({ page }) => {
  await garage(page)
  await button(page, 'Start race').click()
  await expect(page.getByRole('timer', { name: 'Starting lights' })).toHaveText('1')
  await page.keyboard.down('w')
  await expect(page.getByText('Perfect start')).toBeVisible()
  await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
  const drift = page.getByRole('meter', { name: 'Drift charge' })
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await expect(drift).toBeVisible()
  await page.keyboard.up('d')
  await expect(drift).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.up('Shift')
  await expect(drift).toBeHidden()
  await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
    'aria-valuetext',
    /boosted/,
  )
})
test('driving the centre line collects coins and the stacked pair without pressing Item', async ({
  page,
}) => {
  await garage(page)
  await button(page, 'Start race').click()
  await aimForCentre(page)
  const coins = page.getByRole('meter', { name: 'Coins' })
  await expect(coins).toHaveAttribute('aria-valuenow', '3')
  await spendPair(page)
  await button(page, 'Race menu').click()
  await button(page, 'Restart race').click()
  await expect(coins).toHaveAttribute('aria-valuenow', '0')
  await expect(reserve(page)).toContainText('—')
})
test('two people can share a grid, transfer hosting and race together', async ({
  page,
  context,
}) => {
  const friend = await context.newPage()
  await garage(page)
  await button(page, 'Host').click()
  await button(page, 'Create room').click()
  const code = await roomCode(page)
  await garage(friend)
  await button(friend, 'Manta').click()
  await button(friend, 'Join').click()
  await friend.getByLabel('Room code').fill(code)
  await button(friend, 'Join room').click()
  await expect(friend.getByText('2 of 8 players')).toBeVisible()
  await expect(page.getByText('2 of 8 players')).toBeVisible()
  await button(page, 'Leave party').click()
  await expect(button(friend, 'Lock room')).toBeEnabled()
  await expect(friend.getByRole('log')).toContainText('left the room')
  await button(page, 'Join').click()
  await page.getByLabel('Room code').fill(code)
  await button(page, 'Join room').click()
  await expect(page.getByText('2 of 8 players')).toBeVisible()
  await button(friend, 'Ready up').click()
  await button(page, 'Ready up').click()
  for (const client of [friend, page]) {
    await expect(button(client, 'Race menu')).toBeVisible()
  }
  await friend.keyboard.down('w')
  await aimForCentre(page)
  // Keep the key down across the draw. Only the next press may spend the item.
  await page.keyboard.down('e')
  await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
  await expect(slot(friend)).toContainText(readyItem, { timeout: 10_000 })
  await page.keyboard.up('e')
  await spendPair(page)
  await expect(slot(friend)).toContainText(readyItem)
  await friend.close()
  await button(page, 'Race menu').click()
  await expect(page.getByRole('heading', { name: 'Race in progress' })).toBeVisible()
  await button(page, 'Return to garage').click()
  await expect(button(page, 'Join room')).toBeVisible()
})

test.describe('phone controls', () => {
  test.use({ hasTouch: true, viewport: { width: 393, height: 852 } })
  test('gas stays engaged while the player uses another control', async ({ page }) => {
    await garage(page)
    await button(page, 'Crab').tap()
    await expect(button(page, 'Crab')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Start race').tap()
    const gas = button(page, 'Automatic gas')
    await gas.tap()
    const rear = button(page, 'Rear')
    await expect(rear).toBeVisible()
    await rear.tap()
    await expect(button(page, 'Fire')).toHaveCount(0)
    await expect(gas).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
      'aria-valuenow',
      /^[1-9]/,
      { timeout: 10_000 },
    )
    await expect(slot(page)).toContainText(readyItem, { timeout: 10_000 })
    await button(page, 'Item').tap()
    await expect(slot(page)).toContainText('Empty')
    await expect(gas).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Race menu').tap()
    await button(page, 'Resume').tap()
    await expect(gas).toHaveAttribute('aria-pressed', 'false')
  })
})

test('switch circuits without borrowing an Aurora record and reset a solo cup', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('slipstreamBest', '110'))
  await garage(page)
  await expect(page.getByText(/Personal best/)).toBeVisible()
  for (const name of ['Willow Creek', 'Inferno Foundry', 'Sunflower Speedway']) {
    await button(page, name).click()
    await expect(page.getByLabel(name, { exact: true })).toBeVisible()
    await expect(page.getByText(/Personal best/)).toHaveCount(0)
  }
  await page.getByRole('button', { name: /Grand Prix/ }).click()
  await button(page, 'Start Grand Prix').click()
  await button(page, 'Race menu').click()
  await button(page, 'Restart cup').click()
  await expect(page.getByRole('timer', { name: 'Starting lights' })).toBeVisible()
  await button(page, 'Race menu').click()
  await button(page, 'Return to garage').click()
  await button(page, 'Aurora Run').click()
  await expect(page.getByText(/Personal best/)).toBeVisible()
})
test('guests inherit the cup and keep it when the host leaves', async ({ page, context }) => {
  const friend = await context.newPage()
  await page.goto('/?mode=race&track=golden-paw')
  await button(page, 'Zombie Hamcrab').click()
  await button(page, 'Host').click()
  await button(page, 'Create room').click()
  const code = await roomCode(page)
  await garage(friend)
  await button(friend, 'Princess Hamcrab').click()
  await button(friend, 'Join').click()
  await friend.getByLabel('Room code').fill(code)
  await button(friend, 'Join room').click()
  await expect(friend.getByLabel('Vote for a race')).toHaveValue('0')
  const hostRow = friend
    .getByRole('group')
    .filter({ has: friend.getByRole('img', { name: 'Host' }) })
  await expect(hostRow.getByRole('img', { name: 'Zombie Hamcrab' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Princess Hamcrab' })).toBeVisible()
  await button(page, 'Leave party').click()
  await expect(hostRow.getByRole('img', { name: 'Princess Hamcrab' })).toBeVisible()
  await button(friend, 'Ready up').click()
  await expect(friend.getByLabel('Sunflower Speedway', { exact: true })).toBeVisible({
    timeout: 10_000,
  })
  await expect(button(friend, 'Race menu')).toBeVisible()
  await friend.close()
})

test('friends use a Slipstream invite, chat, vote and cancel the start on a phone', async ({
  page,
  browser,
  context,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await garage(page)
    await button(page, 'Host').click()
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await context.grantPermissions(['clipboard-write', 'clipboard-read'])
    await button(page, 'Copy invite link').click()
    const url = await page.evaluate(() => navigator.clipboard.readText())
    expect(new URL(url).searchParams.get('mode')).toBe('race')
    await button(page, 'Lock room').click()
    await expect(button(page, 'Unlock room')).toBeEnabled()
    await friend.goto(url)
    await expect(friend.getByLabel('Room code')).toHaveValue(code)
    await button(friend, 'Join room').tap()
    await expect(friend.getByRole('alert')).toContainText('Room locked')
    await button(page, 'Unlock room').click()
    await expect(button(page, 'Lock room')).toBeEnabled()
    await button(friend, 'Join room').tap()
    await expect(page.getByText('2 of 8 players')).toBeVisible()
    const chat = friend.getByRole('textbox', { name: 'Chat message', exact: true })
    await chat.fill('Willow Creek? <b>Yes!</b>')
    await chat.press('Enter')
    await expect(page.getByRole('log')).toContainText('Willow Creek? <b>Yes!</b>')
    await button(page, 'Hide chat').click()
    await expect(page.getByRole('log')).toBeHidden()
    await button(page, 'Show chat').click()
    await page.getByRole('textbox', { name: 'Chat message', exact: true }).fill('Let’s race! 🏁')
    await button(page, 'Send message').click()
    await expect(friend.getByRole('log')).toContainText('Let’s race! 🏁')
    for (const client of [friend, page]) {
      await client.getByLabel('Vote for a race').selectOption({ label: 'Willow Creek' })
      await button(client, 'Ready up').click()
    }
    await expect(page.getByRole('status')).toContainText('Starting in')
    await button(friend, 'Cancel ready').tap()
    await expect(page.getByRole('status')).toContainText('Everyone must be ready')
    await button(friend, 'Ready up').tap()
    for (const client of [page, friend]) {
      await expect(button(client, 'Race menu')).toBeVisible({ timeout: 15_000 })
      await expect(client.getByLabel('Willow Creek', { exact: true })).toBeVisible()
      await expect(client.getByRole('log')).toHaveCount(0)
    }
  } finally {
    await friend.close()
  }
})

test('a driver reconnects to a locked lobby and keeps control after another drop on track', async ({
  page,
}) => {
  let connections = 0
  let disconnect: (() => Promise<void>) | undefined
  await page.routeWebSocket('**/race', (client) => {
    const server = client.connectToServer()
    connections++
    disconnect = async () => {
      await server.close()
      await client.close()
    }
  })
  await garage(page)
  await button(page, 'Princess Hamcrab').click()
  await button(page, 'Host').click()
  await button(page, 'Create room').click()
  const code = await roomCode(page)
  await button(page, 'Lock room').click()
  await expect(button(page, 'Unlock room')).toBeEnabled()
  await page.getByRole('textbox', { name: 'Chat message', exact: true }).fill('See you on track!')
  await button(page, 'Send message').click()
  await expect(page.getByRole('log')).toContainText('See you on track!')
  if (!disconnect) throw new Error('Missing race connection')
  await disconnect()
  await expect.poll(() => connections).toBe(2)
  await expect(page.getByRole('log')).toContainText('left the room')
  await expect(page.getByRole('log')).toContainText('See you on track!')
  expect(await roomCode(page)).toBe(code)
  await expect(button(page, 'Unlock room')).toBeEnabled()
  await expect(page.getByRole('img', { name: 'Princess Hamcrab' })).toBeVisible()
  await button(page, 'Ready up').click()
  await expect(button(page, 'Race menu')).toBeVisible({ timeout: 10_000 })
  await disconnect()
  await expect.poll(() => connections).toBe(3)
  await expect(page.getByText(/Reconnecting/)).toHaveCount(0)
  await page.keyboard.down('w')
  await expect(page.getByRole('meter', { name: 'Speed in km/h' })).toHaveAttribute(
    'aria-valuenow',
    /^[1-9]/,
    { timeout: 10_000 },
  )
  await page.keyboard.up('w')
})

test('only saves a personal best when the returning driver crossed the line', async ({ page }) => {
  let replacement = true
  await page.routeWebSocket('**/race', (client) => {
    let joined = false
    client.onMessage(() => {
      if (joined) return
      joined = true
      const state = race()
      state.time = 100
      const driver = state.drivers[0]
      Object.assign(driver, {
        bot: replacement,
        d: defaultCourse.length * laps - 0.1,
        x: 0,
        speed: 45,
        lapTimes: [33, 33],
        lastLap: 66,
      })
      step(state, [])
      driver.bot = false
      client.send(
        '!' +
          JSON.stringify({ kind: 'seat', room: 'ABCDE', id: 0, round: 1, ticket: 'a'.repeat(48) }),
      )
      client.send(JSON.stringify({ room: 'ABCDE', host: 0, id: 0, started: true, state }))
    })
  })
  await garage(page)
  await button(page, 'Host').click()
  for (const bot of [true, false]) {
    replacement = bot
    await button(page, 'Create room').click()
    await expect(button(page, 'Leave party')).toBeVisible()
    const saved = await page.evaluate(() => localStorage.getItem('slipstreamBest'))
    if (bot) {
      expect(saved).toBeNull()
      await expect(page.getByText('Bot finish', { exact: true })).toBeVisible()
    } else {
      expect(Number(saved)).toBeCloseTo(100, 1)
      await expect(page.getByText('New personal best', { exact: true })).toBeVisible()
    }
    await button(page, 'Leave party').click()
  }
})
