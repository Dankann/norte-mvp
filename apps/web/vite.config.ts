import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Modo demonstração: site estático servido em qualquer subcaminho, com roteador por hash.
  base: mode === 'demo' ? './' : '/',
  // `public/` guarda só o service worker do MSW, que o modo completo não publica.
  publicDir: mode === 'demo' ? 'public' : false,
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/configurar.ts'],
  },
}));
