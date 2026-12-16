import type { CategoriaResposta } from '@norte/domain';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao';
import { FormularioEdicaoCategoria } from './FormularioEdicaoCategoria';

export function ItemCategoria({ categoria }: { categoria: CategoriaResposta }) {
  const [editando, setEditando] = useState(false);

  return (
    <li className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{categoria.nome}</h3>
        {!editando && (
          <Botao
            variante="fantasma"
            aria-label={`Editar categoria ${categoria.nome}`}
            onClick={() => setEditando(true)}
          >
            Editar
          </Botao>
        )}
      </div>
      {editando && (
        <FormularioEdicaoCategoria categoria={categoria} aoFechar={() => setEditando(false)} />
      )}
    </li>
  );
}
