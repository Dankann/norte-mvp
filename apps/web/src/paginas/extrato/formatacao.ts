import { converterInstanteEmData, FUSO_HORARIO, type Data, type DataHora } from '@norte/domain';

/** "2026-12-15" vira "15/12/2026". */
export function formatarData(data: Data): string {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

/** O dia de um instante ISO no calendário de São Paulo, como "15/12/2026". */
export function formatarDiaDoInstante(instante: DataHora): string {
  return formatarData(converterInstanteEmData(instante));
}

const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_HORARIO,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Dia e hora de um instante ISO em São Paulo, como "15/12/2026, 12:04". */
export function formatarDataHora(instante: DataHora): string {
  return formatadorDataHora.format(new Date(instante));
}
