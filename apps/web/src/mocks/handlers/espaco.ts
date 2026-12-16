import {
  TAMANHO_MINIMO_SENHA,
  avaliarAceiteConvite,
  avaliarAcessoFinanceiro,
  avaliarCriacaoConvite,
  avaliarRemocaoMembro,
  calcularExpiracaoConvite,
  contarConexoesAtivas,
  decidirExclusaoConta,
  montarNomeEspaco,
  normalizarEmail,
  ordenarConexoes,
  ordenarConvites,
  ordenarMembros,
  validarAceiteNovoUsuario,
  validarSenha,
  verificarConviteExpirado,
  type ConviteResposta,
  type EspacoResposta,
} from '@norte/domain';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import {
  listarConexoesDoEspaco,
  listarMembros,
  obterUsuario,
  registrarAuditoria,
  type ConviteMemoria,
} from '../estado';
import {
  autenticar,
  autenticarMembro,
  emitirToken,
  falhar,
  falharSeInvalido,
  falharSeRecusado,
  lerCorpo,
  rotaApi,
  semConteudo,
  temAutorizacao,
  textoOuVazio,
  tratar,
  type Sessao,
} from '../http';
import {
  apagarEspaco,
  excluirConexaoPorInteiro,
  marcarConexoesVencidas,
  marcarConvitesVencidos,
  remover,
  revogarConexao,
} from '../operacoes';

const BYTES_TOKEN_CONVITE = 32;

/** 32 bytes aleatórios em base64url, como o token de convite da API. */
function gerarTokenConvite(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(BYTES_TOKEN_CONVITE));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function responderConvite({ id, email, token, status, expiraEm }: ConviteMemoria): ConviteResposta {
  return { id, email, token, status, expiraEm };
}

