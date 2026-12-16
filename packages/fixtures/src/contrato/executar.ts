// Suíte de contrato entre a API e os handlers do modo demonstração. Os dois lados executam os
// mesmos cenários por HTTP, normalizam as respostas e as comparam com `respostas.json`, que a API
// grava. Se os dois lados batem com o mesmo arquivo, eles devolvem o mesmo contrato.
import { USUARIOS, type ChaveUsuario } from '../usuarios.js';
import cenariosJson from './cenarios.json' with { type: 'json' };
import respostasJson from './respostas.json' with { type: 'json' };

/** Instante em que a carga dos cenários é montada: hoje é 2026-12-15 em São Paulo. */
export const AGORA_DO_CONTRATO = '2026-12-15T15:00:00.000Z';

/** Cada passo avança o relógio em um segundo, para a ordem por `criadoEm` não depender de empate. */
export const PASSO_DO_RELOGIO_MS = 1000;
const DIA_MS = 86_400_000;

export type QuemPede = ChaveUsuario | { token: string } | null;

export interface PassoContrato {
  /** Persona da carga, um token guardado (`{ "token": "{nome}" }`) ou nulo para pedir sem token. */
  como?: QuemPede;
  metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Pode citar valores guardados por passos anteriores, como `/conexoes/{trocado}`. */
  caminho: string;
  corpo?: unknown;
  /** Valores da resposta para os passos seguintes: `nome` → caminho no corpo (ver `lerCaminho`). */
  guardar?: Record<string, string>;
  /** Dias a passar no relógio antes do passo. */
  avancarDias?: number;
}

export interface CenarioContrato {
  nome: string;
  passos: PassoContrato[];
}

export interface RespostaNormalizada {
  passo: string;
  status: number;
  tipo: 'json' | 'csv' | 'vazio' | 'outro';
  corpo: unknown;
}

export interface RespostaHttp {
  status: number;
  tipo: string;
  texto: string;
}

/** O que cada lado fornece: como obter o token de uma persona, pedir e passar o relógio. */
export interface TransporteContrato {
  tokenDe(chave: ChaveUsuario): Promise<string>;
  pedir(pedido: {
    metodo: string;
    caminho: string;
    token: string | null;
    corpo?: unknown;
  }): Promise<RespostaHttp>;
  avancarRelogio(milissegundos: number): void;
}

export const CENARIOS_CONTRATO = cenariosJson as unknown as CenarioContrato[];
export const RESPOSTAS_CONTRATO = respostasJson as unknown as Record<string, RespostaNormalizada[]>;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Ids fixos da carga (instituições, categorias, regras, usuários, espaços, envelopes, compras). */
const ID_FIXO = /^[1-9]0000000-0000-4000-8000-/;

/**
 * Lê um valor do corpo: `token`, `itens.0.id` ou `[instituicao=Banco Solário].id`, que procura numa
 * lista o item com o campo igual ao texto.
 */
export function lerCaminho(corpo: unknown, caminho: string): unknown {
  let atual = corpo;
  for (const parte of caminho.split('.')) {
    const filtro = /^\[(\w+)=(.*)\]$/.exec(parte);
    if (filtro && Array.isArray(atual)) {
      atual = atual.find(
        (item) => String((item as Record<string, unknown>)[filtro[1] ?? '']) === filtro[2],
      );
    } else if (Array.isArray(atual) && /^\d+$/.test(parte)) {
      atual = atual[Number(parte)];
    } else if (typeof atual === 'object' && atual !== null) {
      atual = (atual as Record<string, unknown>)[parte];
    } else {
      return undefined;
    }
  }
  return atual;
}

function substituir(valor: unknown, guardados: Map<string, string>): unknown {
  if (typeof valor === 'string') {
    return valor.replace(/\{(\w+)\}/g, (inteiro, nome: string) => guardados.get(nome) ?? inteiro);
  }
  if (Array.isArray(valor)) {
    return valor.map((item) => substituir(item, guardados));
  }
  if (typeof valor === 'object' && valor !== null) {
    return Object.fromEntries(
      Object.entries(valor).map(([chave, item]) => [chave, substituir(item, guardados)]),
    );
  }
  return valor;
}

