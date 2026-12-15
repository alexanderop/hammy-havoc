import { expect, type Page } from '@playwright/test'

export async function roomCode(page: Page, timeout = 15_000) {
  const pattern = /Room ([A-Z0-9]{5})/
  const room = page.getByRole('button', { name: pattern })
  await expect(room).toBeVisible({ timeout })
  const label = await room.textContent()
  const code = label?.match(pattern)?.[1]
  if (!code) throw new Error('Missing room code')
  return code
}
