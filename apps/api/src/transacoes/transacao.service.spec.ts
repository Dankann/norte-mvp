import type { CategoriaResposta, TransacaoResposta } from '@norte/domain';
import type { AlertaService } from '../alertas/alerta.service.js';
import type { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import type { TransacaoRepository } from './transacao.repository.js';
import { TransacaoService } from './transacao.service.js';

const ESPACO_A = 'espaco-a';
const ESPACO_B = 'espaco-b';
const MERCADO: CategoriaResposta = { id: 'mercado', nome: 'Mercado' };
const LAZER: CategoriaResposta = { id: 'lazer', nome: 'Lazer' };

function criarTransacao(
  id: string,
  data: string,
  descricao: string,
  contaId = 'conta-a',
): TransacaoResposta {
  return {
    id,
    contaId,
    conta: 'Conta Solário',
    instituicaoId: 'solario',
    instituicao: 'Banco Solário',
    categoriaId: MERCADO.id,
    categoria: MERCADO.nome,
    faturaId: null,
    compraId: null,
    idExterno: id,
    data,
    descricao,
    valorCentavos: 1000,
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    categoriaManual: false,
  };
}

describe('TransacaoService', () => {
  let porEspaco: Map<string, TransacaoResposta[]>;
  let eventos: string[];
  let service: TransacaoService;

  beforeEach(() => {
    porEspaco = new Map([
      [
        ESPACO_A,
        [
          criarTransacao('t1', '2026-12-01', 'MERCADO PAGO*LOJA'),
          criarTransacao('t3', '2026-12-10', 'Padaria Pão Quente', 'conta-b'),
          criarTransacao('t2', '2026-12-10', 'Supermercado Bom Preço'),
        ],
      ],
      [ESPACO_B, [criarTransacao('t-b', '2026-12-05', 'Mercado do Marcos')]],
    ]);
    eventos = [];
    const transacoes: Partial<TransacaoRepository> = {
      listar: async (espacoId) => porEspaco.get(espacoId) ?? [],
      buscarPorId: async (espacoId, id) =>
        porEspaco.get(espacoId)?.find((transacao) => transacao.id === id) ?? null,
      reclassificar: async (espacoId, id, categoriaId) => {
        eventos.push('reclassificar');
        const transacao = porEspaco.get(espacoId)?.find((item) => item.id === id);
        if (transacao) {
          Object.assign(transacao, { categoriaId, categoria: LAZER.nome, categoriaManual: true });
        }
      },
    };
    const catalogo: Partial<CatalogoRepository> = {
      buscarCategoria: async (id) => [MERCADO, LAZER].find((item) => item.id === id) ?? null,
    };
    const alertas: Partial<AlertaService> = {
      recalcular: async (espacoId) => {
        eventos.push(`recalcular:${espacoId}`);
        return [];
      },
    };
    service = new TransacaoService(
      transacoes as TransacaoRepository,
      catalogo as CatalogoRepository,
      alertas as AlertaService,
    );
  });

  describe('GET /transacoes', () => {
    it('ordena por data decrescente e depois por id, e pagina', async () => {
      const pagina = await service.listar(ESPACO_A, { pagina: 1, tamanho: 2 });
      expect(pagina).toMatchObject({ pagina: 1, tamanho: 2, total: 3 });
      expect(pagina.itens.map((item) => item.id)).toEqual(['t2', 't3']);
      const segunda = await service.listar(ESPACO_A, { pagina: 2, tamanho: 2 });
      expect(segunda.itens.map((item) => item.id)).toEqual(['t1']);
    });

    it('usa página 1 e tamanho 20 por padrão', async () => {
      await expect(service.listar(ESPACO_A, {})).resolves.toMatchObject({
        pagina: 1,
        tamanho: 20,
        total: 3,
      });
    });

    it('filtra por conta, período e busca sem diferenciar maiúsculas', async () => {
      const porBusca = await service.listar(ESPACO_A, { q: 'mercado' });
      expect(porBusca.itens.map((item) => item.id)).toEqual(['t2', 't1']);
      const porConta = await service.listar(ESPACO_A, { conta: 'conta-b' });
      expect(porConta.itens.map((item) => item.id)).toEqual(['t3']);
      const porPeriodo = await service.listar(ESPACO_A, { de: '2026-12-02', ate: '2026-12-31' });
      expect(porPeriodo.total).toBe(2);
    });

    it('responde 400 ENTRADA_INVALIDA para tamanho acima de 100, página zero e data inválida', async () => {
      for (const consulta of [{ tamanho: 101 }, { pagina: 0 }, { de: '2026-13-01' }]) {
        await expect(service.listar(ESPACO_A, consulta)).rejects.toMatchObject({
          codigo: 'ENTRADA_INVALIDA',
        });
      }
    });

    it('não devolve transação de outro espaço (R1)', async () => {
      const pagina = await service.listar(ESPACO_A, { q: 'marcos' });
      expect(pagina.total).toBe(0);
    });
  });

  describe('PATCH /transacoes/{id}: reclassificação (R7)', () => {
    it('troca a categoria, marca como manual e recalcula os alertas depois', async () => {
      const transacao = await service.reclassificar(ESPACO_A, 't1', LAZER.id);
      expect(transacao).toMatchObject({ categoriaId: LAZER.id, categoriaManual: true });
      expect(eventos).toEqual(['reclassificar', `recalcular:${ESPACO_A}`]);
    });

    it('responde 404 NAO_ENCONTRADO para transação de outro espaço (R1)', async () => {
      await expect(service.reclassificar(ESPACO_A, 't-b', LAZER.id)).rejects.toMatchObject({
        codigo: 'NAO_ENCONTRADO',
      });
      expect(eventos).toEqual([]);
    });

    it('responde 404 NAO_ENCONTRADO para categoria inexistente', async () => {
      await expect(service.reclassificar(ESPACO_A, 't1', 'nao-existe')).rejects.toMatchObject({
        codigo: 'NAO_ENCONTRADO',
      });
      expect(eventos).toEqual([]);
    });
  });
});
