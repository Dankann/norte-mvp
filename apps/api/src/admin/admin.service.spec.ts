import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type {
  CategoriaResposta,
  InstituicaoResposta,
  Plano,
  RegraCategorizacaoResposta,
  StatusUsuario,
  UsuarioAdminResposta,
} from '@norte/domain';
import { PapelGuard } from '../comum/papel.guard.js';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import { AdminController } from './admin.controller.js';
import type { AdminRepository } from './admin.repository.js';
import { AdminService } from './admin.service.js';

function criarUsuario(
  id: string,
  nome: string,
  dados: Partial<UsuarioAdminResposta> = {},
): UsuarioAdminResposta {
  return {
    id,
    nome,
    email: `${id}@norte.example`,
    papelSistema: 'USUARIO',
    status: 'ATIVO',
    criadoEm: '2026-12-15T15:00:00.000Z',
    espacoId: `espaco-${id}`,
    espaco: `Espaço de ${nome}`,
    papelEspaco: 'TITULAR',
    plano: 'NORTE_PLUS',
    ...dados,
  };
}

const OUTROS: CategoriaResposta = { id: 'outros', nome: 'Outros' };
const MERCADO: CategoriaResposta = { id: 'mercado', nome: 'Mercado' };

class AdminEmMemoria {
  readonly eventos: string[] = [];
  readonly usuarios: UsuarioAdminResposta[] = [
    criarUsuario('rodrigo', 'Rodrigo Pires'),
    criarUsuario('admin', 'Admin Norte', {
      papelSistema: 'ADMIN',
      espacoId: null,
      espaco: null,
      papelEspaco: null,
      plano: null,
    }),
    criarUsuario('camila', 'Camila Duarte'),
  ];
  readonly instituicoes: InstituicaoResposta[] = [
    { id: 'trocado', nome: 'Carteira Trocado', tipo: 'CARTEIRA', ativa: true },
    { id: 'solario', nome: 'Banco Solário', tipo: 'BANCO', ativa: true },
    { id: 'antiga', nome: 'Banco Antigo', tipo: 'BANCO', ativa: false },
  ];
  readonly regras: RegraCategorizacaoResposta[] = [
    { id: 'r2', categoriaId: 'mercado', categoria: 'Mercado', padraoDescricao: 'pago', ordem: 20 },
    {
      id: 'r1',
      categoriaId: 'mercado',
      categoria: 'Mercado',
      padraoDescricao: 'mercado',
      ordem: 10,
    },
  ];

  readonly repositorio: Partial<AdminRepository> = {
    listarInstituicoes: async () => [...this.instituicoes],
    listarCategorias: async () => [OUTROS, MERCADO],
    buscarCategoriaPorNome: async (nome) =>
      [OUTROS, MERCADO].find((categoria) => categoria.nome === nome) ?? null,
    listarRegras: async () => [...this.regras],
    criarRegra: async (dados) => {
      this.eventos.push('regra.criar');
      return { id: 'r3', categoria: 'Mercado', ...dados };
    },
    apagarRegra: async (id) => {
      this.eventos.push('regra.apagar');
      return this.regras.some((regra) => regra.id === id);
    },
    listarUsuarios: async () => [...this.usuarios],
    buscarUsuario: async (id) => this.usuarios.find((usuario) => usuario.id === id) ?? null,
    alterarUsuario: async (id, alteracao) => {
      this.eventos.push('usuario.alterar');
      const usuario = this.usuarios.find((item) => item.id === id);
      if (usuario && alteracao.status) {
        usuario.status = alteracao.status;
      }
      if (usuario && alteracao.plano) {
        usuario.plano = alteracao.plano.valor;
      }
    },
    contarUsuarios: async () => this.usuarios.length,
    listarInstituicoesDasConexoes: async () => [
      ...Array.from({ length: 3 }, () => ({ instituicaoId: 'solario' })),
      ...Array.from({ length: 2 }, () => ({ instituicaoId: 'trocado' })),
    ],
    // De 200 transações: 150 por regra, 20 reclassificadas à mão, 30 em Outros (R13).
    listarCategorizacaoDasTransacoes: async () => [
      ...Array.from({ length: 150 }, () => ({ categoriaId: 'mercado', categoriaManual: false })),
      ...Array.from({ length: 20 }, () => ({ categoriaId: 'mercado', categoriaManual: true })),
      ...Array.from({ length: 30 }, () => ({ categoriaId: 'outros', categoriaManual: false })),
    ],
  };
}

let banco: AdminEmMemoria;
let service: AdminService;

beforeEach(() => {
  banco = new AdminEmMemoria();
  service = new AdminService(banco.repositorio as AdminRepository);
});

