import {
  NOME_CATEGORIA_OUTROS,
  PLANOS,
  STATUS_USUARIO,
  TIPOS_INSTITUICAO,
  avaliarAlteracaoUsuarioAdmin,
  montarMetricas,
  normalizarPaginacao,
  ordenarPorNome,
  ordenarRegras,
  paginar,
  validarAlteracaoUsuarioAdmin,
  validarPaginacao,
  type AlterarUsuarioAdminRequisicao,
  type DetalheErro,
  type InstituicaoResposta,
  type Plano,
  type RegraCategorizacaoResposta,
  type RegraEntrada,
  type StatusUsuario,
  type TipoInstituicao,
  type UsuarioAdminResposta,
} from '@norte/domain';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import { obterCategoria, obterMembro, type EstadoMemoria, type UsuarioMemoria } from '../estado';
import {
  autenticarAdmin,
  falhar,
  falharSeInvalido,
  falharSeRecusado,
  lerCorpo,
  lerNumero,
  rotaApi,
  semConteudo,
  tratar,
} from '../http';
import { remover } from '../operacoes';

const MENSAGEM_CATEGORIA_REPETIDA = 'Já existe uma categoria com este nome.';
const MENSAGEM_TIPO = 'tipo precisa ser BANCO, CARTEIRA ou CORRETORA.';

function responderUsuario(estado: EstadoMemoria, usuario: UsuarioMemoria): UsuarioAdminResposta {
  const membro = obterMembro(estado, usuario.id);
  const espaco = membro && estado.espacos.find((item) => item.id === membro.espacoId);
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papelSistema: usuario.papelSistema,
    status: usuario.status,
    criadoEm: usuario.criadoEm,
    espacoId: espaco?.id ?? null,
    espaco: espaco?.nome ?? null,
    papelEspaco: membro?.papel ?? null,
    plano: espaco?.plano ?? null,
  };
}

function responderRegra(estado: EstadoMemoria, regra: RegraEntrada): RegraCategorizacaoResposta {
  return { ...regra, categoria: obterCategoria(estado, regra.categoriaId)?.nome ?? '' };
}

function lerNome(valor: unknown, detalhes: DetalheErro[]): string {
  const nome = typeof valor === 'string' ? valor.trim() : '';
  if (!nome) {
    detalhes.push({ campo: 'nome', mensagem: 'Informe o nome.' });
  }
  return nome;
}

