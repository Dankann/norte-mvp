import type { AlertaResposta, Paginado } from '@norte/domain';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { salvarToken } from '../../api/sessao';
import { ME_CAMILA, renderizarRotas, responderJson, simularApi } from '../../testes/apoio';

const ALERTA_FATURA: AlertaResposta = {
  id: 'a-fatura',
  tipo: 'FATURA',
  chave: 'FATURA:f-solario',
  mensagem: 'A fatura do Cartão Solário está em R$ 1.840,00, acima do seu livre para gastar.',
  lido: false,
  criadoEm: '2026-12-15T12:00:00.000Z',
};

const ALERTA_ENVELOPE: AlertaResposta = {
  id: 'a-envelope',
  tipo: 'ENVELOPE',
  chave: 'ENVELOPE:e-alimentacao:2026-12:70',
  mensagem: 'Você usou 70% do envelope de Alimentação em dezembro de 2026.',
  lido: true,
  criadoEm: '2026-12-14T12:00:00.000Z',
};

function pagina(itens: AlertaResposta[]): Paginado<AlertaResposta> {
  return { itens, pagina: 1, tamanho: 20, total: itens.length };
}

function abrir(respostas: Record<string, () => Response>) {
  salvarToken('token');
  const fetch = simularApi({ 'GET /me': () => responderJson(200, ME_CAMILA), ...respostas });
  renderizarRotas('/alertas');
  return fetch;
}

function itemDoAlerta(mensagem: string): HTMLElement {
  const item = screen.getByText(mensagem).closest('li');
  if (!item) {
    throw new Error('Alerta não encontrado');
  }
  return item;
}

describe('central de alertas', () => {
  it('lista tipo, mensagem, data e o marcador de não lido', async () => {
    abrir({ 'GET /alertas': () => responderJson(200, pagina([ALERTA_FATURA, ALERTA_ENVELOPE])) });

    await screen.findByText(ALERTA_FATURA.mensagem);
    const naoLido = within(itemDoAlerta(ALERTA_FATURA.mensagem));
    expect(naoLido.getByText('Fatura')).toBeTruthy();
    expect(naoLido.getByText('Não lido')).toBeTruthy();
    expect(naoLido.getByText('15/12/2026')).toBeTruthy();
    expect(naoLido.getByRole('button', { name: 'Marcar como lido' })).toBeTruthy();

    const lido = within(itemDoAlerta(ALERTA_ENVELOPE.mensagem));
    expect(lido.getByText('Envelope')).toBeTruthy();
    expect(lido.getByText('Lido')).toBeTruthy();
    expect(lido.getByRole('button', { name: 'Marcar como não lido' })).toBeTruthy();
  });

  it('marca um alerta como lido pela API', async () => {
    const fetch = abrir({
      'GET /alertas': () => responderJson(200, pagina([ALERTA_FATURA])),
      'PATCH /alertas/a-fatura': () => responderJson(200, { ...ALERTA_FATURA, lido: true }),
    });
    await screen.findByText(ALERTA_FATURA.mensagem);

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como lido' }));

    await waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true),
    );
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(String(patch?.[0])).toContain('/alertas/a-fatura');
    expect(patch?.[1]?.body).toBe(JSON.stringify({ lido: true }));
  });

  it('sem alertas mostra o estado vazio', async () => {
    abrir({ 'GET /alertas': () => responderJson(200, pagina([])) });

    expect(await screen.findByText('Nenhum alerta por enquanto')).toBeTruthy();
  });

  it('erro da API mostra a mensagem', async () => {
    abrir({
      'GET /alertas': () =>
        responderJson(500, {
          codigo: 'ERRO_INTERNO',
          mensagem: 'Erro interno. Tente novamente mais tarde.',
          detalhes: [],
        }),
    });

    expect(await screen.findByText('Erro interno. Tente novamente mais tarde.')).toBeTruthy();
  });
});
