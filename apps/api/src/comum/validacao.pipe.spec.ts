import type { ValidationError } from '@nestjs/common';
import { montarDetalhesValidacao } from './validacao.pipe.js';

function erro(
  property: string,
  constraints: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError {
  return { property, constraints, children };
}

describe('montarDetalhesValidacao', () => {
  it('junta regras do mesmo campo que têm a mesma mensagem', () => {
    const detalhes = montarDetalhesValidacao([
      erro('senha', { isString: 'Informe a senha.', isNotEmpty: 'Informe a senha.' }),
    ]);
    expect(detalhes).toEqual([{ campo: 'senha', mensagem: 'Informe a senha.' }]);
  });

  it('traduz campo desconhecido e monta o caminho de campos aninhados', () => {
    const detalhes = montarDetalhesValidacao([
      erro('extra', { whitelistValidation: 'property extra should not exist' }),
      erro('filtro', {}, [erro('mes', { matches: 'Use o formato AAAA-MM.' })]),
    ]);
    expect(detalhes).toEqual([
      { campo: 'extra', mensagem: 'Campo não permitido.' },
      { campo: 'filtro.mes', mensagem: 'Use o formato AAAA-MM.' },
    ]);
  });
});
