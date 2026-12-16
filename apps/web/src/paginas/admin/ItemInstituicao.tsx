import type { InstituicaoResposta } from '@norte/domain';
import { useState } from 'react';
import { obterMensagemDeErro } from '../../api/cliente';
import { useAlterarInstituicao } from '../../api/useAdmin';
import { Botao } from '../../componentes/Botao';
import { SeloStatus } from '../../componentes/SeloStatus';
import { FormularioEdicaoInstituicao } from './FormularioEdicaoInstituicao';
import { ROTULO_TIPO_INSTITUICAO } from '../../componentes/rotulos';

export function ItemInstituicao({ instituicao }: { instituicao: InstituicaoResposta }) {
  const alterar = useAlterarInstituicao();
  const [editando, setEditando] = useState(false);

  return (
    <li className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{instituicao.nome}</h3>
          <p className="text-sm text-slate-600">{ROTULO_TIPO_INSTITUICAO[instituicao.tipo]}</p>
        </div>
        <SeloStatus tom={instituicao.ativa ? 'entrada' : 'neutro'}>
          {instituicao.ativa ? 'Ativa' : 'Inativa'}
        </SeloStatus>
      </div>

      {!editando && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Botao
            variante="secundaria"
            carregando={alterar.isPending}
            aria-label={`${instituicao.ativa ? 'Desativar' : 'Ativar'} ${instituicao.nome}`}
            onClick={() => alterar.mutate({ id: instituicao.id, ativa: !instituicao.ativa })}
          >
            {instituicao.ativa ? 'Desativar' : 'Ativar'}
          </Botao>
          <Botao
            variante="fantasma"
            aria-label={`Editar ${instituicao.nome}`}
            onClick={() => {
              alterar.reset();
              setEditando(true);
            }}
          >
            Editar
          </Botao>
        </div>
      )}
      {alterar.isError && !editando && (
        <p role="alert" className="mt-3 text-sm text-saida-texto">
          {obterMensagemDeErro(alterar.error)}
        </p>
      )}
      {editando && (
        <FormularioEdicaoInstituicao
          instituicao={instituicao}
          aoFechar={() => setEditando(false)}
        />
      )}
    </li>
  );
}
