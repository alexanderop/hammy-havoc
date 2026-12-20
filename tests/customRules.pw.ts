import { test, expect, type Page } from '@playwright/test'
import { roomCode } from './roomCode'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const settings = (page: Page) => button(page, 'Custom game settings')
const select = (page: Page, name: string) => page.getByRole('combobox', { name })

test('No Move follows Hard and shares its selection with custom rules', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Bots').click()
  const higher = button(page, 'Higher difficulty')
  for (const name of ['Medium', 'Hard', 'No Move', 'Easy']) {
    await expect(page.getByText(name, { exact: true }).filter({ visible: true })).toBeVisible()
    if (name !== 'Easy') await higher.click()
  }
  await button(page, 'Lower difficulty').click()
  await settings(page).click()
  await expect(select(page, 'Bot difficulty')).toHaveValue('3')
  await button(page, 'Apply rules').click()
  await button(page, 'Start Match').click()
  await expect(button(page, 'Pause')).toBeVisible({ timeout: 15_000 })
})

test('custom game presets are per mode, cancellable and active against bots', async ({ page }) => {
  await page.goto('/?mode=tdm')
  await button(page, 'Bots').click()
  await settings(page).click()
  await button(page, 'Blitz').click()
  await select(page, 'Bot difficulty').selectOption({ label: 'Hard' })
  await select(page, 'Pilot gravity').selectOption({ label: 'Low' })
  await button(page, 'Apply rules').click()
  await expect(settings(page)).toContainText('1 min · 5 KOs')
  await button(page, 'Capture the Flag').click()
  await settings(page).click()
  await expect(select(page, 'Score limit')).toHaveValue('3')
  await expect(select(page, 'Time limit')).toHaveValue('360')
  await button(page, 'Cancel').click()
  await button(page, 'Team Deathmatch').click()
  await settings(page).click()
  await expect(select(page, 'Bot difficulty')).toHaveValue('2')
  await expect(select(page, 'Pilot gravity')).toHaveValue('true')
  await button(page, 'Standard').click()
  await page.keyboard.press('Escape')
  await button(page, 'Start Match').click()
  const hud = page.getByLabel('Team Deathmatch', { exact: true })
  await expect(hud).toContainText('First to 5', { timeout: 15_000 })
  await expect(hud).toContainText(/1:00|0:5\d/)
})

test('custom game guests see host changes, ready checks reset and both clients play the same rules', async ({
  page,
  browser,
}) => {
  const friend = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await page.goto('/?mode=tdm')
    await settings(page).click()
    await button(page, 'Moon bounce').click()
    await button(page, 'Apply rules').click()
    await button(page, 'Create room').click()
    const code = await roomCode(page)
    await friend.goto(new URL('/?room=' + code, page.url()).href)
    await button(friend, 'Join match').click()
    await button(friend, 'Ready up').tap()
    await settings(friend).tap()
    await expect(select(friend, 'Run speed')).toBeDisabled()
    await expect(select(friend, 'Run speed')).toHaveValue('150')
    await expect(button(friend, 'Apply rules')).toHaveCount(0)
    await settings(page).click()
    await button(page, 'Blitz').click()
    await select(page, 'Score limit').selectOption({ label: '10 KOs' })
    await button(page, 'Apply rules').click()
    await expect(select(friend, 'Score limit')).toHaveValue('10')
    await expect(select(friend, 'Respawn delay')).toHaveValue('1')
    await expect(select(friend, 'Time limit')).toHaveValue('60')
    await button(friend, 'Done').tap()
    await button(friend, 'Ready up').tap()
    await button(page, 'Ready up').click()
    for (const client of [page, friend]) {
      const hud = client.getByLabel('Team Deathmatch', { exact: true })
      await expect(hud).toContainText('First to 10', { timeout: 15_000 })
      await expect(hud).toContainText(/1:00|0:5\d/)
    }
  } finally {
    await friend.close()
  }
})
test('custom game changes Instant room and keeps Quick Play standard', async ({ page }) => {
  await page.goto('/?mode=tdm')
  await settings(page).click()
  await button(page, 'Endurance').click()
  await button(page, 'Apply rules').click()
  const hud = page.getByLabel('Team Deathmatch', { exact: true })
  await button(page, 'Instant room').click()
  await expect(hud).toContainText('First to 75', { timeout: 15_000 })
  await expect(hud).toContainText(/10:00|9:5\d/)
  await button(page, 'Pause').click()
  await button(page, 'Leave match').click()
  await expect(settings(page)).toContainText('10 min · 75 KOs')
  await button(page, 'Quick Play').click()
  await expect(hud).toContainText('First to 25', { timeout: 15_000 })
})
