import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.ALUN_API_TARGET || 'http://127.0.0.1:8787';
const wsTarget = apiTarget.replace(/^http/, 'ws');

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    watch: {
      ignored: ['**/release/**', '**/dist-electron/**', '**/android/**'],
    },
    proxy: {
      '/sync': {
        target: wsTarget,
        ws: true,
        changeOrigin: true,
      },
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'node',
  },
});
