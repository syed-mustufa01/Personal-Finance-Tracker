import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // React, the router, Zod and the animations are needed on every page. Pages and charts load on demand.
  build: { chunkSizeWarningLimit: 700 },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: {
    port: 5173,
    // The browser sees one origin, as in production, so the session cookies are first-party.
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:4000' },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: './src/test/setup.ts' },
});
