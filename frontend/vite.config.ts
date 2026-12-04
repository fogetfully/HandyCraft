import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: env.BACKEND_URL || env.BACKEND_PORT || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
