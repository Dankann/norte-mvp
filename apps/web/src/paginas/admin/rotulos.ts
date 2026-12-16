import { PLANOS, TIPOS_INSTITUICAO, type PapelSistema, type StatusUsuario } from '@norte/domain';
import { ROTULO_PLANO, ROTULO_TIPO_INSTITUICAO } from '../../componentes/rotulos';

export const ROTULO_STATUS_USUARIO: Readonly<Record<StatusUsuario, string>> = {
  ATIVO: 'Ativo',
  BLOQUEADO: 'Bloqueado',
};

export const ROTULO_PAPEL_SISTEMA: Readonly<Record<PapelSistema, string>> = {
  USUARIO: 'Usuário',
  ADMIN: 'Administrador',
};

export const OPCOES_TIPO_INSTITUICAO = TIPOS_INSTITUICAO.map((tipo) => ({
  valor: tipo,
  rotulo: ROTULO_TIPO_INSTITUICAO[tipo],
}));

export const OPCOES_PLANO = PLANOS.map((plano) => ({
  valor: plano,
  rotulo: ROTULO_PLANO[plano],
}));
