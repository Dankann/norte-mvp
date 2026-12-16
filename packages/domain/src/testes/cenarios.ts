// Estados das personas de business-rules.md com hoje fixo em 2026-12-15, só para os testes.
import type { EstadoAlertas } from '../alertas.js';
import type { ContaEntrada, TransacaoEntrada } from '../entradas.js';

export const HOJE = '2026-12-15';

function conta(
  id: string,
  tipo: ContaEntrada['tipo'],
  apelido: string,
  saldoCentavos: number,
  instituicaoId: string,
  instituicao: string,
  limiteCentavos: number | null = null,
): ContaEntrada {
  return { id, tipo, apelido, saldoCentavos, limiteCentavos, instituicaoId, instituicao };
}

export function transacao(
  dados: Partial<TransacaoEntrada> & Pick<TransacaoEntrada, 'id' | 'data' | 'valorCentavos'>,
): TransacaoEntrada {
  return {
    contaId: 'conta',
    categoriaId: null,
    descricao: 'Compra',
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    compraId: null,
    ...dados,
  };
}

export function criarEstadoCamila(): EstadoAlertas {
  return {
    contas: [
      conta('sol-cc', 'CORRENTE', 'Conta Solário', 230000, 'sol', 'Banco Solário'),
      conta('sol-pp', 'POUPANCA', 'Poupança Solário', 800000, 'sol', 'Banco Solário'),
      conta('sol-ct', 'CARTAO', 'Cartão Solário', 184000, 'sol', 'Banco Solário', 800000),
      conta('tim-cc', 'CORRENTE', 'Conta Timbira', 65000, 'tim', 'Banco Timbira'),
      conta('tim-ct', 'CARTAO', 'Cartão Timbira', 96000, 'tim', 'Banco Timbira', 500000),
      conta('cum-inv', 'INVESTIMENTO', 'Carteira Cumeeira', 2530000, 'cum', 'Corretora Cumeeira'),
    ],
    faturas: [
      {
        id: 'fat-sol',
        contaId: 'sol-ct',
        apelidoConta: 'Cartão Solário',
        vencimento: '2027-01-19',
        valorParcialCentavos: 184000,
        status: 'ABERTA',
      },
      {
        id: 'fat-tim',
        contaId: 'tim-ct',
        apelidoConta: 'Cartão Timbira',
        vencimento: '2026-12-27',
        valorParcialCentavos: 96000,
        status: 'ABERTA',
      },
    ],
    transacoes: [
      transacao({
        id: 'nb-3',
        contaId: 'sol-ct',
        categoriaId: 'compras',
        descricao: 'Notebook',
        data: '2026-10-30',
        valorCentavos: 35000,
        parcelaAtual: 3,
        parcelasTotal: 10,
        compraId: 'notebook',
      }),
      transacao({
        id: 'nb-4',
        contaId: 'sol-ct',
        categoriaId: 'compras',
        descricao: 'Notebook',
        data: '2026-11-30',
        valorCentavos: 35000,
        parcelaAtual: 4,
        parcelasTotal: 10,
        compraId: 'notebook',
      }),
      transacao({
        id: 'gel-1',
        contaId: 'tim-ct',
        categoriaId: 'compras',
        descricao: 'Geladeira',
        data: '2026-10-25',
        valorCentavos: 18990,
        parcelaAtual: 1,
        parcelasTotal: 6,
        compraId: 'geladeira',
      }),
      transacao({
        id: 'gel-2',
        contaId: 'tim-ct',
        categoriaId: 'compras',
        descricao: 'Geladeira',
        data: '2026-11-25',
        valorCentavos: 18990,
        parcelaAtual: 2,
        parcelasTotal: 6,
        compraId: 'geladeira',
      }),
      transacao({
        id: 'ali-1',
        contaId: 'tim-ct',
        categoriaId: 'alimentacao',
        data: '2026-12-02',
        valorCentavos: 18000,
      }),
      transacao({
        id: 'ali-2',
        contaId: 'sol-cc',
        categoriaId: 'alimentacao',
        data: '2026-12-06',
        valorCentavos: 15000,
      }),
      transacao({
        id: 'ali-3',
        contaId: 'tim-ct',
        categoriaId: 'alimentacao',
        data: '2026-12-11',
        valorCentavos: 14250,
      }),
      transacao({
        id: 'ali-4',
        contaId: 'sol-cc',
        categoriaId: 'alimentacao',
        data: '2026-12-15',
        valorCentavos: 13850,
      }),
      transacao({
        id: 'ali-5',
        contaId: 'tim-ct',
        categoriaId: 'alimentacao',
        data: '2026-12-15',
        valorCentavos: 12500,
      }),
      transacao({
        id: 'ali-antiga',
        contaId: 'sol-cc',
        categoriaId: 'alimentacao',
        data: '2026-11-14',
        valorCentavos: 50000,
      }),
      transacao({
        id: 'ali-estorno',
        contaId: 'sol-cc',
        categoriaId: 'alimentacao',
        data: '2026-12-10',
        valorCentavos: 9000,
        tipo: 'ENTRADA',
      }),
    ],
    recorrencias: [
      {
        id: 'cinelume',
        contaId: 'sol-ct',
        descricao: 'Cinelume Streaming',
        valorEstimadoCentavos: 3990,
        diaPrevisto: 20,
      },
      {
        id: 'batuque',
        contaId: 'sol-ct',
        descricao: 'Batuque Música',
        valorEstimadoCentavos: 2190,
        diaPrevisto: 26,
      },
      {
        id: 'vigor',
        contaId: 'sol-cc',
        descricao: 'Academia Vigor',
        valorEstimadoCentavos: 12990,
        diaPrevisto: 2,
      },
      {
        id: 'nuvem',
        contaId: 'tim-ct',
        descricao: 'Guarda Nuvem',
        valorEstimadoCentavos: 990,
        diaPrevisto: 9,
      },
    ],
    envelopes: [
      {
        id: 'env-ali',
        categoriaId: 'alimentacao',
        categoria: 'Alimentação',
        mes: '2026-12',
        limiteCentavos: 80000,
      },
    ],
  };
}

