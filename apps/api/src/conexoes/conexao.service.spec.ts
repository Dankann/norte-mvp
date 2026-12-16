import type { ConexaoResposta } from '@norte/domain';
import type { ConexaoRepository } from './conexao.repository.js';
import { ConexaoService } from './conexao.service.js';

const ESPACO_A = 'espaco-a';
const ESPACO_B = 'espaco-b';

function criarConexao(id: string): ConexaoResposta {
  return {
    id,
    instituicaoId: 'solario',
    instituicao: 'Banco Solário',
    tipoInstituicao: 'BANCO',
    usuarioId: 'usuario',
    usuario: 'Usuária',
    escopos: ['CONTAS'],
    status: 'ATIVA',
    consentidoEm: '2026-12-15T12:00:00.000Z',
    expiraEm: '2027-12-15T12:00:00.000Z',
    ultimaSincEm: null,
  };
}

/** Dublê com o mesmo contrato do repository: só devolve o que é do espaço pedido. */
function criarRepositorio(): Pick<ConexaoRepository, 'buscarPorId'> {
  const porEspaco = new Map([
    [ESPACO_A, [criarConexao('conexao-a')]],
    [ESPACO_B, [criarConexao('conexao-b')]],
  ]);
  return {
    buscarPorId: async (espacoId, conexaoId) =>
      porEspaco.get(espacoId)?.find((conexao) => conexao.id === conexaoId) ?? null,
  };
}

describe('ConexaoService, isolamento por espaço (R1)', () => {
  const service = new ConexaoService(criarRepositorio() as ConexaoRepository);

  it('devolve a conexão do próprio espaço', async () => {
    await expect(service.obter(ESPACO_A, 'conexao-a')).resolves.toMatchObject({
      id: 'conexao-a',
    });
  });

  it('responde 404 NAO_ENCONTRADO para conexão de outro espaço', async () => {
    await expect(service.obter(ESPACO_A, 'conexao-b')).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });

  it('responde 404 NAO_ENCONTRADO para conexão inexistente', async () => {
    await expect(service.obter(ESPACO_A, 'nao-existe')).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });
});
