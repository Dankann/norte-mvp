import { useSyncExternalStore } from 'react';

const CHAVE_TOKEN = 'norte.token';

type Ouvinte = () => void;
const ouvintes = new Set<Ouvinte>();

function avisarOuvintes(): void {
  for (const ouvinte of ouvintes) {
    ouvinte();
  }
}

export function obterToken(): string | null {
  return sessionStorage.getItem(CHAVE_TOKEN);
}

export function salvarToken(token: string): void {
  sessionStorage.setItem(CHAVE_TOKEN, token);
  avisarOuvintes();
}

export function apagarToken(): void {
  if (obterToken() === null) {
    return;
  }
  sessionStorage.removeItem(CHAVE_TOKEN);
  avisarOuvintes();
}

export function assinarSessao(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** O token atual, que muda quando alguém entra, sai ou recebe 401. */
export function useToken(): string | null {
  return useSyncExternalStore(assinarSessao, obterToken);
}
