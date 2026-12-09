import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep plain `npm run dev` aligned with the local launch scripts. Override this
// when FastAPI is started on another port.
const apiTarget = process.env.FINPILOT_API_PROXY_TARGET || 'http://127.0.0.1:8001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