/** Rotas `/admin`: catálogo, usuários e métricas (R13), só para o administrador. */
export function handlersDeAdmin(demo: Demonstracao) {
  const exigirAdmin = (request: Request) => autenticarAdmin(request, demo.estado);

  return [
    http.get(
      rotaApi('/admin/instituicoes'),
      tratar(({ request }) => {
        exigirAdmin(request);
        return HttpResponse.json(ordenarPorNome(demo.estado.instituicoes));
      }),
    ),

    http.post(
      rotaApi('/admin/instituicoes'),
      tratar(async ({ request }) => {
        exigirAdmin(request);
        const corpo = await lerCorpo(request);
        const detalhes: DetalheErro[] = [];
        const nome = lerNome(corpo['nome'], detalhes);
        const tipo = corpo['tipo'];
        if (!(TIPOS_INSTITUICAO as readonly unknown[]).includes(tipo)) {
          detalhes.push({ campo: 'tipo', mensagem: MENSAGEM_TIPO });
        }
        falharSeInvalido(detalhes);
        const instituicao: InstituicaoResposta = {
          id: demo.gerarIdRegistro(),
          nome,
          tipo: tipo as TipoInstituicao,
          ativa: typeof corpo['ativa'] === 'boolean' ? corpo['ativa'] : true,
        };
        demo.estado.instituicoes.push(instituicao);
        return HttpResponse.json(instituicao, { status: 201 });
      }),
    ),

    http.patch(
      rotaApi('/admin/instituicoes/:id'),
      tratar(async ({ request, params }) => {
        exigirAdmin(request);
        const corpo = await lerCorpo(request);
        const instituicao =
          demo.estado.instituicoes.find((item) => item.id === params['id']) ??
          falhar('NAO_ENCONTRADO');
        if (typeof corpo['nome'] === 'string') {
          instituicao.nome = corpo['nome'];
        }
        if ((TIPOS_INSTITUICAO as readonly unknown[]).includes(corpo['tipo'])) {
          instituicao.tipo = corpo['tipo'] as TipoInstituicao;
        }
        if (typeof corpo['ativa'] === 'boolean') {
          instituicao.ativa = corpo['ativa'];
        }
        return HttpResponse.json(instituicao);
      }),
    ),

    http.get(
      rotaApi('/admin/categorias'),
      tratar(({ request }) => {
        exigirAdmin(request);
        return HttpResponse.json(ordenarPorNome(demo.estado.categorias));
      }),
    ),

    http.post(
      rotaApi('/admin/categorias'),
      tratar(async ({ request }) => {
        exigirAdmin(request);
        const detalhes: DetalheErro[] = [];
        const nome = lerNome((await lerCorpo(request))['nome'], detalhes);
        falharSeInvalido(detalhes);
        if (demo.estado.categorias.some((categoria) => categoria.nome === nome)) {
          falhar('CONFLITO', MENSAGEM_CATEGORIA_REPETIDA);
        }
        const categoria = { id: demo.gerarIdRegistro(), nome };
        demo.estado.categorias.push(categoria);
        return HttpResponse.json(categoria, { status: 201 });
      }),
    ),

    http.patch(
      rotaApi('/admin/categorias/:id'),
      tratar(async ({ request, params }) => {
        exigirAdmin(request);
        const detalhes: DetalheErro[] = [];
        const nome = lerNome((await lerCorpo(request))['nome'], detalhes);
        falharSeInvalido(detalhes);
        const categoria =
          demo.estado.categorias.find((item) => item.id === params['id']) ??
          falhar('NAO_ENCONTRADO');
        if (demo.estado.categorias.some((item) => item.id !== categoria.id && item.nome === nome)) {
          falhar('CONFLITO', MENSAGEM_CATEGORIA_REPETIDA);
        }
        categoria.nome = nome;
        return HttpResponse.json(categoria);
      }),
    ),

    http.get(
      rotaApi('/admin/regras-categorizacao'),
      tratar(({ request }) => {
        exigirAdmin(request);
        return HttpResponse.json(
          ordenarRegras(demo.estado.regras).map((regra) => responderRegra(demo.estado, regra)),
        );
      }),
    ),

    http.post(
      rotaApi('/admin/regras-categorizacao'),
      tratar(async ({ request }) => {
        exigirAdmin(request);
        const corpo = await lerCorpo(request);
        const detalhes: DetalheErro[] = [];
        const { categoriaId, padraoDescricao, ordem } = corpo;
        if (typeof categoriaId !== 'string' || !categoriaId) {
          detalhes.push({ campo: 'categoriaId', mensagem: 'Informe o id da categoria.' });
        }
        if (typeof padraoDescricao !== 'string' || !padraoDescricao) {
          detalhes.push({ campo: 'padraoDescricao', mensagem: 'Informe o padrão da descrição.' });
        }
        if (typeof ordem !== 'number' || !Number.isInteger(ordem) || ordem < 0) {
          detalhes.push({ campo: 'ordem', mensagem: 'ordem precisa ser um número inteiro.' });
        }
        falharSeInvalido(detalhes);
        const categoria =
          obterCategoria(demo.estado, String(categoriaId)) ??
          falhar('NAO_ENCONTRADO', 'Categoria não encontrada.');
        const regra: RegraEntrada = {
          id: demo.gerarIdRegistro(),
          categoriaId: categoria.id,
          padraoDescricao: String(padraoDescricao),
          ordem: Number(ordem),
        };
        demo.estado.regras.push(regra);
        return HttpResponse.json(responderRegra(demo.estado, regra), { status: 201 });
      }),
    ),

    http.delete(
      rotaApi('/admin/regras-categorizacao/:id'),
      tratar(({ request, params }) => {
        exigirAdmin(request);
        if (!demo.estado.regras.some((regra) => regra.id === params['id'])) {
          falhar('NAO_ENCONTRADO');
        }
        remover(demo.estado.regras, (regra) => regra.id === params['id']);
        return semConteudo();
      }),
    ),

    http.get(
      rotaApi('/admin/usuarios'),
      tratar(({ request }) => {
        exigirAdmin(request);
        const url = new URL(request.url);
        const consulta = { pagina: lerNumero(url, 'pagina'), tamanho: lerNumero(url, 'tamanho') };
        falharSeInvalido(validarPaginacao(consulta));
        const usuarios = demo.estado.usuarios.map((usuario) =>
          responderUsuario(demo.estado, usuario),
        );
        return HttpResponse.json(paginar(ordenarPorNome(usuarios), normalizarPaginacao(consulta)));
      }),
    ),

    http.patch(
      rotaApi('/admin/usuarios/:id'),
      tratar(async ({ request, params }) => {
        const { estado } = demo;
        exigirAdmin(request);
        const corpo = await lerCorpo(request);
        const alteracao: AlterarUsuarioAdminRequisicao = {};
        const detalhes: DetalheErro[] = [];
        if (corpo['status'] !== undefined) {
          if ((STATUS_USUARIO as readonly unknown[]).includes(corpo['status'])) {
            alteracao.status = corpo['status'] as StatusUsuario;
          } else {
            detalhes.push({ campo: 'status', mensagem: 'status precisa ser ATIVO ou BLOQUEADO.' });
          }
        }
        if (corpo['plano'] !== undefined) {
          if ((PLANOS as readonly unknown[]).includes(corpo['plano'])) {
            alteracao.plano = corpo['plano'] as Plano;
          } else {
            detalhes.push({ campo: 'plano', mensagem: 'plano precisa ser FREE ou NORTE_PLUS.' });
          }
        }
        falharSeInvalido(detalhes);

        const usuario =
          estado.usuarios.find((item) => item.id === params['id']) ?? falhar('NAO_ENCONTRADO');
        falharSeInvalido(validarAlteracaoUsuarioAdmin(alteracao));
        falharSeRecusado(avaliarAlteracaoUsuarioAdmin(usuario.papelSistema, alteracao));
        const membro = obterMembro(estado, usuario.id);
        const espaco = membro && estado.espacos.find((item) => item.id === membro.espacoId);
        if (alteracao.plano !== undefined && !espaco) {
          falhar('CONFLITO', 'O usuário não tem espaço.');
        }
        if (alteracao.status !== undefined) {
          usuario.status = alteracao.status;
        }
        if (alteracao.plano !== undefined && espaco) {
          espaco.plano = alteracao.plano;
        }
        return HttpResponse.json(responderUsuario(estado, usuario));
      }),
    ),

    http.get(
      rotaApi('/admin/metricas'),
      tratar(({ request }) => {
        const { estado } = demo;
        exigirAdmin(request);
        return HttpResponse.json(
          montarMetricas({
            quantidadeUsuarios: estado.usuarios.length,
            instituicoes: ordenarPorNome(estado.instituicoes),
            conexoes: estado.conexoes,
            transacoes: estado.transacoes,
            categoriaOutrosId:
              estado.categorias.find((categoria) => categoria.nome === NOME_CATEGORIA_OUTROS)?.id ??
              '',
          }),
        );
      }),
    ),
  ];
}
