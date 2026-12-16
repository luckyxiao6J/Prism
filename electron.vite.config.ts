import { defineConfig } from 'electron-vite'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  main: { build: { minify: mode === 'release' ? 'esbuild' : false } },
  preload: { build: {
    minify: mode === 'release' ? 'esbuild' : false,
    rollupOptions: { input: { index: resolve('src/preload/index.ts'), 'desktop-lyrics': resolve('src/preload/desktop-lyrics.ts') } }
  } },
  renderer: {
    build: {
      minify: mode === 'release' ? 'esbuild' : false,
      rollupOptions: { input: { index: resolve('src/renderer/index.html'), 'desktop-lyrics': resolve('src/renderer/desktop-lyrics.html') } }
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'development-refresh-csp',
        apply: 'serve',
        transformIndexHtml: {
          order: 'pre',
          // React Fast Refresh injects an inline bootstrap during development.
          handler: (html) => html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
        }
      }
    ],
    server: { host: '127.0.0.1' }
  }
}))
