import { defineConfig } from '@playwright/test'
const multiplayerOrigin = process.env['MULTIPLAYER_ORIGIN']
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.pw.ts',
  timeout: 45_000,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  use: {
    ...(process.env['PLAYWRIGHT_CHANNEL'] === 'chrome' && { channel: 'chrome' }),
    baseURL: multiplayerOrigin ?? 'http://127.0.0.1:3912',
    viewport: { width: 960, height: 620 },
    launchOptions: {
      args:
        process.platform === 'darwin'
          ? ['--enable-gpu', '--use-angle=metal']
          : ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: multiplayerOrigin ? [] : { command: 'pnpm start', port: 3912, env: { PORT: '3912' } },
})
