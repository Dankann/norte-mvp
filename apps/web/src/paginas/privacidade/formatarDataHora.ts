import { FUSO_HORARIO, type DataHora } from '@norte/domain';

const formatador = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_HORARIO,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Dia e hora de um registro da API no horário de São Paulo, como "15/12/2026, 12:04". */
export function formatarDataHora(instante: DataHora): string {
  return formatador.format(new Date(instante));
}
