import type { Server } from 'node:http'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { attach } from './rooms.ts'
export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'arena',
      configureServer(server) {
        if (server.httpServer) attach(server.httpServer as Server)
      },
      configurePreviewServer(server) {
        attach(server.httpServer as Server)
      },
    },
  ],
})
