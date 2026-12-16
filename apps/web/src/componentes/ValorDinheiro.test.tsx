import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ValorDinheiro } from './ValorDinheiro';

describe('ValorDinheiro', () => {
  it('mostra valor negativo com o sinal de menos e a cor de texto de saída', () => {
    render(<ValorDinheiro centavos={-56980} destaque />);

    const valor = screen.getByText('-R$ 569,80');
    expect(valor.className).toContain('text-saida-texto');
  });

  it('mostra valor positivo sem a cor de saída', () => {
    render(<ValorDinheiro centavos={124850} />);

    const valor = screen.getByText('R$ 1.248,50');
    expect(valor.className).not.toContain('text-saida-texto');
  });

  it('usa a cor de texto de entrada quando o tom é entrada', () => {
    render(<ValorDinheiro centavos={300000} tom="entrada" />);

    expect(screen.getByText('R$ 3.000,00').className).toContain('text-entrada-texto');
  });
});