describe('acesso às rotas /admin', () => {
  function verificar(usuario: UsuarioContexto): boolean {
    const contexto = {
      switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
      getHandler: () => AdminController.prototype.listarUsuarios,
      getClass: () => AdminController,
    } as unknown as ExecutionContext;
    return new PapelGuard(new Reflector()).canActivate(contexto);
  }

  it('usuário comum recebe 403 SEM_PERMISSAO', () => {
    expect(() =>
      verificar({
        usuarioId: 'camila',
        papelSistema: 'USUARIO',
        espacoId: 'espaco-camila',
        papelEspaco: 'TITULAR',
      }),
    ).toThrow(expect.objectContaining({ codigo: 'SEM_PERMISSAO' }));
  });

  it('o administrador passa', () => {
    expect(
      verificar({ usuarioId: 'admin', papelSistema: 'ADMIN', espacoId: null, papelEspaco: null }),
    ).toBe(true);
  });
});

describe('PATCH /admin/usuarios/{id}', () => {
  it('altera o plano do espaço do usuário e devolve o usuário sem dado financeiro', async () => {
    const usuario = await service.alterarUsuario('camila', { plano: 'FREE' });
    expect(usuario).toEqual(criarUsuario('camila', 'Camila Duarte', { plano: 'FREE' }));
  });

  it('bloqueia o usuário', async () => {
    const usuario = await service.alterarUsuario('rodrigo', { status: 'BLOQUEADO' });
    expect(usuario.status).toBe<StatusUsuario>('BLOQUEADO');
  });

  it('responde 409 CONFLITO para plano em administrador', async () => {
    await expect(service.alterarUsuario('admin', { plano: 'NORTE_PLUS' })).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
    expect(banco.eventos).toEqual([]);
  });

  it('responde 400 ENTRADA_INVALIDA sem status e sem plano', async () => {
    await expect(service.alterarUsuario('camila', {})).rejects.toMatchObject({
      codigo: 'ENTRADA_INVALIDA',
      detalhes: [
        { campo: 'status', mensagem: 'Informe status ou plano.' },
        { campo: 'plano', mensagem: 'Informe status ou plano.' },
      ],
    });
  });

  it('responde 404 NAO_ENCONTRADO para usuário inexistente', async () => {
    await expect(service.alterarUsuario('ninguem', { status: 'ATIVO' })).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });

  it('rebaixar para Free só muda o plano, sem tocar em conexões nem membros', async () => {
    await service.alterarUsuario('rodrigo', { plano: 'FREE' as Plano });
    expect(banco.eventos).toEqual(['usuario.alterar']);
  });
});

describe('GET /admin/usuarios', () => {
  it('lista por nome, paginado', async () => {
    const pagina = await service.listarUsuarios({ tamanho: 2 });
    expect(pagina.itens.map((usuario) => usuario.nome)).toEqual(['Admin Norte', 'Camila Duarte']);
    expect(pagina.total).toBe(3);
  });

  it('não traz campo financeiro', async () => {
    const pagina = await service.listarUsuarios({});
    for (const usuario of pagina.itens) {
      expect(Object.keys(usuario).filter((campo) => campo.endsWith('Centavos'))).toEqual([]);
    }
  });
});

describe('regras de categorização', () => {
  it('lista pela ordem', async () => {
    expect((await service.listarRegras()).map((regra) => regra.id)).toEqual(['r1', 'r2']);
  });

  it('criar regra só grava a regra, sem recategorizar transações (R7)', async () => {
    await service.criarRegra({ categoriaId: 'mercado', padraoDescricao: 'feira', ordem: 30 });
    expect(banco.eventos).toEqual(['regra.criar']);
  });

  it('responde 404 para categoria inexistente e para regra inexistente', async () => {
    await expect(
      service.criarRegra({ categoriaId: 'nao-existe', padraoDescricao: 'x', ordem: 1 }),
    ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
    await expect(service.apagarRegra('nao-existe')).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });
});

describe('instituições', () => {
  it('o administrador vê todas, inclusive as inativas, por nome', async () => {
    expect((await service.listarInstituicoes()).map((item) => item.nome)).toEqual([
      'Banco Antigo',
      'Banco Solário',
      'Carteira Trocado',
    ]);
  });
});

describe('GET /admin/metricas (R13)', () => {
  it('conta usuários, conexões por instituição e a taxa de categorização automática', async () => {
    expect(await service.obterMetricas()).toEqual({
      usuarios: 3,
      conexoesPorInstituicao: [
        { instituicaoId: 'antiga', nome: 'Banco Antigo', quantidade: 0 },
        { instituicaoId: 'solario', nome: 'Banco Solário', quantidade: 3 },
        { instituicaoId: 'trocado', nome: 'Carteira Trocado', quantidade: 2 },
      ],
      taxaCategorizacaoAutomatica: 75,
    });
  });
});
