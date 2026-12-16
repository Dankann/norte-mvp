import type { PapelEspaco, PapelSistema, Plano } from '@norte/domain';
import { CATEGORIA_IDS } from './catalogo.js';

export const CHAVES_USUARIO = ['camila', 'rodrigo', 'leticia', 'marcos', 'admin'] as const;
export type ChaveUsuario = (typeof CHAVES_USUARIO)[number];

export const CHAVES_ESPACO = ['camila', 'rodrigo', 'marcos'] as const;
export type ChaveEspaco = (typeof CHAVES_ESPACO)[number];

// Senhas só do modo completo local, com dados fictícios. O seed grava o hash Argon2id delas e o
// README as publica como credenciais de demonstração.
export const SENHA_DEMONSTRACAO_CAMILA = 'camila-norte-demo';
export const SENHA_DEMONSTRACAO_RODRIGO = 'rodrigo-norte-demo';
export const SENHA_DEMONSTRACAO_LETICIA = 'leticia-norte-demo';
export const SENHA_DEMONSTRACAO_MARCOS = 'marcos-norte-demo';
export const SENHA_DEMONSTRACAO_ADMIN = 'admin-norte-demo';

export interface UsuarioDemonstracao {
  id: string;
  chave: ChaveUsuario;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  senhaDemonstracao: string;
}

export interface EspacoDemonstracao {
  id: string;
  chave: ChaveEspaco;
  nome: string;
  plano: Plano;
}

export interface MembroDemonstracao {
  espacoId: string;
  usuarioId: string;
  papel: PapelEspaco;
}

export interface EnvelopeDeCenario {
  id: string;
  espacoId: string;
  categoriaId: string;
  limiteCentavos: number;
}

export const USUARIO_IDS = {
  camila: '30000000-0000-4000-8000-000000000001',
  rodrigo: '30000000-0000-4000-8000-000000000002',
  leticia: '30000000-0000-4000-8000-000000000003',
  marcos: '30000000-0000-4000-8000-000000000004',
  admin: '30000000-0000-4000-8000-000000000005',
} as const satisfies Record<ChaveUsuario, string>;

export const ESPACO_IDS = {
  camila: '40000000-0000-4000-8000-000000000001',
  rodrigo: '40000000-0000-4000-8000-000000000002',
  marcos: '40000000-0000-4000-8000-000000000003',
} as const satisfies Record<ChaveEspaco, string>;

export const ENVELOPE_IDS = {
  alimentacaoCamila: '50000000-0000-4000-8000-000000000001',
  mercadoRodrigo: '50000000-0000-4000-8000-000000000002',
} as const;

export const USUARIOS: readonly UsuarioDemonstracao[] = [
  {
    id: USUARIO_IDS.camila,
    chave: 'camila',
    nome: 'Camila Duarte',
    email: 'camila@norte.example',
    papelSistema: 'USUARIO',
    senhaDemonstracao: SENHA_DEMONSTRACAO_CAMILA,
  },
  {
    id: USUARIO_IDS.rodrigo,
    chave: 'rodrigo',
    nome: 'Rodrigo Pires',
    email: 'rodrigo@norte.example',
    papelSistema: 'USUARIO',
    senhaDemonstracao: SENHA_DEMONSTRACAO_RODRIGO,
  },
  {
    id: USUARIO_IDS.leticia,
    chave: 'leticia',
    nome: 'Letícia Pires',
    email: 'leticia@norte.example',
    papelSistema: 'USUARIO',
    senhaDemonstracao: SENHA_DEMONSTRACAO_LETICIA,
  },
  {
    id: USUARIO_IDS.marcos,
    chave: 'marcos',
    nome: 'Marcos Leal',
    email: 'marcos@norte.example',
    papelSistema: 'USUARIO',
    senhaDemonstracao: SENHA_DEMONSTRACAO_MARCOS,
  },
  {
    id: USUARIO_IDS.admin,
    chave: 'admin',
    nome: 'Admin Norte',
    email: 'admin@norte.example',
    papelSistema: 'ADMIN',
    senhaDemonstracao: SENHA_DEMONSTRACAO_ADMIN,
  },
];

export const ESPACOS: readonly EspacoDemonstracao[] = [
  { id: ESPACO_IDS.camila, chave: 'camila', nome: 'Espaço de Camila', plano: 'NORTE_PLUS' },
  { id: ESPACO_IDS.rodrigo, chave: 'rodrigo', nome: 'Espaço de Rodrigo', plano: 'NORTE_PLUS' },
  { id: ESPACO_IDS.marcos, chave: 'marcos', nome: 'Espaço de Marcos', plano: 'FREE' },
];

/** O administrador não participa de espaço. */
export const MEMBROS: readonly MembroDemonstracao[] = [
  { espacoId: ESPACO_IDS.camila, usuarioId: USUARIO_IDS.camila, papel: 'TITULAR' },
  { espacoId: ESPACO_IDS.rodrigo, usuarioId: USUARIO_IDS.rodrigo, papel: 'TITULAR' },
  { espacoId: ESPACO_IDS.rodrigo, usuarioId: USUARIO_IDS.leticia, papel: 'SEGUNDO_TITULAR' },
  { espacoId: ESPACO_IDS.marcos, usuarioId: USUARIO_IDS.marcos, papel: 'TITULAR' },
];

/** Envelopes dos cenários. O mês é o mês corrente do dia de referência. */
export const ENVELOPES_DE_CENARIO: readonly EnvelopeDeCenario[] = [
  {
    id: ENVELOPE_IDS.alimentacaoCamila,
    espacoId: ESPACO_IDS.camila,
    categoriaId: CATEGORIA_IDS.alimentacao,
    limiteCentavos: 80000,
  },
  {
    id: ENVELOPE_IDS.mercadoRodrigo,
    espacoId: ESPACO_IDS.rodrigo,
    categoriaId: CATEGORIA_IDS.mercado,
    limiteCentavos: 120000,
  },
];
