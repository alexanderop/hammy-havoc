import { test, expect } from '@playwright/test'
import { frameBudget, minimumFps, targetFps } from '../src/performance'
import { course, sectorLength } from '../src/escape'
import { maps } from '../src/catalog'
import { frameReport } from './frameReport'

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

for (const scene of [...maps, 'Starfall', 'Shuttle', 'Sunspire 4v4 CTF']) {
  test(`${targetFps} FPS during combat in ${scene}`, async ({ page, browser }) => {
    const ctf = scene === 'Sunspire 4v4 CTF'
    const flight = scene === 'Shuttle'
    const canvas = page.getByLabel(flight ? 'Shuttle flight' : 'Arena', { exact: true })
    await page.goto(flight ? '/?escape&fps' : ctf ? '/?mode=ctf&fps' : '/?fps')
    if (ctf) {
      await page.getByRole('button', { name: 'More players' }).click()
      await page.getByRole('button', { name: 'More players' }).click()
    }
    if (maps.includes(scene) && scene !== 'Tidebreak Cove') {
      await page.getByRole('button', { name: 'Tidebreak Cove', exact: true }).click()
      await page.getByRole('button', { name: scene, exact: true }).click()
    }
    const start = flight ? 'Launch shuttle' : scene === 'Starfall' ? 'Campaign' : 'Start Match'
    await page.getByRole('button', { name: start, exact: true }).click()
    if (scene === 'Starfall') await page.getByRole('button', { name: 'Skip intro' }).click()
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
    // Let textures, the initial transmission and shader compilation settle.
    await page.waitForTimeout(2500)
    const result = await canvas.evaluate(
      async (node, { display, flight, course, sectorLength, frameBudget }) => {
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
        const progress = document.querySelector<HTMLElement>('.flight .progress i')
        let previousGate = -1
        const actions: [number, string, boolean][] = flight
          ? [[0, 'KeyF', true]]
          : [
              [0, 'KeyW', true],
              [0, 'KeyF', true],
              [1400, 'KeyZ', true],
              [1500, 'KeyZ', false],
              [2400, 'KeyW', false],
              [2500, 'KeyQ', true],
              [2600, 'KeyQ', false],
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
            // Steer the shuttle through the rings using the visible progress bar.
            if (progress) {
              const distance = (Number.parseFloat(progress.style.width) * 3 * sectorLength) / 100
              const gate = course.find((g) => g.at > distance)
              if (gate && previousGate !== gate.at) {
                previousGate = gate.at
                node.dispatchEvent(
                  new PointerEvent('pointermove', {
                    pointerType: 'mouse',
                    clientX: innerWidth * (0.5 + gate.x / 22),
                    clientY: innerHeight * (0.5 - gate.y / 12),
                  }),
                )
              }
            }
            while (start && actions.length > 0 && actions[0][0] <= performance.now() - start) {
              const [, code, down] = actions.shift()!
              window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
            }
          }
          return { times, slow, pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight] }
        } finally {
          gl.clear = clear
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }))
        }
      },
      { display, flight, course, sectorLength, frameBudget },
    )
    const report = frameReport(result.times)
    console.log(scene, browser.version(), info, result.pixels, report, result.slow.slice(0, 5))
    if (!display) {
      expect(report.minimumFps, `Slowest ${targetFps}-frame window`).toBeGreaterThanOrEqual(
        targetFps,
      )
      expect(report.p99Ms, '99th percentile frame time').toBeLessThanOrEqual(frameBudget)
      // Keep the original hard 60 FPS floor for individual frames as well.
      expect(report.worstMs, 'Slowest frame').toBeLessThanOrEqual(1000 / minimumFps)
    }
  })
}