export function criarEstadoRodrigo(): EstadoAlertas {
  return {
    contas: [
      conta('tim-cc', 'CORRENTE', 'Conta Timbira', 310000, 'tim', 'Banco Timbira'),
      conta('tim-ct', 'CARTAO', 'Cartão Timbira', 43000, 'tim', 'Banco Timbira', 600000),
      conta('sol-cc', 'CORRENTE', 'Conta Solário', 245000, 'sol', 'Banco Solário'),
      conta('sol-pp', 'POUPANCA', 'Poupança Solário', 500000, 'sol', 'Banco Solário'),
      conta('tro-cc', 'CORRENTE', 'Carteira Trocado', 32000, 'tro', 'Carteira Trocado'),
    ],
    faturas: [
      {
        id: 'fat-fechada',
        contaId: 'tim-ct',
        apelidoConta: 'Cartão Timbira',
        vencimento: '2026-12-17',
        valorParcialCentavos: 127540,
        status: 'FECHADA',
      },
      {
        id: 'fat-aberta',
        contaId: 'tim-ct',
        apelidoConta: 'Cartão Timbira',
        vencimento: '2027-01-16',
        valorParcialCentavos: 43000,
        status: 'ABERTA',
      },
    ],
    transacoes: [
      transacao({
        id: 'sofa-1',
        contaId: 'tim-ct',
        categoriaId: 'compras',
        descricao: 'Sofá',
        data: '2026-11-30',
        valorCentavos: 21000,
        parcelaAtual: 1,
        parcelasTotal: 3,
        compraId: 'sofa',
      }),
      transacao({
        id: 'mer-1',
        contaId: 'tim-ct',
        categoriaId: 'mercado',
        data: '2026-12-03',
        valorCentavos: 41230,
      }),
      transacao({
        id: 'mer-2',
        contaId: 'sol-cc',
        categoriaId: 'mercado',
        data: '2026-12-09',
        valorCentavos: 29870,
      }),
      transacao({
        id: 'mer-3',
        contaId: 'tim-ct',
        categoriaId: 'mercado',
        data: '2026-12-15',
        valorCentavos: 35610,
      }),
      transacao({
        id: 'mer-4',
        contaId: 'sol-cc',
        categoriaId: 'mercado',
        data: '2026-12-15',
        valorCentavos: 24750,
      }),
    ],
    recorrencias: [
      {
        id: 'fibralar',
        contaId: 'tim-cc',
        descricao: 'Fibralar Internet',
        valorEstimadoCentavos: 10990,
        diaPrevisto: 22,
      },
      {
        id: 'cinelume',
        contaId: 'tim-ct',
        descricao: 'Cinelume Streaming',
        valorEstimadoCentavos: 3990,
        diaPrevisto: 4,
      },
    ],
    envelopes: [
      {
        id: 'env-mer',
        categoriaId: 'mercado',
        categoria: 'Mercado',
        mes: '2026-12',
        limiteCentavos: 120000,
      },
    ],
  };
}

export function criarEstadoMarcos(): EstadoAlertas {
  return {
    contas: [
      conta('sol-cc', 'CORRENTE', 'Conta Solário', 125000, 'sol', 'Banco Solário'),
      conta('sol-ct', 'CARTAO', 'Cartão Solário', 148990, 'sol', 'Banco Solário', 300000),
      conta('tro-cc', 'CORRENTE', 'Carteira Trocado', 18030, 'tro', 'Carteira Trocado'),
    ],
    faturas: [
      {
        id: 'fat-sol',
        contaId: 'sol-ct',
        apelidoConta: 'Cartão Solário',
        vencimento: '2026-12-24',
        valorParcialCentavos: 148990,
        status: 'ABERTA',
      },
    ],
    transacoes: [
      transacao({
        id: 'cel-3',
        contaId: 'sol-ct',
        categoriaId: 'compras',
        descricao: 'Celular',
        data: '2026-11-30',
        valorCentavos: 29040,
        parcelaAtual: 3,
        parcelasTotal: 6,
        compraId: 'celular',
      }),
    ],
    recorrencias: [
      {
        id: 'vigor',
        contaId: 'sol-cc',
        descricao: 'Academia Vigor',
        valorEstimadoCentavos: 11990,
        diaPrevisto: 21,
      },
      {
        id: 'fibralar',
        contaId: 'sol-cc',
        descricao: 'Fibralar Internet',
        valorEstimadoCentavos: 9990,
        diaPrevisto: 31,
      },
    ],
    envelopes: [],
  };
}
