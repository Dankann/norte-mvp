import type { ContaResposta } from '@norte/domain';
import type { ContaRepository } from './conta.repository.js';
import { ContaService } from './conta.service.js';

function criarConta(id: string, apelido: string): ContaResposta {
  return {
    id,
    conexaoId: 'conexao',
    instituicaoId: 'solario',
    instituicao: 'Banco Solário',
    tipo: 'CORRENTE',
    apelido,
    saldoCentavos: 100,
    limiteCentavos: null,
    diaFechamento: null,
    diaVencimento: null,
  };
}

describe('ContaService, isolamento por espaço (R1)', () => {
  const porEspaco = new Map([
    ['espaco-a', [criarConta('conta-a', 'Conta Solário')]],
    ['espaco-b', [criarConta('conta-b', 'Conta do Marcos')]],
  ]);
  const repositorio: Partial<ContaRepository> = {
    listar: async (espacoId) => porEspaco.get(espacoId) ?? [],
  };
  const service = new ContaService(repositorio as ContaRepository);

  it('lista só as contas do espaço do token', async () => {
    const contas = await service.listar('espaco-a');
    expect(contas.map((conta) => conta.id)).toEqual(['conta-a']);
  });
});
