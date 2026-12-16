import type { DetalheErro } from './contratos/erros.js';
import type { PapelEspaco, PapelSistema, Plano, StatusConvite } from './contratos/enums.js';
import { somarDiasAoInstante, verificarInstantePassado, type Instante } from './datas.js';
import { MENSAGEM_LIMITE_CONVITE, recusar, type Recusa } from './erros.js';
import { MAXIMO_MEMBROS_ESPACO, permitirConvite } from './planos.js';

export const VALIDADE_CONVITE_DIAS = 7;

export function obterPrimeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

/** "Camila Duarte" gera "Espaço de Camila". */
export function montarNomeEspaco(nomeUsuario: string): string {
  return `Espaço de ${obterPrimeiroNome(nomeUsuario)}`;
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function calcularExpiracaoConvite(criadoEm: Instante): string {
  return somarDiasAoInstante(criadoEm, VALIDADE_CONVITE_DIAS);
}

/** Convite `PENDENTE` vencido, que deve ser gravado como `EXPIRADO` na leitura ou no aceite. */
export function verificarConviteExpirado(
  convite: { status: StatusConvite; expiraEm: Instante },
  agora: Instante,
): boolean {
  return convite.status === 'PENDENTE' && verificarInstantePassado(convite.expiraEm, agora);
}

/** `POST /espaco/convites`, na ordem da tabela da R3. */
export function avaliarCriacaoConvite(entrada: {
  papelSolicitante: PapelEspaco;
  plano: Plano;
  quantidadeMembros: number;
  temConvitePendente: boolean;
}): Recusa | null {
  if (entrada.papelSolicitante !== 'TITULAR') {
    return recusar('SEM_PERMISSAO', 'Só o titular pode convidar.');
  }
  if (!permitirConvite(entrada.plano)) {
    return recusar('LIMITE_PLANO', MENSAGEM_LIMITE_CONVITE);
  }
  if (entrada.quantidadeMembros >= MAXIMO_MEMBROS_ESPACO) {
    return recusar('CONFLITO', 'O espaço já tem dois membros.');
  }
  if (entrada.temConvitePendente) {
    return recusar('CONFLITO', 'O espaço já tem um convite pendente.');
  }
  return null;
}

export type ResultadoAceiteConvite =
  { acao: 'CRIAR_USUARIO' } | { acao: 'MUDAR_DE_ESPACO' } | { recusa: Recusa };

/**
 * `POST /convites/{token}/aceitar`. Token inexistente é 404 e fica com o chamador, que também já
 * gravou como `EXPIRADO` o convite vencido. `solicitante` é nulo quando a chamada vem sem token de
 * acesso, de quem envia `{ nome, senha }`.
 */
export function avaliarAceiteConvite(entrada: {
  convite: { status: StatusConvite; email: string };
  solicitante: {
    email: string;
    unicoMembroDoEspaco: boolean;
    temConexaoAtiva: boolean;
    /** Quem aceita já está no espaço do convite: aceitar apagaria o próprio espaço. */
    membroDoEspacoDoConvite: boolean;
  } | null;
  emailDoConviteJaCadastrado: boolean;
}): ResultadoAceiteConvite {
  if (entrada.convite.status !== 'PENDENTE') {
    return { recusa: recusar('CONFLITO', 'Este convite já foi aceito ou expirou.') };
  }
  const { solicitante } = entrada;
  if (solicitante === null) {
    // Quem já tem conta aceita com o próprio token; a especificação não cobre este caso.
    if (entrada.emailDoConviteJaCadastrado) {
      return {
        recusa: recusar('CONFLITO', 'Este e-mail já tem conta. Entre para aceitar o convite.'),
      };
    }
    return { acao: 'CRIAR_USUARIO' };
  }
  if (normalizarEmail(solicitante.email) !== normalizarEmail(entrada.convite.email)) {
    return { recusa: recusar('SEM_PERMISSAO', 'O convite é para outro e-mail.') };
  }
  if (solicitante.membroDoEspacoDoConvite) {
    return { recusa: recusar('CONFLITO', 'Você já é membro deste espaço.') };
  }
  if (!solicitante.unicoMembroDoEspaco || solicitante.temConexaoAtiva) {
    return {
      recusa: recusar(
        'CONFLITO',
        'Para aceitar, você precisa ser o único membro do seu espaço e não ter conexão ativa.',
      ),
    };
  }
  return { acao: 'MUDAR_DE_ESPACO' };
}

/** `DELETE /espaco/membros/{usuarioId}`: só o titular remove, e só o segundo titular sai. */
export function avaliarRemocaoMembro(entrada: {
  papelSolicitante: PapelEspaco;
  /** Papel do alvo no espaço do solicitante; nulo quando ele não é membro. */
  papelAlvo: PapelEspaco | null;
}): Recusa | null {
  if (entrada.papelSolicitante !== 'TITULAR') {
    return recusar('SEM_PERMISSAO', 'Só o titular pode remover um membro.');
  }
  if (entrada.papelAlvo === null) {
    return recusar('NAO_ENCONTRADO');
  }
  if (entrada.papelAlvo !== 'SEGUNDO_TITULAR') {
    return recusar('CONFLITO', 'Só o segundo titular pode ser removido.');
  }
  return null;
}

export type DecisaoExclusaoConta =
  | { modo: 'APAGAR_ESPACO' }
  | { modo: 'SAIR_DO_ESPACO'; promoverOutroMembro: boolean }
  | { recusa: Recusa };

/** R15: o que `DELETE /me` faz. O administrador recebe 403. */
export function decidirExclusaoConta(entrada: {
  papelSistema: PapelSistema;
  papelEspaco: PapelEspaco | null;
  quantidadeMembros: number;
}): DecisaoExclusaoConta {
  if (entrada.papelSistema === 'ADMIN' || entrada.papelEspaco === null) {
    return { recusa: recusar('SEM_PERMISSAO') };
  }
  if (entrada.quantidadeMembros <= 1) {
    return { modo: 'APAGAR_ESPACO' };
  }
  return { modo: 'SAIR_DO_ESPACO', promoverOutroMembro: entrada.papelEspaco === 'TITULAR' };
}

/**
 * Aceite de quem ainda não tem conta: nome e senha são obrigatórios. O tamanho da senha fica com a
 * validação de entrada.
 */
export function validarAceiteNovoUsuario(dados: { nome?: string; senha?: string }): DetalheErro[] {
  const detalhes: DetalheErro[] = [];
  if (!dados.nome?.trim()) {
    detalhes.push({ campo: 'nome', mensagem: 'Informe o nome.' });
  }
  if (dados.senha === undefined) {
    detalhes.push({ campo: 'senha', mensagem: 'Informe a senha.' });
  }
  return detalhes;
}