/**
 * Tira do corpo o que cada lado gera do seu jeito: o token de acesso (JWT ou `demo.<id>`) e o de
 * convite viram `<token>`, e cada id gerado vira `<id:n>` pela ordem em que aparece no cenário.
 */
export function criarNormalizador(): (valor: unknown, chave?: string) => unknown {
  const ids = new Map<string, string>();
  const normalizar = (valor: unknown, chave?: string): unknown => {
    if (typeof valor === 'string') {
      if (chave === 'token') {
        return '<token>';
      }
      return valor.replace(UUID, (id) => {
        const minusculo = id.toLowerCase();
        if (ID_FIXO.test(minusculo)) {
          return minusculo;
        }
        if (!ids.has(minusculo)) {
          ids.set(minusculo, `<id:${ids.size + 1}>`);
        }
        return ids.get(minusculo) ?? minusculo;
      });
    }
    if (Array.isArray(valor)) {
      return valor.map((item) => normalizar(item));
    }
    if (typeof valor === 'object' && valor !== null) {
      return Object.fromEntries(
        Object.entries(valor)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([nome, item]) => [nome, normalizar(item, nome)]),
      );
    }
    return valor;
  };
  return normalizar;
}

function classificarTipo(resposta: RespostaHttp): RespostaNormalizada['tipo'] {
  if (!resposta.texto) {
    return 'vazio';
  }
  if (resposta.tipo.includes('json')) {
    return 'json';
  }
  return resposta.tipo.includes('csv') ? 'csv' : 'outro';
}

function descreverPasso(passo: PassoContrato): string {
  const quem =
    passo.como === undefined || passo.como === null
      ? 'sem token'
      : typeof passo.como === 'string'
        ? passo.como
        : passo.como.token;
  return `${passo.metodo ?? 'GET'} ${passo.caminho} (${quem})`;
}

/** Executa um cenário do começo, com o estado inicial que o transporte já montou. */
export async function executarCenario(
  cenario: CenarioContrato,
  transporte: TransporteContrato,
): Promise<RespostaNormalizada[]> {
  const guardados = new Map<string, string>();
  const tokens = new Map<ChaveUsuario, string>();
  const normalizar = criarNormalizador();
  const respostas: RespostaNormalizada[] = [];

  for (const passo of cenario.passos) {
    transporte.avancarRelogio(PASSO_DO_RELOGIO_MS + (passo.avancarDias ?? 0) * DIA_MS);
    let token: string | null = null;
    if (typeof passo.como === 'string') {
      const chave = passo.como;
      if (!USUARIOS.some((usuario) => usuario.chave === chave)) {
        throw new Error(`Persona fora da carga: ${chave}`);
      }
      token = tokens.get(chave) ?? (await transporte.tokenDe(chave));
      tokens.set(chave, token);
    } else if (passo.como) {
      token = String(substituir(passo.como.token, guardados));
    }
    const resposta = await transporte.pedir({
      metodo: passo.metodo ?? 'GET',
      caminho: String(substituir(passo.caminho, guardados)),
      token,
      corpo: passo.corpo === undefined ? undefined : substituir(passo.corpo, guardados),
    });
    const tipo = classificarTipo(resposta);
    const corpo: unknown = tipo === 'json' ? JSON.parse(resposta.texto) : resposta.texto;
    for (const [nome, caminho] of Object.entries(passo.guardar ?? {})) {
      const valor = lerCaminho(corpo, caminho);
      if (typeof valor !== 'string') {
        throw new Error(`${cenario.nome}: ${descreverPasso(passo)} não trouxe ${caminho}`);
      }
      guardados.set(nome, valor);
    }
    respostas.push({
      passo: descreverPasso(passo),
      status: resposta.status,
      tipo,
      corpo: normalizar(corpo),
    });
  }
  return respostas;
}
