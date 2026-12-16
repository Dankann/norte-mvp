import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos/index.css';

async function iniciar(): Promise<void> {
  const raiz = document.getElementById('root');
  if (!raiz) {
    throw new Error('Elemento #root não encontrado');
  }
  let extras: ReactNode = null;
  // Um dos três lugares que conhecem o modo (ADR-05), com os roteadores e a tela de login.
  if (import.meta.env.VITE_MODO === 'demo') {
    // Import dinâmico: no modo completo o MSW, os handlers e a carga não entram no build.
    const { iniciarModoDemonstracao } = await import('./mocks/iniciar');
    extras = await iniciarModoDemonstracao();
  }
  createRoot(raiz).render(
    <StrictMode>
      <App extras={extras} />
    </StrictMode>,
  );
}

void iniciar();
