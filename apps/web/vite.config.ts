import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Modo demonstração: site estático servido em qualquer subcaminho, com roteador por hash.
  base: mode === 'demo' ? './' : '/',
  // `public/` guarda só o service worker do MSW, que o modo completo não publica.
  publicDir: mode === 'demo' ? 'public' : false,
  plugins: [react(), tailwindcss()],
  // Bibliotecas em pedaços próprios, para nenhum passar dos 500 kB do aviso do Vite.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'recharts',
              test: /node_modules[\\/](recharts|d3-|victory-vendor|es-toolkit|immer|reselect|@reduxjs|redux)/,
            },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler|@tanstack)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/configurar.ts'],
  },
}));
