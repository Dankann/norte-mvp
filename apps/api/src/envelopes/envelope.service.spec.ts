import type { EnvelopeEntrada, TransacaoEntrada } from '@norte/domain';
import type { AlertaRepository } from '../alertas/alerta.repository.js';
import type { AlertaService } from '../alertas/alerta.service.js';
import type { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import type { ClienteBanco, TransacaoBanco } from '../prisma/transacao-banco.js';
import type { TransacaoRepository } from '../transacoes/transacao.repository.js';
import type { EnvelopeRepository, NovoEnvelope } from './envelope.repository.js';
import { EnvelopeService } from './envelope.service.js';

const ESPACO_A = 'espaco-a';
const ESPACO_B = 'espaco-b';
const HOJE = '2026-12-15';
const TX = { transacao: 'aberta' } as unknown as ClienteBanco;
const CATEGORIAS = new Map([
  ['alimentacao', 'Alimentação'],
  ['mercado', 'Mercado'],
]);

function saida(valorCentavos: number, categoriaId = 'alimentacao'): TransacaoEntrada {
  return {
    id: `t-${valorCentavos}`,
    contaId: 'conta',
    categoriaId,
    data: '2026-12-10',
    descricao: 'Restaurante',
    valorCentavos,
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    compraId: null,
  };
}

describe('EnvelopeService', () => {
  let envelopes: (EnvelopeEntrada & { espacoId: string })[];
  let alertas: Set<string>;
  let eventos: string[];
  let service: EnvelopeService;

  beforeEach(() => {
    envelopes = [
      {
        espacoId: ESPACO_A,
        id: 'env-a',
        categoriaId: 'alimentacao',
        categoria: 'Alimentação',
        mes: '2026-12',
        limiteCentavos: 80000,
      },
      {
        espacoId: ESPACO_B,
        id: 'env-b',
        categoriaId: 'mercado',
        categoria: 'Mercado',
        mes: '2026-12',
        limiteCentavos: 120000,
      },
    ];
    alertas = new Set([
      'ENVELOPE:env-a:2026-12:70',
      'ENVELOPE:env-a:2026-12:90',
      'ENVELOPE:env-a2:2026-12:70',
      'FATURA:f1',
    ]);
    eventos = [];
    const doEspaco = (espacoId: string) => envelopes.filter((e) => e.espacoId === espacoId);
    const repositorio: Partial<EnvelopeRepository> = {
      listarEntradas: async (espacoId, mes) =>
        doEspaco(espacoId).filter((envelope) => mes === undefined || envelope.mes === mes),
      buscarPorId: async (espacoId, id) => doEspaco(espacoId).find((e) => e.id === id) ?? null,
      criar: async (espacoId: string, novo: NovoEnvelope) => {
        const repetido = doEspaco(espacoId).some(
          (e) => e.categoriaId === novo.categoriaId && e.mes === novo.mes,
        );
        if (repetido) {
          return null;
        }
        const id = `env-${envelopes.length + 1}`;
        envelopes.push({
          espacoId,
          id,
          categoria: CATEGORIAS.get(novo.categoriaId) ?? '',
          ...novo,
        });
        eventos.push('criar');
        return id;
      },
      alterarLimite: async (espacoId, id, limiteCentavos) => {
        const envelope = doEspaco(espacoId).find((e) => e.id === id);
        if (envelope) {
          envelope.limiteCentavos = limiteCentavos;
        }
        eventos.push('alterarLimite');
      },
      apagar: async (espacoId, id, cliente) => {
        eventos.push(cliente === TX ? 'tx:envelope.apagar' : 'envelope.apagar');
        envelopes = envelopes.filter((e) => !(e.id === id && e.espacoId === espacoId));
      },
    };
    const transacoes: Partial<TransacaoRepository> = {
      listarEntradas: async (espacoId) =>
        espacoId === ESPACO_A ? [saida(73600), saida(5000, 'mercado')] : [],
    };
    const catalogo: Partial<CatalogoRepository> = {
      buscarCategoria: async (id) => {
        const nome = CATEGORIAS.get(id);
        return nome ? { id, nome } : null;
      },
    };
    const alertasGravados: Partial<AlertaRepository> = {
      apagarPorPrefixo: async (_espacoId, prefixo, cliente) => {
        eventos.push(cliente === TX ? `tx:alertas.apagar:${prefixo}` : 'alertas.apagar');
        for (const chave of [...alertas]) {
          if (chave.startsWith(prefixo)) {
            alertas.delete(chave);
          }
        }
      },
    };
    const alertaService: Partial<AlertaService> = {
      recalcular: async (espacoId) => {
        eventos.push(`recalcular:${espacoId}`);
        return [];
      },
    };
    const banco: Partial<TransacaoBanco> = {
      executar: async <T>(trabalho: (cliente: ClienteBanco) => Promise<T>): Promise<T> => {
        eventos.push('transacao:inicio');
        const resultado = await trabalho(TX);
        eventos.push('transacao:fim');
        return resultado;
      },
    };
    service = new EnvelopeService(
      repositorio as EnvelopeRepository,
      transacoes as TransacaoRepository,
      catalogo as CatalogoRepository,
      alertasGravados as AlertaRepository,
      alertaService as AlertaService,
      banco as TransacaoBanco,
    );
  });

  describe('GET /envelopes', () => {
    it('devolve consumo e percentual pelo domínio, no mês corrente por padrão', async () => {
      await expect(service.listar(ESPACO_A, {}, HOJE)).resolves.toEqual([
        {
          id: 'env-a',
          categoriaId: 'alimentacao',
          categoria: 'Alimentação',
          mes: '2026-12',
          limiteCentavos: 80000,
          consumoCentavos: 73600,
          percentual: 92,
        },
      ]);
    });

    it('filtra pelo mês pedido', async () => {
      await expect(service.listar(ESPACO_A, { mes: '2027-01' }, HOJE)).resolves.toEqual([]);
    });

    it('responde 400 ENTRADA_INVALIDA para mes fora de AAAA-MM', async () => {
      await expect(service.listar(ESPACO_A, { mes: '2026-13' }, HOJE)).rejects.toMatchObject({
        codigo: 'ENTRADA_INVALIDA',
        detalhes: [{ campo: 'mes', mensagem: 'mes deve estar no formato AAAA-MM.' }],
      });
    });

    it('não traz envelope de outro espaço (R1)', async () => {
      const lista = await service.listar(ESPACO_A, {}, HOJE);
      expect(lista.map((envelope) => envelope.id)).toEqual(['env-a']);
    });
  });

  describe('POST /envelopes', () => {
    it('cria, recalcula os alertas e devolve o consumo', async () => {
      const envelope = await service.criar(ESPACO_A, {
        categoriaId: 'mercado',
        mes: '2026-12',
        limiteCentavos: 10000,
      });
      expect(envelope).toMatchObject({
        categoria: 'Mercado',
        consumoCentavos: 5000,
        percentual: 50,
      });
      expect(eventos).toEqual(['criar', `recalcular:${ESPACO_A}`]);
    });

    it('responde 409 CONFLITO para envelope repetido de categoria e mês no espaço', async () => {
      await expect(
        service.criar(ESPACO_A, { categoriaId: 'alimentacao', mes: '2026-12', limiteCentavos: 1 }),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' });
      expect(eventos).toEqual([]);
    });

    it('responde 404 NAO_ENCONTRADO para categoria inexistente', async () => {
      await expect(
        service.criar(ESPACO_A, { categoriaId: 'nao-existe', mes: '2026-12', limiteCentavos: 1 }),
      ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
    });
  });

  describe('PATCH /envelopes/{id}', () => {
    it('altera o limite, recalcula e devolve o percentual novo', async () => {
      const envelope = await service.alterarLimite(ESPACO_A, 'env-a', 92000);
      expect(envelope).toMatchObject({ limiteCentavos: 92000, percentual: 80 });
      expect(eventos).toEqual(['alterarLimite', `recalcular:${ESPACO_A}`]);
    });

    it('responde 404 NAO_ENCONTRADO para envelope de outro espaço (R1)', async () => {
      await expect(service.alterarLimite(ESPACO_A, 'env-b', 1)).rejects.toMatchObject({
        codigo: 'NAO_ENCONTRADO',
      });
      expect(envelopes.find((e) => e.id === 'env-b')?.limiteCentavos).toBe(120000);
    });
  });

  describe('DELETE /envelopes/{id}', () => {
    it('apaga o envelope e os alertas ENVELOPE dele na mesma transação', async () => {
      await service.apagar(ESPACO_A, 'env-a');
      expect(eventos).toEqual([
        'transacao:inicio',
        'tx:alertas.apagar:ENVELOPE:env-a:',
        'tx:envelope.apagar',
        'transacao:fim',
      ]);
      expect(envelopes.map((e) => e.id)).toEqual(['env-b']);
      expect([...alertas].sort()).toEqual(['ENVELOPE:env-a2:2026-12:70', 'FATURA:f1']);
    });

    it('responde 404 NAO_ENCONTRADO para envelope de outro espaço (R1)', async () => {
      await expect(service.apagar(ESPACO_A, 'env-b')).rejects.toMatchObject({
        codigo: 'NAO_ENCONTRADO',
      });
      expect(eventos).toEqual([]);
    });
  });
});
