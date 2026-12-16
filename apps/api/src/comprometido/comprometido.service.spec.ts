import type { FaturaEntrada } from '@norte/domain';
import type { FaturaRepository } from '../contas/fatura.repository.js';
import type { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { ComprometidoService } from './comprometido.service.js';
import type { RecorrenciaRepository } from './recorrencia.repository.js';

const HOJE = '2026-12-15';

const FATURA_TIMBIRA: FaturaEntrada = {
  id: 'fatura',
  contaId: 'cartao-timbira',
  apelidoConta: 'Cartão Timbira',
  vencimento: '2026-12-27',
  valorParcialCentavos: 96000,
  status: 'ABERTA',
};

describe('ComprometidoService', () => {
  let espacosLidos: string[];
  let service: ComprometidoService;

  beforeEach(() => {
    espacosLidos = [];
    const faturas: Partial<FaturaRepository> = {
      listarEntradas: async (espacoId) => {
        espacosLidos.push(espacoId);
        return [FATURA_TIMBIRA];
      },
    };
    const transacoes: Partial<TransacaoRepository> = { listarEntradas: async () => [] };
    const recorrencias: Partial<RecorrenciaRepository> = {
      listarEntradas: async () => [
        {
          id: 'r1',
          contaId: 'conta',
          descricao: 'Cinelume Streaming',
          valorEstimadoCentavos: 3990,
          diaPrevisto: 5,
        },
      ],
    };
    service = new ComprometidoService(
      faturas as FaturaRepository,
      transacoes as TransacaoRepository,
      recorrencias as RecorrenciaRepository,
    );
  });

  it('usa 30 dias por padrão e soma faturas, parcelas e recorrências da janela (R8)', async () => {
    const comprometido = await service.calcular('espaco-a', undefined, HOJE);
    expect(comprometido).toMatchObject({ dias: 30, totalCentavos: 96000 + 3990 });
    expect(espacosLidos).toEqual(['espaco-a']);
  });

  it('aceita dias de 1 a 90', async () => {
    await expect(service.calcular('espaco-a', 1, HOJE)).resolves.toMatchObject({
      dias: 1,
      totalCentavos: 0,
    });
    await expect(service.calcular('espaco-a', 90, HOJE)).resolves.toMatchObject({ dias: 90 });
  });

  it.each([0, 91, -1, 1.5, Number.NaN])(
    'responde 400 ENTRADA_INVALIDA para dias igual a %s, sem ler o banco',
    async (dias) => {
      await expect(service.calcular('espaco-a', dias, HOJE)).rejects.toMatchObject({
        codigo: 'ENTRADA_INVALIDA',
        detalhes: [{ campo: 'dias' }],
      });
      expect(espacosLidos).toEqual([]);
    },
  );
});