/** Espaço e convites (R3), remoção do segundo titular e exclusão de conta (R15), em memória. */
export function handlersDoEspaco(demo: Demonstracao) {
  const listarConvites = (espacoId: string) => {
    marcarConvitesVencidos(demo, espacoId);
    return ordenarConvites(demo.estado.convites.filter((convite) => convite.espacoId === espacoId));
  };

  const registrarAceite = (convite: ConviteMemoria, usuarioId: string) => {
    convite.status = 'ACEITO';
    registrarAuditoria(
      demo.estado,
      {
        espacoId: convite.espacoId,
        usuarioId,
        acao: 'CONVITE_ACEITO',
        detalhe: normalizarEmail(convite.email),
      },
      demo.agora(),
      demo.gerarIdRegistro,
    );
  };

  /** Quem já tem conta e envia o próprio token: as condições da tabela de aceite da R3. */
  const montarSolicitante = (sessao: Sessao, convite: ConviteMemoria) => {
    falharSeRecusado(avaliarAcessoFinanceiro(sessao.papelSistema));
    const { espacoId } = sessao;
    if (espacoId === null) {
      return falhar('SEM_PERMISSAO');
    }
    const usuario = obterUsuario(demo.estado, sessao.usuarioId) ?? falhar('NAO_AUTENTICADO');
    marcarConexoesVencidas(demo, espacoId);
    return {
      usuarioId: usuario.id,
      espacoId,
      email: usuario.email,
      unicoMembroDoEspaco: listarMembros(demo.estado, espacoId).length === 1,
      temConexaoAtiva: contarConexoesAtivas(listarConexoesDoEspaco(demo.estado, espacoId)) > 0,
      membroDoEspacoDoConvite: espacoId === convite.espacoId,
    };
  };

  return [
    http.get(
      rotaApi('/espaco'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const espaco =
          demo.estado.espacos.find((item) => item.id === espacoId) ?? falhar('NAO_ENCONTRADO');
        const resposta: EspacoResposta = {
          ...espaco,
          membros: ordenarMembros(listarMembros(demo.estado, espacoId)),
          convites: listarConvites(espacoId).map(responderConvite),
        };
        return HttpResponse.json(resposta);
      }),
    ),

    http.post(
      rotaApi('/espaco/convites'),
      tratar(async ({ request }) => {
        const { estado } = demo;
        const sessao = autenticarMembro(request, estado);
        const email = normalizarEmail(textoOuVazio((await lerCorpo(request))['email']));
        if (!email.includes('@')) {
          falharSeInvalido([{ campo: 'email', mensagem: 'Informe um e-mail válido.' }]);
        }
        const espaco =
          estado.espacos.find((item) => item.id === sessao.espacoId) ?? falhar('NAO_ENCONTRADO');
        falharSeRecusado(
          avaliarCriacaoConvite({
            papelSolicitante: sessao.papelEspaco,
            plano: espaco.plano,
            quantidadeMembros: listarMembros(estado, espaco.id).length,
            temConvitePendente: listarConvites(espaco.id).some(
              (convite) => convite.status === 'PENDENTE',
            ),
          }),
        );
        const agora = demo.agora();
        const convite: ConviteMemoria = {
          id: demo.gerarIdRegistro(),
          espacoId: espaco.id,
          email,
          token: gerarTokenConvite(),
          status: 'PENDENTE',
          expiraEm: calcularExpiracaoConvite(agora),
        };
        estado.convites.push(convite);
        registrarAuditoria(
          estado,
          {
            espacoId: espaco.id,
            usuarioId: sessao.usuarioId,
            acao: 'CONVITE_CRIADO',
            detalhe: email,
          },
          agora,
          demo.gerarIdRegistro,
        );
        return HttpResponse.json(responderConvite(convite), { status: 201 });
      }),
    ),

    http.post(
      rotaApi('/convites/:token/aceitar'),
      tratar(async ({ request, params }) => {
        const { estado } = demo;
        const sessao = temAutorizacao(request) ? autenticar(request, estado) : null;
        const corpo = await lerCorpo(request);
        const nome = typeof corpo['nome'] === 'string' ? corpo['nome'] : undefined;
        const senha = typeof corpo['senha'] === 'string' ? corpo['senha'] : undefined;
        if (senha !== undefined && !validarSenha(senha)) {
          falharSeInvalido([
            {
              campo: 'senha',
              mensagem: `A senha precisa ter no mínimo ${TAMANHO_MINIMO_SENHA} caracteres.`,
            },
          ]);
        }

        const convite =
          estado.convites.find((item) => item.token === params['token']) ??
          falhar('NAO_ENCONTRADO', 'Convite não encontrado.');
        if (verificarConviteExpirado(convite, demo.agora())) {
          convite.status = 'EXPIRADO';
        }
        const solicitante = sessao ? montarSolicitante(sessao, convite) : null;
        const resultado = avaliarAceiteConvite({
          convite,
          solicitante,
          emailDoConviteJaCadastrado:
            solicitante !== null ||
            estado.usuarios.some((usuario) => usuario.email === normalizarEmail(convite.email)),
        });
        if ('recusa' in resultado) {
          return falhar(resultado.recusa.codigo, resultado.recusa.mensagem);
        }

        let usuarioId: string;
        if (solicitante) {
          apagarEspaco(demo, solicitante.espacoId);
          estado.membros.push({
            espacoId: convite.espacoId,
            usuarioId: solicitante.usuarioId,
            papel: 'SEGUNDO_TITULAR',
          });
          usuarioId = solicitante.usuarioId;
        } else {
          falharSeInvalido(validarAceiteNovoUsuario({ nome, senha }));
          usuarioId = demo.gerarIdRegistro();
          estado.usuarios.push({
            id: usuarioId,
            nome: String(nome).trim(),
            email: normalizarEmail(convite.email),
            papelSistema: 'USUARIO',
            status: 'ATIVO',
            senha: String(senha),
            criadoEm: demo.agora().toISOString(),
          });
          estado.membros.push({
            espacoId: convite.espacoId,
            usuarioId,
            papel: 'SEGUNDO_TITULAR',
          });
        }
        registrarAceite(convite, usuarioId);
        return HttpResponse.json(emitirToken(usuarioId));
      }),
    ),

    http.delete(
      rotaApi('/espaco/membros/:usuarioId'),
      tratar(({ request, params }) => {
        const { estado } = demo;
        const sessao = autenticarMembro(request, estado);
        const { espacoId } = sessao;
        const alvo =
          listarMembros(estado, espacoId).find(
            (membro) => membro.usuarioId === params['usuarioId'],
          ) ?? null;
        falharSeRecusado(
          avaliarRemocaoMembro({
            papelSolicitante: sessao.papelEspaco,
            papelAlvo: alvo?.papel ?? null,
          }),
        );
        if (!alvo) {
          return falhar('NAO_ENCONTRADO');
        }
        const consentidas = ordenarConexoes(listarConexoesDoEspaco(estado, espacoId)).filter(
          (conexao) => conexao.usuarioId === alvo.usuarioId && conexao.status !== 'REVOGADA',
        );
        for (const conexao of consentidas) {
          revogarConexao(demo, conexao, sessao.usuarioId);
        }
        remover(
          estado.membros,
          (membro) => membro.espacoId === espacoId && membro.usuarioId === alvo.usuarioId,
        );
        const agora = demo.agora();
        const novoEspacoId = demo.gerarIdRegistro();
        estado.espacos.push({
          id: novoEspacoId,
          nome: montarNomeEspaco(alvo.nome),
          plano: 'FREE',
          criadoEm: agora.toISOString(),
        });
        estado.membros.push({
          espacoId: novoEspacoId,
          usuarioId: alvo.usuarioId,
          papel: 'TITULAR',
        });
        registrarAuditoria(
          estado,
          { espacoId, usuarioId: sessao.usuarioId, acao: 'MEMBRO_REMOVIDO', detalhe: alvo.nome },
          agora,
          demo.gerarIdRegistro,
        );
        demo.recalcularAlertas(espacoId);
        return semConteudo();
      }),
    ),

    http.delete(
      rotaApi('/me'),
      tratar(({ request }) => {
        const { estado } = demo;
        const sessao = autenticar(request, estado);
        falharSeRecusado(avaliarAcessoFinanceiro(sessao.papelSistema));
        const membros = sessao.espacoId ? listarMembros(estado, sessao.espacoId) : [];
        const decisao = decidirExclusaoConta({
          papelSistema: sessao.papelSistema,
          papelEspaco: sessao.papelEspaco,
          quantidadeMembros: membros.length,
        });
        if ('recusa' in decisao) {
          return falhar(decisao.recusa.codigo, decisao.recusa.mensagem);
        }
        const { usuarioId, espacoId } = sessao;
        const usuario = obterUsuario(estado, usuarioId);
        if (!usuario || espacoId === null) {
          return falhar('NAO_AUTENTICADO');
        }

        // As conexões que ele consentiu saem por inteiro, inclusive as revogadas de outro espaço.
        for (const conexao of estado.conexoes.filter((item) => item.usuarioId === usuarioId)) {
          excluirConexaoPorInteiro(demo, conexao);
        }
        if (decisao.modo === 'APAGAR_ESPACO') {
          apagarEspaco(demo, espacoId);
        } else {
          remover(
            estado.membros,
            (membro) => membro.espacoId === espacoId && membro.usuarioId === usuarioId,
          );
          const outro = membros.find((membro) => membro.usuarioId !== usuarioId);
          const vinculo =
            outro && estado.membros.find((membro) => membro.usuarioId === outro.usuarioId);
          if (decisao.promoverOutroMembro && vinculo) {
            vinculo.papel = 'TITULAR';
          }
        }
        for (const registro of estado.auditoria) {
          if (registro.usuarioId === usuarioId) {
            registro.usuarioId = null;
          }
        }
        if (decisao.modo === 'SAIR_DO_ESPACO') {
          registrarAuditoria(
            estado,
            { espacoId, usuarioId: null, acao: 'CONTA_EXCLUIDA', detalhe: usuario.nome },
            demo.agora(),
            demo.gerarIdRegistro,
          );
        }
        remover(estado.usuarios, (item) => item.id === usuarioId);
        if (decisao.modo === 'SAIR_DO_ESPACO') {
          demo.recalcularAlertas(espacoId);
        }
        return semConteudo();
      }),
    ),
  ];
}
