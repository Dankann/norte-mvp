import type { RegraCategorizacaoResposta } from '@norte/domain';
import { useState } from 'react';
import { useExcluirRegra } from '../../api/useAdmin';
import { Botao } from '../../componentes/Botao';
import { Confirmacao } from '../../componentes/Confirmacao';

export function ItemRegra({ regra }: { regra: RegraCategorizacaoResposta }) {
  const excluir = useExcluirRegra();
  const [confirmando, setConfirmando] = useState(false);

  return (
    <li className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-slate-600">Ordem {regra.ordem}</p>
          <h3 className="break-words text-base font-semibold text-slate-900">
            {regra.padraoDescricao}
          </h3>
          <p className="text-sm text-slate-700">Categoria: {regra.categoria}</p>
        </div>
        {!confirmando && (
          <Botao
            variante="fantasma"
            aria-label={`Excluir regra ${regra.padraoDescricao}`}
            onClick={() => {
              excluir.reset();
              setConfirmando(true);
            }}
          >
            Excluir
          </Botao>
        )}
      </div>
      {confirmando && (
        <div className="mt-4">
          <Confirmacao
            titulo={`Excluir a regra “${regra.padraoDescricao}”?`}
            rotuloConfirmar="Excluir regra"
            carregando={excluir.isPending}
            erro={excluir.error}
            aoConfirmar={() => excluir.mutate(regra.id)}
            aoCancelar={() => setConfirmando(false)}
          >
            <p>
              As transações já importadas continuam na categoria que têm. A exclusão vale só para as
              próximas importações.
            </p>
          </Confirmacao>
        </div>
      )}
    </li>
  );
}
