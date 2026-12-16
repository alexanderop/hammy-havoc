import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { attach } from './rooms.ts'
export default defineConfig({
  build: { rolldownOptions: { input: ['index.html', 'trailer/index.html'] } },
  plugins: [
    vue(),
    {
      name: 'arena',
      configureServer(server) {
        if (server.httpServer) attach(server.httpServer)
      },
      configurePreviewServer(server) {
        attach(server.httpServer)
      },
    },
  ],
})
