import type { CategoriaResposta, ContaResposta, Paginado, TransacaoResposta } from '@norte/domain';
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

const CATEGORIAS: CategoriaResposta[] = [
  { id: 'c-alimentacao', nome: 'Alimentação' },
  { id: 'c-compras', nome: 'Compras' },
  { id: 'c-mercado', nome: 'Mercado' },
];

const CONTAS: ContaResposta[] = [
  {
    id: 'ct-solario',
    conexaoId: 'cx-solario',
    instituicaoId: 'i-solario',
    instituicao: 'Banco Solário',
    tipo: 'CORRENTE',
    apelido: 'Conta Solário',
    saldoCentavos: 230000,
    limiteCentavos: null,
    diaFechamento: null,
    diaVencimento: null,
  },
];

function criarTransacao(parcial: Partial<TransacaoResposta>): TransacaoResposta {
  return {
    id: 't-1',
    contaId: 'ct-solario',
    conta: 'Conta Solário',
    instituicaoId: 'i-solario',
    instituicao: 'Banco Solário',
    categoriaId: 'c-alimentacao',
    categoria: 'Alimentação',
    faturaId: null,
    compraId: null,
    idExterno: 'ext-1',
    data: '2026-12-02',
    descricao: 'Restaurante Sabor da Serra',
    valorCentavos: 18000,
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    categoriaManual: false,
    ...parcial,
  };
}

const TRANSACOES: Paginado<TransacaoResposta> = {
  itens: [
    criarTransacao({}),
    criarTransacao({
      id: 't-2',
      idExterno: 'ext-2',
      descricao: 'Salário Empresa Aurora',
      tipo: 'ENTRADA',
      valorCentavos: 650000,
      categoriaId: 'c-mercado',
      categoria: 'Mercado',
      categoriaManual: true,
    }),
    criarTransacao({
      id: 't-3',
      idExterno: 'ext-3',
      descricao: 'Loja Byte Notebook',
      valorCentavos: 35000,
      categoriaId: 'c-compras',
      categoria: 'Compras',
      parcelaAtual: 4,
      parcelasTotal: 10,
    }),
  ],
  pagina: 1,
  tamanho: 20,
  total: 3,
};

function simularExtrato(extras: Record<string, () => Response> = {}) {
  salvarToken('token-da-camila');
  return simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /contas': () => responderJson(200, CONTAS),
    'GET /categorias': () => responderJson(200, CATEGORIAS),
    'GET /transacoes': () => responderJson(200, TRANSACOES),
    ...extras,
  });
}

describe('tela de extrato', () => {
  it('lista as transações com sentido escrito, parcela e marca de categoria manual', async () => {
    simularExtrato();
    renderizarRotas('/extrato');

    const restaurante = (await screen.findByText('Restaurante Sabor da Serra')).closest('li');
    expect(restaurante).not.toBeNull();
    const linha = within(restaurante as HTMLElement);
    expect(linha.getByText('Saída')).toBeTruthy();
    expect(linha.getByText('-R$ 180,00')).toBeTruthy();
    expect(linha.getByText('02/12/2026')).toBeTruthy();

    const salario = within(screen.getByText('Salário Empresa Aurora').closest('li') as HTMLElement);
    expect(salario.getByText('Entrada')).toBeTruthy();
    expect(salario.getByText('R$ 6.500,00').className).toContain('text-entrada-texto');
    expect(salario.getByText('Categoria manual')).toBeTruthy();

    expect(screen.getByText('Parcela 4/10')).toBeTruthy();
    expect(screen.getByText('3 transações')).toBeTruthy();
  });

  it('mostra a mensagem da API quando o extrato não carrega', async () => {
    simularExtrato({
      'GET /transacoes': () =>
        responderJson(500, {
          codigo: 'ERRO_INTERNO',
          mensagem: 'Erro interno. Tente novamente mais tarde.',
          detalhes: [],
        }),
    });
    renderizarRotas('/extrato');

    expect(await screen.findByText('Não foi possível carregar.')).toBeTruthy();
    expect(screen.getByText('Erro interno. Tente novamente mais tarde.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('reclassificar envia PATCH com a categoria escolhida e confirma a troca', async () => {
    const fetch = simularExtrato({
      'PATCH /transacoes/t-1': () =>
        responderJson(
          200,
          criarTransacao({ categoriaId: 'c-mercado', categoria: 'Mercado', categoriaManual: true }),
        ),
    });
    renderizarRotas('/extrato');

    const seletor = await screen.findByLabelText('Categoria de Restaurante Sabor da Serra');
    fireEvent.change(seletor, { target: { value: 'c-mercado' } });

    expect(await screen.findByText('Categoria alterada.')).toBeTruthy();
    const chamada = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(String(chamada?.[0])).toContain('/transacoes/t-1');
    expect(JSON.parse(String(chamada?.[1]?.body))).toEqual({ categoriaId: 'c-mercado' });
  });

  it('erro ao reclassificar mostra a mensagem da API', async () => {
    simularExtrato({
      'PATCH /transacoes/t-1': () =>
        responderJson(404, {
          codigo: 'NAO_ENCONTRADO',
          mensagem: 'Transação não encontrada.',
          detalhes: [],
        }),
    });
    renderizarRotas('/extrato');

    fireEvent.change(await screen.findByLabelText('Categoria de Restaurante Sabor da Serra'), {
      target: { value: 'c-mercado' },
    });

    expect(await screen.findByText('Transação não encontrada.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível trocar a categoria.');
  });

  it('aplica os filtros de busca, conta, categoria e período na consulta', async () => {
    const fetch = simularExtrato();
    renderizarRotas('/extrato');
    await screen.findByText('Restaurante Sabor da Serra');

    fireEvent.change(screen.getByLabelText('Buscar na descrição'), {
      target: { value: ' mercado ' },
    });
    fireEvent.change(screen.getByLabelText('Conta'), { target: { value: 'ct-solario' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Categoria' }), {
      target: { value: 'c-mercado' },
    });
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));

    await screen.findByText('Restaurante Sabor da Serra');
    const ultima = fetch.mock.calls
      .map(([url]) => new URL(String(url), 'http://localhost'))
      .filter((url) => url.pathname.endsWith('/transacoes'))
      .at(-1);
    expect(Object.fromEntries(ultima?.searchParams ?? [])).toEqual({
      q: 'mercado',
      conta: 'ct-solario',
      categoria: 'c-mercado',
      de: '2026-12-01',
      ate: '2026-12-15',
      pagina: '1',
      tamanho: '20',
    });
  });

  it('não aplica um período com a data final antes da inicial', async () => {
    simularExtrato();
    renderizarRotas('/extrato');
    await screen.findByText('Restaurante Sabor da Serra');

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));

    expect(screen.getByText('A data final não pode ser anterior à inicial.')).toBeTruthy();
  });
});
