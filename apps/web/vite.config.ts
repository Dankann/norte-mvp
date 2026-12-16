import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Modo demonstração: site estático servido em qualquer subcaminho, com roteador por hash.
  base: mode === 'demo' ? './' : '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/configurar.ts'],
  },
}));
