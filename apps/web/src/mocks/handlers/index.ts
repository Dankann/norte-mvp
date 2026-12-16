import { http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import { responderErro, rotaApi } from '../http';
import { handlersDeAdmin } from './admin';
import { handlersDeAutenticacao } from './autenticacao';
import { handlersDeConexoes } from './conexoes';
import { handlersDoEspaco } from './espaco';
import { handlersFinanceiros } from './financeiro';
import { handlersDePrivacidade } from './privacidade';

/**
 * As 40 rotas da API sobre o estado da aba. O último handler responde 404 a qualquer outro pedido
 * para `/api/v1`, como a API faz com rota inexistente, para que nada siga para a rede.
 */
export function criarHandlers(demo: Demonstracao) {
  return [
    ...handlersDeAutenticacao(demo),
    ...handlersDeConexoes(demo),
    ...handlersFinanceiros(demo),
    ...handlersDoEspaco(demo),
    ...handlersDePrivacidade(demo),
    ...handlersDeAdmin(demo),
    http.all(rotaApi('/*'), () => responderErro('NAO_ENCONTRADO')),
  ];
}
