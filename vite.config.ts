import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site has two pages: the landing page at / and the app at /app/. The preview is one page that works from any folder.
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview'
  return {
    base: preview ? './' : '/',
    publicDir: preview ? false : 'public',
    build: { rolldownOptions: { input: preview ? ['index.html'] : ['index.html', 'app/index.html'] } },
    plugins: [react()],
    server: { proxy: { '/api': 'http://localhost:3001' } },
  }
})
