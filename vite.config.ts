import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { routerosGateway } from './server/routerosGateway'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), routerosGateway(loadEnv(mode, process.cwd(), 'ROUTEROS_'))],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
}))
