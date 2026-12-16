import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('mostra o título e a carga lida dos pacotes compartilhados', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Norte' })).toBeTruthy();
    expect(screen.getByText('4 instituições (America/Sao_Paulo)')).toBeTruthy();
  });
});
