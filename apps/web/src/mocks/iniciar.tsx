import type { ReactNode } from 'react';
import { ControleDemonstracao } from './ControleDemonstracao';
import { Demonstracao } from './demonstracao';
import { criarHandlers } from './handlers';

/**
 * Ponto único de entrada do modo demonstração, chamado por `main.tsx` antes da primeira tela.
 * Registra o service worker do MSW ao lado do `index.html`, com `base` relativo, para o site
 * funcionar em qualquer subcaminho, e só devolve depois de o worker estar pronto. Devolve o botão
 * de reinício, que `main.tsx` monta junto da aplicação.
 */
export async function iniciarModoDemonstracao(): Promise<ReactNode> {
  const { setupWorker } = await import('msw/browser');
  const demo = new Demonstracao();
  const worker = setupWorker(...criarHandlers(demo));
  await worker.start({
    serviceWorker: {
      url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
      options: { scope: import.meta.env.BASE_URL },
    },
    quiet: true,
    // Fonte, scripts e o próprio Vite seguem para o servidor; pedido para a API não tem handler
    // sem resposta, porque o último handler responde 404.
    onUnhandledFrame: 'bypass',
  });
  return <ControleDemonstracao reiniciar={() => demo.reiniciar()} />;
}
