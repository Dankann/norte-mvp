import {
  TAMANHO_MINIMO_SENHA,
  avaliarLogin,
  montarNomeEspaco,
  normalizarEmail,
  validarSenha,
  type DetalheErro,
  type MeResposta,
} from '@norte/domain';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import { obterMembro } from '../estado';
import {
  autenticar,
  emitirToken,
  falhar,
  falharSeInvalido,
  falharSeRecusado,
  lerCorpo,
  rotaApi,
  textoOuVazio,
  tratar,
} from '../http';

const MENSAGEM_CREDENCIAL_INVALIDA = 'E-mail ou senha inválidos.';
const MENSAGEM_EMAIL_CADASTRADO = 'Este e-mail já está cadastrado.';

/** `POST /auth/cadastro`, `POST /auth/login` e `GET /me`. `DELETE /me` fica com o espaço. */
export function handlersDeAutenticacao(demo: Demonstracao) {
  return [
    http.post(
      rotaApi('/auth/cadastro'),
      tratar(async ({ request }) => {
        const corpo = await lerCorpo(request);
        const nome = textoOuVazio(corpo['nome']).trim();
        const email = normalizarEmail(textoOuVazio(corpo['email']));
        const senha = textoOuVazio(corpo['senha']);
        const detalhes: DetalheErro[] = [];
        if (!nome) {
          detalhes.push({ campo: 'nome', mensagem: 'Informe o nome.' });
        }
        if (!email) {
          detalhes.push({ campo: 'email', mensagem: 'Informe um e-mail válido.' });
        }
        if (!validarSenha(senha)) {
          detalhes.push({
            campo: 'senha',
            mensagem: `A senha precisa ter no mínimo ${TAMANHO_MINIMO_SENHA} caracteres.`,
          });
        }
        falharSeInvalido(detalhes);

        const { estado } = demo;
        if (estado.usuarios.some((usuario) => usuario.email === email)) {
          falhar('CONFLITO', MENSAGEM_EMAIL_CADASTRADO);
        }
        const criadoEm = demo.agora().toISOString();
        const usuarioId = demo.gerarIdRegistro();
        const espacoId = demo.gerarIdRegistro();
        estado.usuarios.push({
          id: usuarioId,
          nome,
          email,
          papelSistema: 'USUARIO',
          status: 'ATIVO',
          senha,
          criadoEm,
        });
        estado.espacos.push({
          id: espacoId,
          nome: montarNomeEspaco(nome),
          plano: 'FREE',
          criadoEm,
        });
        estado.membros.push({ espacoId, usuarioId, papel: 'TITULAR' });
        return HttpResponse.json(emitirToken(usuarioId), { status: 201 });
      }),
    ),

    http.post(
      rotaApi('/auth/login'),
      tratar(async ({ request }) => {
        const corpo = await lerCorpo(request);
        const email = normalizarEmail(textoOuVazio(corpo['email']));
        const senha = textoOuVazio(corpo['senha']);
        const detalhes: DetalheErro[] = [];
        if (!email) {
          detalhes.push({ campo: 'email', mensagem: 'Informe um e-mail válido.' });
        }
        if (!senha) {
          detalhes.push({ campo: 'senha', mensagem: 'Informe a senha.' });
        }
        falharSeInvalido(detalhes);

        const usuario = demo.estado.usuarios.find((item) => item.email === email);
        if (!usuario || usuario.senha !== senha) {
          return falhar('NAO_AUTENTICADO', MENSAGEM_CREDENCIAL_INVALIDA);
        }
        falharSeRecusado(avaliarLogin(usuario.status));
        return HttpResponse.json(emitirToken(usuario.id));
      }),
    ),

    http.get(
      rotaApi('/me'),
      tratar(({ request }) => {
        const { estado } = demo;
        const sessao = autenticar(request, estado);
        const usuario = estado.usuarios.find((item) => item.id === sessao.usuarioId);
        if (!usuario) {
          return falhar('NAO_AUTENTICADO');
        }
        const membro =
          usuario.papelSistema === 'ADMIN' ? undefined : obterMembro(estado, usuario.id);
        const espaco = membro && estado.espacos.find((item) => item.id === membro.espacoId);
        const resposta: MeResposta = {
          usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            papelSistema: usuario.papelSistema,
            status: usuario.status,
            criadoEm: usuario.criadoEm,
          },
          espaco:
            membro && espaco
              ? {
                  id: espaco.id,
                  nome: espaco.nome,
                  plano: espaco.plano,
                  papel: membro.papel,
                  criadoEm: espaco.criadoEm,
                }
              : null,
        };
        return HttpResponse.json(resposta);
      }),
    ),
  ];
}
