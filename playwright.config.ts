import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.pw.ts',
  timeout: 45_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3912',
    viewport: { width: 960, height: 620 },
    launchOptions: {
      args:
        process.platform === 'darwin'
          ? ['--enable-gpu', '--use-angle=metal']
          : ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: { command: 'pnpm start', port: 3912, env: { PORT: '3912' } },
})
