import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  main: { build: { minify: mode === 'release' ? 'esbuild' : false } },
  preload: { build: { minify: mode === 'release' ? 'esbuild' : false } },
  renderer: {
    build: { minify: mode === 'release' ? 'esbuild' : false },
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
