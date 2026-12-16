import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Botao } from '../componentes/Botao';

/**
 * Botão "Reiniciar demonstração", montado pela inicialização do modo demonstração ao lado da
 * aplicação. Restaura a carga inicial nos handlers e refaz as consultas sem o cache antigo.
 */
export function ControleDemonstracao({ reiniciar }: { reiniciar: () => void }) {
  const queryClient = useQueryClient();
  const [reiniciando, setReiniciando] = useState(false);
  const [aviso, setAviso] = useState('');

  async function reiniciarDemonstracao() {
    setReiniciando(true);
    reiniciar();
    await queryClient.resetQueries();
    setReiniciando(false);
    setAviso('Demonstração reiniciada com a carga inicial.');
  }

  return (
    <>
      {/* Espaço no fim da página para o botão fixo não cobrir o último conteúdo. */}
      <div aria-hidden="true" className="h-20" />
      <div className="fixed right-4 bottom-4 z-20 flex flex-col items-end gap-2">
        <p
          role="status"
          className={aviso ? 'rounded-lg bg-slate-900 px-3 py-1 text-xs text-white' : 'sr-only'}
        >
          {aviso}
        </p>
        <Botao
          variante="secundaria"
          carregando={reiniciando}
          onClick={() => void reiniciarDemonstracao()}
          onBlur={() => setAviso('')}
          className="shadow-md"
        >
          Reiniciar demonstração
        </Botao>
      </div>
    </>
  );
}
