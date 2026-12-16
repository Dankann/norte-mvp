export const FUSO_HORARIO = 'America/Sao_Paulo';

/** Data de calendário no formato `AAAA-MM-DD`. */
export type Data = string;

/** Mês no formato `AAAA-MM`. */
export type Mes = string;

/** Instante em ISO 8601 UTC ou `Date`. */
export type Instante = string | Date;

export interface Janela {
  inicio: Data;
  fim: Data;
}

interface PartesData {
  ano: number;
  mes: number;
  dia: number;
}

const MS_POR_DIA = 86_400_000;
const PADRAO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const PADRAO_MES = /^(\d{4})-(\d{2})$/;

const formatadorSaoPaulo = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_HORARIO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function completar(numero: number, digitos: number): string {
  return String(numero).padStart(digitos, '0');
}

function montarData({ ano, mes, dia }: PartesData): Data {
  return `${completar(ano, 4)}-${completar(mes, 2)}-${completar(dia, 2)}`;
}

function contarDiasDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function separarData(data: Data): PartesData {
  const partes = PADRAO_DATA.exec(data);
  if (!partes || !validarData(data)) {
    throw new RangeError(`Data inválida: ${data}`);
  }
  return { ano: Number(partes[1]), mes: Number(partes[2]), dia: Number(partes[3]) };
}

function converterEmMilissegundos(data: Data): number {
  const { ano, mes, dia } = separarData(data);
  return Date.UTC(ano, mes - 1, dia);
}

function converterEmInstante(instante: Instante): Date {
  const valor = instante instanceof Date ? instante : new Date(instante);
  if (Number.isNaN(valor.getTime())) {
    throw new RangeError(`Instante inválido: ${String(instante)}`);
  }
  return valor;
}

function lerHorarioDeSaoPaulo(instante: Date) {
  const valores: Record<string, number> = {};
  for (const parte of formatadorSaoPaulo.formatToParts(instante)) {
    if (parte.type !== 'literal') {
      valores[parte.type] = Number(parte.value);
    }
  }
  return {
    ano: valores['year'] ?? 0,
    mes: valores['month'] ?? 0,
    dia: valores['day'] ?? 0,
    hora: valores['hour'] ?? 0,
    minuto: valores['minute'] ?? 0,
    segundo: valores['second'] ?? 0,
  };
}

function calcularDeslocamentoDoFuso(instante: Date): number {
  const local = lerHorarioDeSaoPaulo(instante);
  const comoUtc = Date.UTC(
    local.ano,
    local.mes - 1,
    local.dia,
    local.hora,
    local.minuto,
    local.segundo,
    instante.getUTCMilliseconds(),
  );
  return comoUtc - instante.getTime();
}

export function validarData(texto: string): boolean {
  const partes = PADRAO_DATA.exec(texto);
  if (!partes) {
    return false;
  }
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= contarDiasDoMes(Number(partes[1]), mes);
}

export function validarMes(texto: string): boolean {
  const partes = PADRAO_MES.exec(texto);
  if (!partes) {
    return false;
  }
  const mes = Number(partes[2]);
  return mes >= 1 && mes <= 12;
}

export function converterInstanteEmData(instante: Instante): Data {
  const { ano, mes, dia } = lerHorarioDeSaoPaulo(converterEmInstante(instante));
  return montarData({ ano, mes, dia });
}

/** Única leitura do relógio do domínio. Os testes passam o instante. */
export function obterHoje(agora: Instante = new Date()): Data {
  return converterInstanteEmData(agora);
}

export function somarDias(data: Data, dias: number): Data {
  const resultado = new Date(converterEmMilissegundos(data) + dias * MS_POR_DIA);
  return montarData({
    ano: resultado.getUTCFullYear(),
    mes: resultado.getUTCMonth() + 1,
    dia: resultado.getUTCDate(),
  });
}

function deslocarMes(ano: number, mes: number, meses: number): { ano: number; mes: number } {
  const indice = ano * 12 + (mes - 1) + meses;
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 };
}

/** Mantém o dia do mês; quando ele não existe no mês de destino, usa o último dia. */
export function somarMeses(data: Data, meses: number): Data {
  const { ano, mes, dia } = separarData(data);
  const destino = deslocarMes(ano, mes, meses);
  return montarData({
    ...destino,
    dia: Math.min(dia, contarDiasDoMes(destino.ano, destino.mes)),
  });
}

