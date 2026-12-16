import type { ResumoResposta } from '@norte/domain';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

const RESUMO_COMPLETO_CAMILA: ResumoResposta = {
  saldoConsolidadoCentavos: 3625000,
  porInstituicao: [
    { instituicaoId: 'i-solario', nome: 'Banco Solário', saldoCentavos: 1030000 },
    { instituicaoId: 'i-timbira', nome: 'Banco Timbira', saldoCentavos: 65000 },
    { instituicaoId: 'i-cumeeira', nome: 'Corretora Cumeeira', saldoCentavos: 2530000 },
  ],
  porTipo: [
    { tipo: 'CORRENTE', saldoCentavos: 295000 },
    { tipo: 'POUPANCA', saldoCentavos: 800000 },
    { tipo: 'INVESTIMENTO', saldoCentavos: 2530000 },
  ],
  cartoes: [
    {
      contaId: 'c-cartao-solario',
      apelido: 'Cartão Solário',
      faturaAbertaCentavos: 184000,
      limiteCentavos: 800000,
    },
  ],
  comprometido30Centavos: 170150,
  livreParaGastarCentavos: 124850,
  conexoesDesatualizadas: 0,
};

const RESUMO_MARCOS: ResumoResposta = {
  saldoConsolidadoCentavos: 143030,
  porInstituicao: [
    { instituicaoId: 'i-solario', nome: 'Banco Solário', saldoCentavos: 125000 },
    { instituicaoId: 'i-trocado', nome: 'Carteira Trocado', saldoCentavos: 18030 },
  ],
  porTipo: [{ tipo: 'CORRENTE', saldoCentavos: 143030 }],
  cartoes: [
    {
      contaId: 'c-cartao-marcos',
      apelido: 'Cartão Solário',
      faturaAbertaCentavos: 148990,
      limiteCentavos: 300000,
    },
  ],
  comprometido30Centavos: 200010,
  livreParaGastarCentavos: -56980,
  conexoesDesatualizadas: 0,
};

function abrirPainel(resposta: () => Response) {
  salvarToken('token');
  simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /resumo': resposta,
  });
  renderizarRotas('/');
}

function cartao(titulo: string): HTMLElement {
  const secao = screen.getByRole('heading', { name: titulo }).closest('section');
  if (!secao) {
    throw new Error(`Cartão ${titulo} não encontrado`);
  }
  return secao;
}

describe('painel', () => {
  it('mostra saldo consolidado, comprometido, livre e cartões da API', async () => {
    abrirPainel(() => responderJson(200, RESUMO_COMPLETO_CAMILA));

    expect(await screen.findByText('R$ 36.250,00')).toBeTruthy();
    expect(within(cartao('Comprometido em 30 dias')).getByText('R$ 1.701,50')).toBeTruthy();
    expect(within(cartao('Livre para gastar')).getByText('R$ 1.248,50')).toBeTruthy();
    const cartoes = within(cartao('Cartões'));
    expect(cartoes.getByText('Cartão Solário')).toBeTruthy();
    expect(cartoes.getByText('R$ 1.840,00')).toBeTruthy();
    expect(cartoes.getByText('R$ 8.000,00')).toBeTruthy();
  });

  it('mostra a quebra por instituição e por tipo em tabela ao lado do gráfico', async () => {
    abrirPainel(() => responderJson(200, RESUMO_COMPLETO_CAMILA));

    const porInstituicao = await screen.findByRole('table', { name: 'Saldo por instituição' });
    const linhaCumeeira = within(porInstituicao).getByRole('row', { name: /Corretora Cumeeira/ });
    expect(within(linhaCumeeira).getByText('R$ 25.300,00')).toBeTruthy();

    const porTipo = screen.getByRole('table', { name: 'Saldo por tipo de conta' });
    const linhaPoupanca = within(porTipo).getByRole('row', { name: /Poupança/ });
    expect(within(linhaPoupanca).getByText('R$ 8.000,00')).toBeTruthy();
  });

  it('mostra o livre para gastar negativo com sinal e a cor de texto de saída', async () => {
    abrirPainel(() => responderJson(200, RESUMO_MARCOS));

    const livre = await screen.findByText('-R$ 569,80');
    expect(livre.className).toContain('text-saida-texto');
    expect(within(cartao('Livre para gastar')).getByText(/Negativo/)).toBeTruthy();
  });

  it('avisa das conexões desatualizadas', async () => {
    abrirPainel(() => responderJson(200, { ...RESUMO_COMPLETO_CAMILA, conexoesDesatualizadas: 1 }));

    expect(await screen.findByText('Dados desatualizados')).toBeTruthy();
    expect(screen.getByText('Uma conexão expirou e não sincroniza mais.')).toBeTruthy();
  });

  it('sem conexão convida a conectar uma instituição', async () => {
    abrirPainel(() =>
      responderJson(200, {
        ...RESUMO_COMPLETO_CAMILA,
        saldoConsolidadoCentavos: 0,
        porInstituicao: [],
        porTipo: [],
        cartoes: [],
        comprometido30Centavos: 0,
        livreParaGastarCentavos: 0,
      }),
    );

    expect(await screen.findByText('Nenhuma instituição conectada')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Conectar instituição' }).getAttribute('href')).toBe(
      '/conexoes',
    );
  });

  it('erro da API mostra a mensagem e o botão de tentar de novo', async () => {
    abrirPainel(() =>
      responderJson(500, {
        codigo: 'ERRO_INTERNO',
        mensagem: 'Erro interno. Tente novamente mais tarde.',
        detalhes: [],
      }),
    );

    expect(await screen.findByText('Erro interno. Tente novamente mais tarde.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
