import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Em desenvolvimento, /api e /socket.io são encaminhados para a API.
const alvoApi = process.env.API_URL ?? 'http://localhost:3333';
const proxy = {
  '/api': { target: alvoApi, changeOrigin: true },
  '/socket.io': { target: alvoApi, ws: true, changeOrigin: true },
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // PWA (RNF): instalável no celular do garçom e no tablet da recepção. O service worker
    // guarda só os arquivos do app; pedidos, contas e o Socket.IO sempre vão à rede.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'favicon-48x48.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'MesaOn — cardápio digital de mesa',
        short_name: 'MesaOn',
        description: 'Pedidos pela mesa, painel de preparo, app do garçom e mapa de mesas.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#b45309',
        background_color: '#ffffff',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/socket\.io\//],
        // O leitor de QR Code (chunk grande, só do garçom) entra no cache quando é usado.
        globIgnores: ['**/esm-*.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/esm-.*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'leitor-qr-code' },
          },
        ],
      },
    }),
  ],
  server: { port: 5173, proxy },
  preview: { port: 5173, host: true, proxy },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/setup.ts'],
  },
});
