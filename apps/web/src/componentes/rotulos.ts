import type { PapelEspaco, Plano } from '@norte/domain';

export const ROTULO_PLANO: Readonly<Record<Plano, string>> = {
  FREE: 'Free',
  NORTE_PLUS: 'Norte+',
};

export const ROTULO_PAPEL_ESPACO: Readonly<Record<PapelEspaco, string>> = {
  TITULAR: 'Titular',
  SEGUNDO_TITULAR: 'Segundo titular',
};
