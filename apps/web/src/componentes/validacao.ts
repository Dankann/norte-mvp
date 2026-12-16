const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Conferência básica antes de enviar; a validação de verdade é a da API. */
export function validarEmail(email: string): boolean {
  return FORMATO_EMAIL.test(email.trim());
}
