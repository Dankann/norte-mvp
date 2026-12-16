import {
  ESCOPOS,
  PRAZOS_MESES,
  type Escopo,
  type Plano,
  type TipoConta,
} from './contratos/enums.js';
import type { DetalheErro } from './contratos/erros.js';
import {
  calcularDiasAteExpirar,
  somarMesesAoInstante,
  verificarInstantePassado,
  type Data,
  type Instante,
} from './datas.js';
import type { ConexaoEntrada } from './entradas.js';
import { recusar, type Recusa } from './erros.js';
import { contarConexoesAtivas, permitirNovaConexaoAtiva, recusarLimiteConexoes } from './planos.js';

/** A tela avisa da expiração quando faltam 15 dias ou menos. */
export const DIAS_AVISO_EXPIRACAO = 15;

export const TIPOS_CONTA_POR_ESCOPO: Readonly<Record<Escopo, readonly TipoConta[]>> = {
  CONTAS: ['CORRENTE', 'POUPANCA'],
  CARTOES: ['CARTAO'],
  INVESTIMENTOS: ['INVESTIMENTO'],
};

type ConexaoSituacao = Pick<ConexaoEntrada, 'status' | 'expiraEm'>;

export function validarEscopos(valores: readonly string[]): DetalheErro[] {
  const validos = ESCOPOS as readonly string[];
  if (valores.length === 0 || valores.some((valor) => !validos.includes(valor))) {
    return [
      {
        campo: 'escopos',
        mensagem: 'Escolha ao menos um escopo entre CONTAS, CARTOES e INVESTIMENTOS.',
      },
    ];
  }
  return [];
}

export function validarPrazoMeses(prazo: number): boolean {
  return (PRAZOS_MESES as readonly number[]).includes(prazo);
}

/** Sem repetição e sempre na ordem `CONTAS,CARTOES,INVESTIMENTOS`. */
export function normalizarEscopos(escopos: readonly Escopo[]): Escopo[] {
  return ESCOPOS.filter((escopo) => escopos.includes(escopo));
}

/** Texto gravado em `conexao.escopos`: `["CARTOES","CONTAS"]` vira `CONTAS,CARTOES`. */
export function serializarEscopos(escopos: readonly Escopo[]): string {
  return normalizarEscopos(escopos).join(',');
}

export function lerEscopos(texto: string): Escopo[] {
  const partes = texto.split(',').map((parte) => parte.trim());
  return ESCOPOS.filter((escopo) => partes.includes(escopo));
}

/** Tipos de conta que a fonte de dados entrega para os escopos consentidos. */
export function listarTiposContaPermitidos(escopos: readonly Escopo[]): TipoConta[] {
  return normalizarEscopos(escopos).flatMap((escopo) => [...TIPOS_CONTA_POR_ESCOPO[escopo]]);
}

/** R6: `expira_em` é o consentimento, ou a renovação, mais `prazoMeses`. */
export function calcularExpiracaoConexao(inicio: Instante, prazoMeses: number): string {
  return somarMesesAoInstante(inicio, prazoMeses);
}

/** Conexão `ATIVA` com `expira_em` no passado, que deve ser gravada como `EXPIRADA`. */
export function verificarConexaoVencida(conexao: ConexaoSituacao, agora: Instante): boolean {
  return conexao.status === 'ATIVA' && verificarInstantePassado(conexao.expiraEm, agora);
}

export function verificarAvisoExpiracao(conexao: ConexaoSituacao, hoje: Data): boolean {
  return (
    conexao.status === 'ATIVA' &&
    calcularDiasAteExpirar(conexao.expiraEm, hoje) <= DIAS_AVISO_EXPIRACAO
  );
}

/**
 * `POST /conexoes`. Instituição inexistente é 404 e fica com o chamador. A ordem das checagens
 * não está na especificação: instituição inativa, conexão repetida e, por fim, limite do plano.
 */
export function avaliarNovaConexao(entrada: {
  plano: Plano;
  instituicaoId: string;
  instituicaoAtiva: boolean;
  conexoes: readonly Pick<ConexaoEntrada, 'instituicaoId' | 'status'>[];
}): Recusa | null {
  if (!entrada.instituicaoAtiva) {
    return recusar('CONFLITO', 'Esta instituição não está disponível para conexão.');
  }
  const repetida = entrada.conexoes.some(
    (conexao) => conexao.status === 'ATIVA' && conexao.instituicaoId === entrada.instituicaoId,
  );
  if (repetida) {
    return recusar('CONFLITO', 'O espaço já tem uma conexão ativa com esta instituição.');
  }
  if (!permitirNovaConexaoAtiva(entrada.plano, contarConexoesAtivas(entrada.conexoes))) {
    return recusarLimiteConexoes();
  }
  return null;
}

/** `POST /conexoes/{id}/renovar`, na ordem da tabela da R6. A conexão vencida já deve estar `EXPIRADA`. */
export function avaliarRenovacao(entrada: {
  conexao: Pick<ConexaoEntrada, 'id' | 'instituicaoId' | 'usuarioId' | 'status'>;
  solicitanteId: string;
  plano: Plano;
  conexoes: readonly Pick<ConexaoEntrada, 'id' | 'instituicaoId' | 'status'>[];
}): Recusa | null {
  const { conexao } = entrada;
  if (conexao.usuarioId !== entrada.solicitanteId) {
    return recusar('SEM_PERMISSAO', 'Só quem deu o consentimento pode renovar a conexão.');
  }
  if (conexao.status === 'REVOGADA') {
    return recusar('CONFLITO', 'Uma conexão revogada não pode ser renovada.');
  }
  if (conexao.status === 'EXPIRADA') {
    if (!permitirNovaConexaoAtiva(entrada.plano, contarConexoesAtivas(entrada.conexoes))) {
      return recusarLimiteConexoes();
    }
    const outraAtiva = entrada.conexoes.some(
      (outra) =>
        outra.id !== conexao.id &&
        outra.status === 'ATIVA' &&
        outra.instituicaoId === conexao.instituicaoId,
    );
    if (outraAtiva) {
      return recusar('CONFLITO', 'O espaço já tem outra conexão ativa com esta instituição.');
    }
  }
  return null;
}

/** `POST /conexoes/{id}/sincronizar`: os dois membros podem, mas só uma conexão `ATIVA` sincroniza. */
export function avaliarSincronizacao(conexao: Pick<ConexaoEntrada, 'status'>): Recusa | null {
  if (conexao.status !== 'ATIVA') {
    return recusar('CONFLITO', 'Só uma conexão ativa pode ser sincronizada.');
  }
  return null;
}

/**
 * `DELETE /conexoes/{id}`: só quem consentiu (R4). Revogar de novo uma conexão já revogada não tem
 * regra na especificação; aqui responde `CONFLITO`.
 */
export function avaliarRevogacao(entrada: {
  conexao: Pick<ConexaoEntrada, 'usuarioId' | 'status'>;
  solicitanteId: string;
}): Recusa | null {
  if (entrada.conexao.usuarioId !== entrada.solicitanteId) {
    return recusar('SEM_PERMISSAO', 'Só quem deu o consentimento pode revogar a conexão.');
  }
  if (entrada.conexao.status === 'REVOGADA') {
    return recusar('CONFLITO', 'Esta conexão já foi revogada.');
  }
  return null;
}
