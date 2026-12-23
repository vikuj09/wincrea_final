import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  server: {
    host: '0.0.0.0',
    port: 5173,

    allowedHosts: [
      'anime-quilt-striking-spending.trycloudflare.com',
    ],

    proxy: {
      '/api': {
        target: process.env.VITE_API_URL === 'http://127.0.0.1:5056/api'
          ? 'http://127.0.0.1:5056'
          : 'http://localhost:5055',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
