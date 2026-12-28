import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './', // relative paths, so the build works from any folder
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
})
