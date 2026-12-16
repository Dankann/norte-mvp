import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos/index.css';

async function iniciar(): Promise<void> {
  const raiz = document.getElementById('root');
  if (!raiz) {
    throw new Error('Elemento #root não encontrado');
  }
  // Um dos três lugares que conhecem o modo (ADR-05), com os roteadores e a tela de login.
  if (import.meta.env.VITE_MODO === 'demo') {
    // Import dinâmico: no modo completo o MSW e a carga não entram no build.
    const { iniciarModoDemonstracao } = await import('./mocks/iniciar');
    await iniciarModoDemonstracao();
  }
  createRoot(raiz).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void iniciar();
