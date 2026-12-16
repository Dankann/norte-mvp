import { validarMes } from '@norte/domain';
import { ValidateBy, type ValidationOptions } from 'class-validator';

/** Mês no formato `AAAA-MM`, conferido com `validarMes` do domínio. */
export function EhMes(opcoes?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'ehMes',
      validator: {
        validate: (valor: unknown) => typeof valor === 'string' && validarMes(valor),
      },
    },
    opcoes,
  );
}

/** Maior valor em centavos que cabe em `decimal(14,2)`. */
export const MAXIMO_CENTAVOS = 99_999_999_999_999;
