import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE_PATH || './';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'],
      manifest: {
        name: 'તુલસી ઓટો એન્ડ પાર્ટ - Tulsi Auto ERP',
        short_name: 'Tulsi Auto ERP',
        description: 'રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સનો સંપૂર્ણ હિસાબ',
        lang: 'gu',
        dir: 'ltr',
        id: base === './' ? '/tulsi-auto-workshop-erp/' : base,
        start_url: base === './' ? './' : base,
        scope: base === './' ? './' : base,
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#111827',
        theme_color: '#111827',
        categories: ['business', 'finance', 'productivity'],
        icons: [
          {
            src: `${base === './' ? './' : base}icons/icon-192.png`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${base === './' ? './' : base}icons/icon-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${base === './' ? './' : base}icons/icon-maskable-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cacheId: 'tulsi-auto-erp-v2',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: `${base === './' ? '' : base}index.html`,
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tulsi-auto-google-fonts-css',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tulsi-auto-google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules/recharts')) return 'charts';
          if (id.includes('node_modules/xlsx')) return 'excel';
          if (id.includes('node_modules/html5-qrcode')) return 'scanner';
          if (id.includes('node_modules/jsbarcode')) return 'barcode';
          if (id.includes('node_modules/lucide-react')) return 'icons';
        },
      },
    },
  },
});
