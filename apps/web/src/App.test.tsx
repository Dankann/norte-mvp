import { screen } from '@testing-library/react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('sem sessão abre a tela de login', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  });
});
