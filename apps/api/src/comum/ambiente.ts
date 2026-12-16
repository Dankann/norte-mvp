export interface Ambiente {
  databaseUrl: string;
  jwtSecret: string;
  porta: number;
  producao: boolean;
  corsOrigem: string;
}

export function obterVariavelObrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`Variável de ambiente ${nome} não definida. Veja apps/api/.env.example.`);
  }
  return valor;
}

/** Lê as variáveis de `apps/api/.env` descritas em tech-stack.md. */
export function lerAmbiente(): Ambiente {
  return {
    databaseUrl: obterVariavelObrigatoria('DATABASE_URL'),
    jwtSecret: obterVariavelObrigatoria('JWT_SECRET'),
    porta: Number(process.env['PORT'] ?? 3100),
    producao: process.env['NODE_ENV'] === 'production',
    corsOrigem: obterVariavelObrigatoria('CORS_ORIGEM'),
  };
}
