import type { ComprometidoResposta, ContaResposta } from '@norte/domain';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

function conta(id: string, apelido: string): ContaResposta {
  return {
    id,
    conexaoId: 'x-solario',
    instituicaoId: 'i-solario',
    instituicao: 'Banco Solário',
    tipo: 'CARTAO',
    apelido,
    saldoCentavos: 0,
    limiteCentavos: null,
    diaFechamento: null,
    diaVencimento: null,
  };
}

const CONTAS: ContaResposta[] = [
  conta('c-timbira', 'Cartão Timbira'),
  conta('c-solario', 'Cartão Solário'),
  conta('c-conta-solario', 'Conta Solário'),
];

const COMPROMETIDO_CAMILA: ComprometidoResposta = {
  dias: 30,
  totalCentavos: 170150,
  faturas: [
    {
      descricao: 'Fatura Cartão Timbira',
      data: '2026-12-27',
      valorCentavos: 96000,
      contaId: 'c-timbira',
    },
  ],
  parcelas: [
    { descricao: 'Notebook 5/10', data: '2026-12-30', valorCentavos: 35000, contaId: 'c-solario' },
    { descricao: 'Geladeira 3/6', data: '2026-12-25', valorCentavos: 18990, contaId: 'c-timbira' },
  ],
  recorrencias: [
    {
      descricao: 'Academia Vigor',
      data: '2027-01-02',
      valorCentavos: 12990,
      contaId: 'c-conta-solario',
    },
  ],
};

function abrir(resposta: () => Response) {
  salvarToken('token');
  return simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /contas': () => responderJson(200, CONTAS),
    'GET /comprometido': resposta,
  });
}

function secao(titulo: string): HTMLElement {
  const elemento = screen.getByRole('heading', { name: titulo }).closest('section');
  if (!elemento) {
    throw new Error(`Seção ${titulo} não encontrada`);
  }
  return elemento;
}

describe('comprometido detalhado', () => {
  it('mostra o total e as três listas com data, valor e apelido da conta', async () => {
    abrir(() => responderJson(200, COMPROMETIDO_CAMILA));
    renderizarRotas('/comprometido');

    expect(await screen.findByText('R$ 1.701,50')).toBeTruthy();
    const faturas = within(secao('Faturas'));
    expect(faturas.getByText('Fatura Cartão Timbira')).toBeTruthy();
    expect(faturas.getByText('R$ 960,00')).toBeTruthy();
    expect(await faturas.findByText('27/12/2026 · Cartão Timbira')).toBeTruthy();

    const parcelas = within(secao('Parcelas futuras'));
    expect(parcelas.getByText('Notebook 5/10')).toBeTruthy();
    expect(parcelas.getByText('30/12/2026 · Cartão Solário')).toBeTruthy();
    expect(parcelas.getByText('2 itens')).toBeTruthy();

    const assinaturas = within(secao('Assinaturas'));
    expect(assinaturas.getByText('02/01/2027 · Conta Solário')).toBeTruthy();
  });

  it('pede a janela escolhida à API', async () => {
    const fetch = abrir(() => responderJson(200, COMPROMETIDO_CAMILA));
    renderizarRotas('/comprometido');
    await screen.findByText('R$ 1.701,50');

    fireEvent.change(screen.getByLabelText('Janela em dias'), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver janela' }));

    await screen.findByText('R$ 1.701,50');
    const urls = fetch.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.includes('/comprometido?dias=60'))).toBe(true);
  });

  it('recusa janela fora de 1 a 90 sem chamar a API', async () => {
    const fetch = abrir(() => responderJson(200, COMPROMETIDO_CAMILA));
    renderizarRotas('/comprometido');
    await screen.findByText('R$ 1.701,50');
    const chamadas = fetch.mock.calls.length;

    fireEvent.change(screen.getByLabelText('Janela em dias'), { target: { value: '91' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver janela' }));

    expect(screen.getByText('Informe um número inteiro de 1 a 90.')).toBeTruthy();
    expect(fetch.mock.calls.length).toBe(chamadas);
  });

  it('erro da API mostra a mensagem', async () => {
    abrir(() =>
      responderJson(400, {
        codigo: 'ENTRADA_INVALIDA',
        mensagem: 'Os dados enviados são inválidos.',
        detalhes: [{ campo: 'dias', mensagem: 'dias deve estar entre 1 e 90.' }],
      }),
    );
    renderizarRotas('/comprometido');

    expect(await screen.findByText('Os dados enviados são inválidos.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
