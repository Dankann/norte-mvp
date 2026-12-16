import {
  FUSO_HORARIO,
  converterInstanteEmData,
  validarData,
  type Data,
  type DataHora,
  type Instante,
} from '@norte/domain';

// O domínio não tem formatação de data para a tela; aqui só se reordena o texto que ele produz.

/** "2026-12-15" vira "15/12/2026". */
export function formatarData(data: Data): string {
  if (!validarData(data)) {
    throw new RangeError(`Data inválida: ${data}`);
  }
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Data e hora da API, mostrada como a data do dia em São Paulo. */
export function formatarDataDoInstante(instante: Instante): string {
  return formatarData(converterInstanteEmData(instante));
}

const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_HORARIO,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Dia e hora de um registro da API no horário de São Paulo, como "15/12/2026, 12:04". */
export function formatarDataHora(instante: DataHora): string {
  return formatadorDataHora.format(new Date(instante));
}
