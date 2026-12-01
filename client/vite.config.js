import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // В режиме разработки запросы к API проксируются на Express-сервер
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'node',
  },
});