/** Quantos dias vão de `inicio` até `fim`. Negativo quando `fim` vem antes. */
export function calcularDiferencaEmDias(inicio: Data, fim: Data): number {
  return Math.round(
    (converterEmMilissegundos(fim) - converterEmMilissegundos(inicio)) / MS_POR_DIA,
  );
}

export function criarJanela(hoje: Data, dias: number): Janela {
  return { inicio: hoje, fim: somarDias(hoje, dias) };
}

export function estaNaJanela(data: Data, janela: Janela): boolean {
  return data >= janela.inicio && data <= janela.fim;
}

export function obterMes(data: Data): Mes {
  separarData(data);
  return data.slice(0, 7);
}

export function obterDiaDoMes(data: Data): number {
  return separarData(data).dia;
}

/**
 * Dia `dia` do mês de `hoje`, limitado a hoje. Com hoje no dia 15, o dia 24 vira o dia 15. É o
 * `diaDoMesCorrente` da carga fictícia.
 */
export function limitarDiaAoMesCorrente(hoje: Data, dia: number): Data {
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) {
    throw new RangeError(`Dia do mês inválido: ${dia}`);
  }
  const partes = separarData(hoje);
  return montarData({ ...partes, dia: Math.min(dia, partes.dia) });
}

export function obterUltimoDiaDoMes(mes: Mes): Data {
  const partes = PADRAO_MES.exec(mes);
  if (!partes || !validarMes(mes)) {
    throw new RangeError(`Mês inválido: ${mes}`);
  }
  const ano = Number(partes[1]);
  const numero = Number(partes[2]);
  return montarData({ ano, mes: numero, dia: contarDiasDoMes(ano, numero) });
}

/**
 * Datas em que um `diaPrevisto` mensal cai dentro da janela. No mês sem esse dia vale o último
 * dia do mês. A janela de 30 dias tem 31 datas, então o mesmo dia pode aparecer duas vezes.
 */
export function listarOcorrenciasDoDia(diaPrevisto: number, janela: Janela): Data[] {
  const inicio = separarData(janela.inicio);
  const fim = separarData(janela.fim);
  const ocorrencias: Data[] = [];
  let atual = { ano: inicio.ano, mes: inicio.mes };
  while (atual.ano < fim.ano || (atual.ano === fim.ano && atual.mes <= fim.mes)) {
    const data = montarData({
      ...atual,
      dia: Math.min(diaPrevisto, contarDiasDoMes(atual.ano, atual.mes)),
    });
    if (estaNaJanela(data, janela)) {
      ocorrencias.push(data);
    }
    atual = deslocarMes(atual.ano, atual.mes, 1);
  }
  return ocorrencias;
}

/**
 * Soma meses no calendário de São Paulo, mantendo o horário local, e devolve ISO UTC.
 * Usado em `expira_em`: consentir ou renovar em 2026-12-15 com 6 meses leva a 2027-06-15.
 */
export function somarMesesAoInstante(instante: Instante, meses: number): string {
  const origem = converterEmInstante(instante);
  const local = lerHorarioDeSaoPaulo(origem);
  const dataDestino = separarData(
    somarMeses(montarData({ ano: local.ano, mes: local.mes, dia: local.dia }), meses),
  );
  const destinoComoUtc = Date.UTC(
    dataDestino.ano,
    dataDestino.mes - 1,
    dataDestino.dia,
    local.hora,
    local.minuto,
    local.segundo,
    origem.getUTCMilliseconds(),
  );
  const estimativa = new Date(destinoComoUtc - calcularDeslocamentoDoFuso(origem));
  return new Date(destinoComoUtc - calcularDeslocamentoDoFuso(estimativa)).toISOString();
}

export function somarDiasAoInstante(instante: Instante, dias: number): string {
  return new Date(converterEmInstante(instante).getTime() + dias * MS_POR_DIA).toISOString();
}

/** Dias de `hoje` até a data de `expiraEm` em São Paulo. Zero quando vence hoje. */
export function calcularDiasAteExpirar(expiraEm: Instante, hoje: Data): number {
  return calcularDiferencaEmDias(hoje, converterInstanteEmData(expiraEm));
}

/** Verdadeiro quando `instante` já passou em relação a `agora`. */
export function verificarInstantePassado(instante: Instante, agora: Instante): boolean {
  return converterEmInstante(instante).getTime() < converterEmInstante(agora).getTime();
}
