import { expect, test } from '@playwright/test'

test('the lobby opens a shareable trailer without preloading the movie', async ({
  page,
  context,
}) => {
  const movies: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/reveal.mp4')) movies.push(request.url())
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Watch trailer' }).click()
  await expect(page.getByRole('heading', { name: 'Multiplayer Reveal' })).toBeVisible()
  const url = page.url()
  expect(new URL(url).pathname).toBe('/trailer/')
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url)
  expect(movies).toHaveLength(0)
  await page.getByRole('button', { name: 'Watch trailer' }).click()
  const video = page.locator('video')
  await expect(video).toHaveJSProperty('paused', false)
  await expect(video).toHaveJSProperty('duration', 102)
  await video.evaluate((v: HTMLVideoElement) => {
    v.textTracks[0].mode = 'showing'
    v.currentTime = 45.7
  })
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.textTracks[0].cues?.length))
    .toBe(35)
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(46)
  await video.evaluate((v: HTMLVideoElement) => {
    v.currentTime = v.duration - 0.3
  })
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible()
  await page.getByRole('link', { name: 'Play now' }).click()
  await expect(page.getByRole('link', { name: 'Watch trailer' })).toBeVisible()
})

test('the trailer supports partial downloads and seeking from the end', async ({ request }) => {
  const movie = '/trailer/reveal.mp4'
  const head = await request.head(movie)
  expect(head.headers()['content-type']).toBe('video/mp4')
  const size = Number(head.headers()['content-length'])
  const end = await request.get(movie, { headers: { Range: 'bytes=-128' } })
  expect(end.status()).toBe(206)
  expect(end.headers()['content-range']).toBe(`bytes ${size - 128}-${size - 1}/${size}`)
  expect(await end.body()).toHaveLength(128)
  const beyond = await request.get(movie, { headers: { Range: `bytes=${size}-` } })
  expect(beyond.status()).toBe(416)
})
