import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'maskable-icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        id: '/',
        name: 'Spark & Grow — Joyful Planner',
        short_name: 'Spark & Grow',
        description:
          'Plan daily activities, weekly tasks, goals, celebrate wins, and grow together with your spouse with real push reminders.',
        theme_color: '#6366F1',
        background_color: '#FAF7FF',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        categories: ['lifestyle', 'productivity'],
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'Today',
            short_name: 'Today',
            description: 'Open today’s activities & tasks',
            url: '/?tab=today',
            icons: [{ src: '/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Us · Couple Space',
            short_name: 'Us',
            description: 'Daily quiz, topics, planner & love notes',
            url: '/?tab=us',
            icons: [{ src: '/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
})
