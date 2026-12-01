import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Short id of the commit being built, shown in Settings so you can tell which version a phone is on.
const buildId = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD').toString().trim()
  } catch {
    return 'dev'
  }
})()

// Served from GitHub Pages at https://<user>.github.io/life-app/
export default defineConfig({
  base: '/life-app/',
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    {
      // version.json: the build id of what's live, fetched fresh to spot a newer version.
      name: 'life-version-file',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: buildId }) })
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/lib/pwa.ts, which also checks for updates on resume
      includeAssets: ['icons/life-person.svg', 'icons/life-person-180.png'],
      manifest: {
        id: '/life-app/',
        name: 'Life',
        short_name: 'Life',
        description: 'Tasks, habits, gym, stories and people in one place.',
        theme_color: '#0A0A0C',
        background_color: '#0A0A0C',
        display: 'standalone',
        // Desktop app window: Life draws its own top bar instead of Chrome's.
        display_override: ['window-controls-overlay', 'standalone'],
        start_url: '/life-app/',
        scope: '/life-app/',
        icons: [
          { src: 'icons/life-person-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/life-person-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/life-person.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icons/life-person-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Take over open copies of the app straight away so they reload onto the new version.
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/inter-latin-*.woff2'],
      },
    }),
  ],
})
