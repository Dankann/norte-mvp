import type { DataHora } from './comum.js';
import type { PapelEspaco, PapelSistema, Plano, StatusUsuario } from './enums.js';

/** `POST /auth/cadastro` */
export interface CadastroRequisicao {
  nome: string;
  email: string;
  senha: string;
}

/** `POST /auth/login` */
export interface LoginRequisicao {
  email: string;
  senha: string;
}

/** Resposta de cadastro, login e aceite de convite. */
export interface TokenResposta {
  token: string;
}

export interface UsuarioResposta {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  status: StatusUsuario;
  criadoEm: DataHora;
}

export interface EspacoDoUsuarioResposta {
  id: string;
  nome: string;
  plano: Plano;
  papel: PapelEspaco;
  criadoEm: DataHora;
}

/** `GET /me`. Para o administrador, `espaco` é nulo. */
export interface MeResposta {
  usuario: UsuarioResposta;
  espaco: EspacoDoUsuarioResposta | null;
}
