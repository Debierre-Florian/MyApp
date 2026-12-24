import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: { __VERSION__: JSON.stringify(process.env.npm_package_version ?? '2') },
  // Chemins relatifs : le même dossier fonctionne sur GitHub Pages et dans les apps.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // fait dans src/main.tsx, sauf dans les apps natives
      manifest: {
        name: 'Larder, le garde-manger qui évite le gaspi',
        short_name: 'Larder',
        description: 'Suivez votre frigo, cuisinez ce que vous avez et repérez les promos.',
        lang: 'fr',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#eef3f0',
        theme_color: '#12352c',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-pleine-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg,png,json}'], maximumFileSizeToCacheInBytes: 3_000_000 },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx,mjs}'], restoreMocks: true },
});
