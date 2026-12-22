import { test, expect } from '@playwright/test'
import { minimumFps, targetFps } from '../src/performance'
import { maps } from '../src/catalog'
import { frameReport } from './frameReport'
import { readFileSync } from 'node:fs'

// Normal display mode reports the panel's cadence. The regression gate removes
// vsync and waits for GPU completion to measure the game's actual headroom.
const display = process.env['FPS_DISPLAY'] === '1'
test.use({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  launchOptions: {
    args: [
      '--enable-gpu',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      ...(display ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']),
    ],
  },
})

/** Dust Road with 60 wide-awake Nibblers around the player, played from the Mission Workshop. */
const horde = '60 Nibblers'
function hordeMap() {
  const file = new URL('../src/campaign/missions/dust-road/map.txt', import.meta.url)
  const [north, camp] = readFileSync(file, 'utf8').split('== camp')
  const rows = camp.split('\n')
  let left = 60
  const crowd = rows.map((row, y) =>
    y < 2 || y > 8 ? row : row.replaceAll('.', (floor) => (left > 0 && left-- ? 'n' : floor)),
  )
  if (left > 0) throw new Error('The camp has no room for the horde')
  return north + '== camp' + crowd.join('\n')
}

const scenes = [...maps, 'Sunspire 4v4 CTF', 'Splash Club 8 players']
for (const { scene, profile } of [
  ...scenes.map((scene) => ({ scene, profile: 'Competitive' })),
  ...['Balanced', 'Ultra', 'Mobile'].map((profile) => ({
    scene: 'Splash Club 8 players',
    profile,
  })),
  ...['Balanced', 'Mobile'].map((profile) => ({ scene: horde, profile })),
]) {
  const goal = profile === 'Competitive' ? targetFps : minimumFps
  const frameBudget = 1000 / goal
  const title = `${goal} FPS during combat in ${scene} (${profile})`
  test(title, { tag: '@fps' }, async ({ page, browser }) => {
    await page.addInitScript((name) => localStorage.setItem('arenaGraphics', name), profile)
    const ctf = scene === 'Sunspire 4v4 CTF'
    const pool = scene === 'Splash Club 8 players'
    const canvas = page.getByLabel('Arena', { exact: true })
    if (scene === horde) {
      const map = hordeMap()
      await page.addInitScript((text) => localStorage.setItem('hammy.mission.dust-road', text), map)
      await page.goto('/?campaign=workshop&mission=dust-road&fps')
      await page.getByRole('button', { name: 'Play', exact: true }).click()
    } else {
      await page.goto(ctf ? '/?mode=ctf&fps' : pool ? '/?map=splash-club&fps' : '/?fps')
      if (ctf || pool) {
        const more = page.getByRole('button', { name: 'More players' })
        for (let i = 0; i < (ctf ? 2 : 4); i++) await more.click()
        await expect(page.getByLabel('Total players')).toHaveText('8')
      }
      if (maps.includes(scene) && scene !== 'Tidebreak Cove') {
        await page.getByRole('button', { name: 'Tidebreak Cove', exact: true }).click()
        await page.getByRole('button', { name: scene, exact: true }).click()
      }
      await page.getByRole('button', { name: 'Bots', exact: true }).click()
      await page.getByRole('button', { name: 'Start Match', exact: true }).click()
    }
    await expect(page.locator('.frame-meter')).toContainText('ms max', { timeout: 15_000 })
    if (ctf) {
      await expect(page.getByLabel('Capture the Flag')).toBeVisible()
      await page.keyboard.down('w')
      await expect(
        page.getByRole('button', { name: /Drive · Riptide|Pilot · Manta/ }),
      ).toBeVisible()
      await page.keyboard.press('e')
      await page.keyboard.up('w')
      await expect(page.getByLabel('Vehicle', { exact: true })).toBeVisible()
    }
    const info = await canvas.evaluate((node) => {
      if (!(node instanceof HTMLCanvasElement)) throw new TypeError('Expected a canvas')
      const gl = node.getContext('webgl2')
      if (!gl) throw new Error('WebGL 2 is unavailable')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    })
    expect(info, 'The FPS benchmark needs an identifiable hardware GPU').toBeTruthy()
    expect(info, 'Software rendering is not a GPU benchmark').not.toMatch(
      /swiftshader|llvmpipe|softpipe|software|basic render/i,
    )
    // oxlint-disable-next-line no-restricted-properties -- Exclude texture uploads and shader warmup from GPU measurements.
    await page.waitForTimeout(2500)
    const result = await canvas.evaluate(
      async (node, { display, frameBudget }) => {
        if (!(node instanceof HTMLCanvasElement)) throw new TypeError('Expected a canvas')
        const gl = node.getContext('webgl2')
        if (!gl) throw new Error('WebGL 2 is unavailable')
        const pixel = new Uint8Array(4)
        const times: number[] = []
        const slow: string[] = []
        let start = 0
        let rendered = false
        // Three clears before rendering each scene. A paused game or an
        // unrelated animation callback cannot count as a completed frame.
        const clear = gl.clear.bind(gl)
        gl.clear = (mask) => {
          clear(mask)
          rendered = true
        }
        const actions: [number, string, boolean][] = [
          [0, 'KeyW', true],
          [0, 'KeyJ', true],
          [1400, 'KeyZ', true],
          [1500, 'KeyZ', false],
          [2400, 'KeyW', false],
          [2500, 'KeyV', true],
          [2600, 'KeyV', false],
          [3000, 'KeyD', true],
          [3600, 'KeyZ', true],
          [3700, 'KeyZ', false],
          [4500, 'KeyD', false],
          [4600, 'ArrowLeft', true],
          [5000, 'ArrowLeft', false],
        ]
        try {
          while ((times.at(-1) ?? start) - start < 6000) {
            const stamp = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
            if (gl.isContextLost() || document.hidden || !node.isConnected)
              throw new Error('Match interrupted')
            if (times.length > 0 && performance.now() - times.at(-1)! > 1000)
              throw new Error('No game frame for one second')
            if (rendered) {
              // Read only in the uncapped test. Queuing draws without waiting
              // for the GPU can overstate throughput by hundreds of FPS.
              const beforeRead = performance.now()
              if (!display) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
              times.push(display ? stamp : performance.now())
              // Flush warm-up draws before starting the timed input sequence.
              start = times[0]
              const gap = times.length > 1 ? times.at(-1)! - times.at(-2)! : 0
              if (gap > frameBudget)
                slow.push(
                  `t=${Math.round(beforeRead - start)}ms gap=${gap.toFixed(1)}ms readback=${(performance.now() - beforeRead).toFixed(1)}ms`,
                )
              rendered = false
            }
            while (start && actions.length > 0 && actions[0][0] <= performance.now() - start) {
              const [, code, down] = actions.shift()!
              window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
            }
          }
          return { times, slow, pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight] }
        } finally {
          gl.clear = clear
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' }))
        }
      },
      { display, frameBudget },
    )
    const report = frameReport(result.times, goal)
    console.log(
      scene,
      profile,
      browser.version(),
      info,
      result.pixels,
      report,
      result.slow.slice(0, 5),
    )
    if (!display) {
      expect(report.minimumFps, `Slowest ${goal}-frame window`).toBeGreaterThanOrEqual(goal)
      expect(report.p99Ms, '99th percentile frame time').toBeLessThanOrEqual(frameBudget)
      // Keep the original hard 60 FPS floor for individual frames as well.
      expect(report.worstMs, 'Slowest frame').toBeLessThanOrEqual(1000 / minimumFps)
    }
  })
}
