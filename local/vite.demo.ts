import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { host: '127.0.0.1' },
  resolve: {
    alias: {
      '@appdeploy/client': fileURLToPath(
        new URL('./client.ts', import.meta.url),
      ),
    },
  },
  build: { outDir: 'dist-demo' },
});
