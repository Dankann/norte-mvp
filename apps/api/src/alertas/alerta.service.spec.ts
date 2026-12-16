import type {
  AlertaCalculado,
  AlertaResposta,
  ContaEntrada,
  EnvelopeEntrada,
  FaturaEntrada,
  TipoAlerta,
  TransacaoEntrada,
} from '@norte/domain';
import type { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import type { ContaRepository } from '../contas/conta.repository.js';
import type { FaturaRepository } from '../contas/fatura.repository.js';
import type { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import type { TransacaoRepository } from '../transacoes/transacao.repository.js';
import type { AlertaRepository } from './alerta.repository.js';
import { AlertaService } from './alerta.service.js';

const ESPACO = 'espaco-camila';
const HOJE = '2026-12-15';

interface AlertaGravado {
  tipo: TipoAlerta;
  mensagem: string;
  lido: boolean;
}

/** Dublê com a semântica do upsert por `(espaco_id, chave)`: cria não lido, atualiza só a mensagem. */
class AlertaRepositoryEmMemoria {
  readonly gravados = new Map<string, AlertaGravado>();

  async gravarPorChave(espacoId: string, alertas: readonly AlertaCalculado[]): Promise<void> {
    for (const alerta of alertas) {
      const chave = `${espacoId}|${alerta.chave}`;
      const existente = this.gravados.get(chave);
      if (existente) {
        existente.mensagem = alerta.mensagem;
      } else {
        this.gravados.set(chave, { tipo: alerta.tipo, mensagem: alerta.mensagem, lido: false });
      }
    }
  }
}

const CONTA_CORRENTE: ContaEntrada = {
  id: 'conta-corrente',
  tipo: 'CORRENTE',
  apelido: 'Conta Solário',
  saldoCentavos: 100000,
  limiteCentavos: null,
  instituicaoId: 'solario',
  instituicao: 'Banco Solário',
};

const ENVELOPE: EnvelopeEntrada = {
  id: 'envelope-alimentacao',
  categoriaId: 'alimentacao',
  categoria: 'Alimentação',
  mes: '2026-12',
  limiteCentavos: 80000,
};

/** Fatura aberta fora da janela e maior que o livre para gastar: gera alerta FATURA (R11). */
const FATURA: FaturaEntrada = {
  id: 'fatura-solario',
  contaId: 'cartao-solario',
  apelidoConta: 'Cartão Solário',
  vencimento: '2027-01-19',
  valorParcialCentavos: 184000,
  status: 'ABERTA',
};

function saida(id: string, valorCentavos: number): TransacaoEntrada {
  return {
    id,
    contaId: CONTA_CORRENTE.id,
    categoriaId: 'alimentacao',
    data: '2026-12-10',
    descricao: 'Restaurante',
    valorCentavos,
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    compraId: null,
  };
}

describe('AlertaService.recalcular', () => {
  let transacoes: TransacaoEntrada[];
  let alertas: AlertaRepositoryEmMemoria;
  let service: AlertaService;

  beforeEach(() => {
    transacoes = [saida('t1', 73600)];
    alertas = new AlertaRepositoryEmMemoria();
    const contas: Pick<ContaRepository, 'listarEntradas'> = {
      listarEntradas: async () => [CONTA_CORRENTE],
    };
    const faturas: Pick<FaturaRepository, 'listarEntradas'> = {
      listarEntradas: async () => [FATURA],
    };
    const repositorioTransacoes: Pick<TransacaoRepository, 'listarEntradas'> = {
      listarEntradas: async () => transacoes,
    };
    const recorrencias: Pick<RecorrenciaRepository, 'listarEntradas'> = {
      listarEntradas: async () => [],
    };
    const envelopes: Pick<EnvelopeRepository, 'listarEntradas'> = {
      listarEntradas: async () => [ENVELOPE],
    };
    service = new AlertaService(
      contas as ContaRepository,
      faturas as FaturaRepository,
      repositorioTransacoes as TransacaoRepository,
      recorrencias as RecorrenciaRepository,
      envelopes as EnvelopeRepository,
      alertas as unknown as AlertaRepository,
    );
  });

  function listarChaves(): string[] {
    return [...alertas.gravados.keys()].sort();
  }

  it('grava os alertas que o domínio calcula, com a chave de cada um', async () => {
    await service.recalcular(ESPACO, HOJE);
    expect(listarChaves()).toEqual([
      `${ESPACO}|ENVELOPE:envelope-alimentacao:2026-12:70`,
      `${ESPACO}|ENVELOPE:envelope-alimentacao:2026-12:90`,
      `${ESPACO}|FATURA:fatura-solario`,
    ]);
  });

  it('não cria duplicado ao recalcular de novo', async () => {
    await service.recalcular(ESPACO, HOJE);
    await service.recalcular(ESPACO, HOJE);
    expect(alertas.gravados.size).toBe(3);
  });

  it('não altera lido no recálculo', async () => {
    await service.recalcular(ESPACO, HOJE);
    const lido = alertas.gravados.get(`${ESPACO}|FATURA:fatura-solario`);
    if (!lido) {
      throw new Error('alerta de fatura não gravado');
    }
    lido.lido = true;
    await service.recalcular(ESPACO, HOJE);
    expect(alertas.gravados.get(`${ESPACO}|FATURA:fatura-solario`)?.lido).toBe(true);
  });

  it('não apaga o alerta quando a condição deixa de valer', async () => {
    await service.recalcular(ESPACO, HOJE);
    transacoes = [];
    await service.recalcular(ESPACO, HOJE);
    expect(alertas.gravados.size).toBe(3);
  });

  it('cria só as faixas novas quando o consumo sobe', async () => {
    await service.recalcular(ESPACO, HOJE);
    transacoes = [saida('t1', 73600), saida('t2', 10000)];
    await service.recalcular(ESPACO, HOJE);
    expect(listarChaves()).toContain(`${ESPACO}|ENVELOPE:envelope-alimentacao:2026-12:100`);
    expect(alertas.gravados.size).toBe(4);
  });
});

describe('AlertaService, central de alertas', () => {
  const ESPACO_B = 'espaco-marcos';
  let gravados: (AlertaResposta & { espacoId: string })[];
  let service: AlertaService;

  function alerta(
    id: string,
    espacoId: string,
    criadoEm: string,
  ): AlertaResposta & { espacoId: string } {
    return {
      id,
      espacoId,
      tipo: 'FATURA',
      chave: `FATURA:${id}`,
      mensagem: 'A fatura do Cartão Solário está em R$ 1.840,00, acima do seu livre para gastar.',
      lido: false,
      criadoEm,
    };
  }

  beforeEach(() => {
    gravados = [
      alerta('a1', ESPACO, '2026-12-14T10:00:00.000Z'),
      alerta('a2', ESPACO, '2026-12-15T10:00:00.000Z'),
      alerta('a3', ESPACO, '2026-12-13T10:00:00.000Z'),
      alerta('b1', ESPACO_B, '2026-12-15T11:00:00.000Z'),
    ];
    const doEspaco = (espacoId: string) => gravados.filter((item) => item.espacoId === espacoId);
    const repositorio: Partial<AlertaRepository> = {
      listar: async (espacoId) => doEspaco(espacoId).map((item) => ({ ...item })),
      buscarPorId: async (espacoId, id) => {
        const encontrado = doEspaco(espacoId).find((item) => item.id === id);
        return encontrado ? { ...encontrado } : null;
      },
      marcarLido: async (espacoId, id, lido) => {
        const encontrado = doEspaco(espacoId).find((item) => item.id === id);
        if (encontrado) {
          encontrado.lido = lido;
        }
      },
    };
    const vazio = { listarEntradas: async () => [] };
    service = new AlertaService(
      vazio as unknown as ContaRepository,
      vazio as unknown as FaturaRepository,
      vazio as unknown as TransacaoRepository,
      vazio as unknown as RecorrenciaRepository,
      vazio as unknown as EnvelopeRepository,
      repositorio as AlertaRepository,
    );
  });

  it('lista o mais recente primeiro, paginado, só do próprio espaço', async () => {
    const pagina = await service.listar(ESPACO, { tamanho: 2 });
    expect(pagina).toMatchObject({ pagina: 1, tamanho: 2, total: 3 });
    expect(pagina.itens.map((item) => item.id)).toEqual(['a2', 'a1']);
  });

  it('responde 400 ENTRADA_INVALIDA para tamanho acima de 100', async () => {
    await expect(service.listar(ESPACO, { tamanho: 101 })).rejects.toMatchObject({
      codigo: 'ENTRADA_INVALIDA',
    });
  });

  it('marca como lido e devolve o alerta', async () => {
    await expect(service.marcarLido(ESPACO, 'a1', true)).resolves.toMatchObject({
      id: 'a1',
      lido: true,
    });
  });

  it('responde 404 NAO_ENCONTRADO para alerta de outro espaço (R1)', async () => {
    await expect(service.marcarLido(ESPACO, 'b1', true)).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
    expect(gravados.find((item) => item.id === 'b1')?.lido).toBe(false);
  });
});
