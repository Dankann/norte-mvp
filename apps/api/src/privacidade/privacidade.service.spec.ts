import type {
  ConexaoResposta,
  ContaResposta,
  EnvelopeEntrada,
  RegistroAuditoriaResposta,
  TransacaoResposta,
} from '@norte/domain';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { criarValidationPipe } from '../comum/validacao.pipe.js';
import type { ConexaoRepository } from '../conexoes/conexao.repository.js';
import type { ContaRepository } from '../contas/conta.repository.js';
import type { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import type { TransacaoRepository } from '../transacoes/transacao.repository.js';
import type { AuditoriaRepository, NovoRegistroAuditoria } from './auditoria.repository.js';
import { ConsultaExportacaoDto } from './dto/consulta-exportacao.dto.js';
import { PrivacidadeService } from './privacidade.service.js';

const ESPACO_A = 'espaco-a';
const ESPACO_B = 'espaco-b';
const CAMILA: MembroContexto = { usuarioId: 'camila', espacoId: ESPACO_A, papelEspaco: 'TITULAR' };

function criarRegistro(id: string, espacoId: string, criadoEm: string): RegistroAuditoriaResposta {
  return {
    id,
    espacoId,
    usuarioId: 'camila',
    usuario: 'Camila Duarte',
    acao: 'CONEXAO_CRIADA',
    detalhe: 'Banco Solário',
    criadoEm,
  };
}

function criarTransacao(id: string, data: string, descricao: string): TransacaoResposta {
  return {
    id,
    contaId: 'conta-a',
    conta: 'Conta Solário',
    instituicaoId: 'solario',
    instituicao: 'Banco Solário',
    categoriaId: 'mercado',
    categoria: 'Mercado',
    faturaId: null,
    compraId: null,
    idExterno: id,
    data,
    descricao,
    valorCentavos: 15000,
    tipo: 'SAIDA',
    parcelaAtual: null,
    parcelasTotal: null,
    categoriaManual: false,
  };
}

const CONTA: ContaResposta = {
  id: 'conta-a',
  conexaoId: 'conexao-a',
  instituicaoId: 'solario',
  instituicao: 'Banco Solário',
  tipo: 'CORRENTE',
  apelido: 'Conta Solário',
  saldoCentavos: 230000,
  limiteCentavos: null,
  diaFechamento: null,
  diaVencimento: null,
};

const ENVELOPE: EnvelopeEntrada = {
  id: 'envelope-a',
  categoriaId: 'alimentacao',
  categoria: 'Alimentação',
  mes: '2026-12',
  limiteCentavos: 80000,
};

const CONEXAO = { id: 'conexao-a', instituicao: 'Banco Solário' } as ConexaoResposta;

describe('PrivacidadeService', () => {
  let gravados: (NovoRegistroAuditoria & { espacoId: string })[];
  let service: PrivacidadeService;

  beforeEach(() => {
    gravados = [];
    const registros = [
      criarRegistro('r1', ESPACO_A, '2026-12-10T10:00:00.000Z'),
      criarRegistro('r2', ESPACO_A, '2026-12-14T10:00:00.000Z'),
      criarRegistro('r-b', ESPACO_B, '2026-12-15T10:00:00.000Z'),
      criarRegistro('r3', ESPACO_A, '2026-12-12T10:00:00.000Z'),
    ];
    const auditoria: Partial<AuditoriaRepository> = {
      listar: async (espacoId) => registros.filter((registro) => registro.espacoId === espacoId),
      registrar: async (espacoId, registro) => {
        gravados.push({ espacoId, ...registro });
      },
    };
    const transacoes: Partial<TransacaoRepository> = {
      listar: async (espacoId) =>
        espacoId === ESPACO_A
          ? [
              criarTransacao('t1', '2026-12-01', 'Padaria, Pão "Quente"'),
              criarTransacao('t2', '2026-12-10', 'Mercado'),
            ]
          : [criarTransacao('t-b', '2026-12-05', 'Do outro espaço')],
    };
    const contas: Partial<ContaRepository> = {
      listar: async (espacoId) => (espacoId === ESPACO_A ? [CONTA] : []),
    };
    const envelopes: Partial<EnvelopeRepository> = {
      listarEntradas: async (espacoId) => (espacoId === ESPACO_A ? [ENVELOPE] : []),
    };
    const conexoes: Partial<ConexaoRepository> = {
      listar: async (espacoId) => (espacoId === ESPACO_A ? [CONEXAO] : []),
    };
    service = new PrivacidadeService(
      auditoria as AuditoriaRepository,
      conexoes as ConexaoRepository,
      contas as ContaRepository,
      transacoes as TransacaoRepository,
      envelopes as EnvelopeRepository,
    );
  });

  describe('GET /privacidade/auditoria', () => {
    it('traz só os registros do espaço do token, do mais recente para o mais antigo', async () => {
      const pagina = await service.listarAuditoria(ESPACO_A, {});
      expect(pagina.itens.map((registro) => registro.id)).toEqual(['r2', 'r3', 'r1']);
      expect(pagina).toMatchObject({ pagina: 1, tamanho: 20, total: 3 });
    });

    it('pagina pelo tamanho pedido', async () => {
      const pagina = await service.listarAuditoria(ESPACO_A, { pagina: 2, tamanho: 2 });
      expect(pagina.itens.map((registro) => registro.id)).toEqual(['r1']);
    });

    it('responde 400 ENTRADA_INVALIDA para tamanho acima de 100', async () => {
      await expect(service.listarAuditoria(ESPACO_A, { tamanho: 101 })).rejects.toMatchObject({
        codigo: 'ENTRADA_INVALIDA',
      });
    });
  });

  describe('GET /privacidade/exportacao', () => {
    it('em JSON traz contas, transações, envelopes e consentimentos do espaço', async () => {
      const exportacao = await service.exportar(CAMILA, 'json');
      expect(exportacao).toEqual({
        formato: 'json',
        conteudo: {
          contas: [CONTA],
          transacoes: [
            criarTransacao('t2', '2026-12-10', 'Mercado'),
            criarTransacao('t1', '2026-12-01', 'Padaria, Pão "Quente"'),
          ],
          envelopes: [ENVELOPE],
          consentimentos: [CONEXAO],
        },
      });
    });

    it('em CSV traz uma transação por linha, com instituição, conta e categoria', async () => {
      const exportacao = await service.exportar(CAMILA, 'csv');
      expect(exportacao).toEqual({
        formato: 'csv',
        conteudo: [
          'data,descricao,tipo,valor,categoria,conta,instituicao',
          '2026-12-10,Mercado,SAIDA,150.00,Mercado,Conta Solário,Banco Solário',
          '2026-12-01,"Padaria, Pão ""Quente""",SAIDA,150.00,Mercado,Conta Solário,Banco Solário',
        ].join('\r\n'),
      });
    });

    it('as duas gravam DADOS_EXPORTADOS no espaço, com o formato e sem valor financeiro', async () => {
      await service.exportar(CAMILA, 'json');
      await service.exportar(CAMILA, 'csv');
      expect(gravados).toEqual([
        { espacoId: ESPACO_A, usuarioId: 'camila', acao: 'DADOS_EXPORTADOS', detalhe: 'JSON' },
        { espacoId: ESPACO_A, usuarioId: 'camila', acao: 'DADOS_EXPORTADOS', detalhe: 'CSV' },
      ]);
    });
  });

  describe('formato da exportação', () => {
    const pipe = criarValidationPipe();
    const validar = (consulta: object) =>
      pipe.transform(consulta, { type: 'query', metatype: ConsultaExportacaoDto });

    it('responde 400 ENTRADA_INVALIDA para formato fora de json e csv, e sem formato', async () => {
      for (const consulta of [{ formato: 'xml' }, {}]) {
        await expect(validar(consulta)).rejects.toMatchObject({
          codigo: 'ENTRADA_INVALIDA',
          detalhes: [{ campo: 'formato', mensagem: 'formato precisa ser json ou csv.' }],
        });
      }
    });

    it('aceita json e csv', async () => {
      await expect(validar({ formato: 'csv' })).resolves.toEqual({ formato: 'csv' });
    });
  });
});
