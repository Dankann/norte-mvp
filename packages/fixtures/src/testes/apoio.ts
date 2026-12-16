// Apoio dos testes da carga. Fica fora do build.
import { somarDias, type Data } from '@norte/domain';
import { montarEstadoDeDemonstracao, type EstadoDemonstracao } from '../demonstracao.js';

/** Todos os dias de 2027 e de 2028, que é bissexto: 731 datas. */
export function listarDiasDe2027e2028(): Data[] {
  const dias: Data[] = [];
  for (let dia = '2027-01-01'; dia <= '2028-12-31'; dia = somarDias(dia, 1)) {
    dias.push(dia);
  }
  return dias;
}

/** Dias 1, últimos dias de meses de 28, 29, 30 e 31 dias, fevereiro e virada de ano. */
export const DIAS_DE_BORDA: readonly Data[] = [
  '2026-12-15',
  '2026-12-31',
  '2027-01-01',
  '2027-01-31',
  '2027-02-01',
  '2027-02-28',
  '2027-03-01',
  '2027-03-31',
  '2027-04-30',
  '2027-12-31',
  '2028-01-01',
  '2028-02-28',
  '2028-02-29',
  '2028-03-01',
  '2028-09-30',
  '2028-12-31',
];

/** Meio-dia em São Paulo do dia pedido, para o instante cair no mesmo dia nos dois fusos. */
export function obterInstanteDoDia(dia: Data): string {
  return `${dia}T15:00:00.000Z`;
}

export function criarGeradorDeIds(): () => string {
  let contador = 0;
  return () => {
    contador += 1;
    return `90000000-0000-4000-8000-${String(contador).padStart(12, '0')}`;
  };
}

const estados = new Map<Data, EstadoDemonstracao>();

/** Estado inicial da demonstração montado com hoje no dia pedido. Guardado por dia. */
export function obterEstadoDoDia(dia: Data): EstadoDemonstracao {
  let estado = estados.get(dia);
  if (!estado) {
    estado = montarEstadoDeDemonstracao({
      agora: obterInstanteDoDia(dia),
      gerarId: criarGeradorDeIds(),
    });
    estados.set(dia, estado);
  }
  return estado;
}
