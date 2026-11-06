import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Em desenvolvimento, /api e /socket.io são encaminhados para a API.
const alvoApi = process.env.API_URL ?? 'http://localhost:3333';
const proxy = {
  '/api': { target: alvoApi, changeOrigin: true },
  '/socket.io': { target: alvoApi, ws: true, changeOrigin: true },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy },
  preview: { port: 5173, host: true, proxy },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/setup.ts'],
  },
});
