import { playwright } from '@vitest/browser-playwright'
import vue from '@vitejs/plugin-vue'
import type { TestUserConfig } from 'vitest/node'

// The app's Vite config opens multiplayer sockets. Component tests only need Vue.
export default {
  test: {
    allowOnly: false,
    retry: 0,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['**/*.{test,spec}.ts'],
          exclude: ['**/*.browser.{test,spec}.ts', '**/node_modules/**', '**/dist/**'],
        },
      },
      {
        extends: true,
        plugins: [vue()],
        test: {
          name: 'browser',
          include: ['**/*.browser.{test,spec}.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
} satisfies { test: TestUserConfig }
