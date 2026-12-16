import type { DataHora } from './comum.js';
import type { PapelEspaco, Plano, StatusConvite } from './enums.js';

export interface MembroResposta {
  usuarioId: string;
  nome: string;
  email: string;
  papel: PapelEspaco;
}

/** O token entra na resposta porque a tela monta o link para o titular copiar. */
export interface ConviteResposta {
  id: string;
  email: string;
  token: string;
  status: StatusConvite;
  expiraEm: DataHora;
}

/** `GET /espaco` */
export interface EspacoResposta {
  id: string;
  nome: string;
  plano: Plano;
  criadoEm: DataHora;
  membros: MembroResposta[];
  convites: ConviteResposta[];
}

/** `POST /espaco/convites`, que responde 201 com `ConviteResposta`. */
export interface CriarConviteRequisicao {
  email: string;
}

/** `POST /convites/{token}/aceitar` de quem ainda não tem conta. Quem já tem envia corpo vazio. */
export interface AceitarConviteNovoUsuarioRequisicao {
  nome: string;
  senha: string;
}

export type AceitarConviteRequisicao = AceitarConviteNovoUsuarioRequisicao | Record<string, never>;
