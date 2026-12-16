import {
  calcularDiferencaEmDias,
  validarData,
  type CategoriaResposta,
  type ContaResposta,
} from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { CampoSelecao } from '../../componentes/CampoSelecao';

export interface Filtros {
  conta: string;
  categoria: string;
  de: string;
  ate: string;
  q: string;
}

export const FILTROS_VAZIOS: Filtros = { conta: '', categoria: '', de: '', ate: '', q: '' };

export function temFiltro(filtros: Filtros): boolean {
  return Object.values(filtros).some((valor) => valor !== '');
}

function validarPeriodo({ de, ate }: Filtros): string | undefined {
  if (de && ate && validarData(de) && validarData(ate) && calcularDiferencaEmDias(de, ate) < 0) {
    return 'A data final não pode ser anterior à inicial.';
  }
  return undefined;
}

export interface FiltrosExtratoProps {
  contas: readonly ContaResposta[];
  categorias: readonly CategoriaResposta[];
  aoAplicar: (filtros: Filtros) => void;
}

export function FiltrosExtrato({ contas, categorias, aoAplicar }: FiltrosExtratoProps) {
  const [rascunho, setRascunho] = useState<Filtros>(FILTROS_VAZIOS);
  const [erroPeriodo, setErroPeriodo] = useState<string>();

  function alterar(campo: keyof Filtros, valor: string) {
    setRascunho((atual) => ({ ...atual, [campo]: valor }));
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const erro = validarPeriodo(rascunho);
    setErroPeriodo(erro);
    if (!erro) {
      aoAplicar({ ...rascunho, q: rascunho.q.trim() });
    }
  }

  function limpar() {
    setRascunho(FILTROS_VAZIOS);
    setErroPeriodo(undefined);
    aoAplicar(FILTROS_VAZIOS);
  }

  return (
    <form
      role="search"
      aria-label="Filtros do extrato"
      noValidate
      onSubmit={enviar}
      className="mb-6 rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm sm:p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Campo
          rotulo="Buscar na descrição"
          type="search"
          name="q"
          value={rascunho.q}
          onChange={(evento) => alterar('q', evento.target.value)}
          className="sm:col-span-2 lg:col-span-1"
        />
        <CampoSelecao
          rotulo="Conta"
          name="conta"
          opcaoVazia="Todas as contas"
          opcoes={contas.map((conta) => ({
            valor: conta.id,
            rotulo: `${conta.apelido} (${conta.instituicao})`,
          }))}
          value={rascunho.conta}
          onChange={(evento) => alterar('conta', evento.target.value)}
        />
        <CampoSelecao
          rotulo="Categoria"
          name="categoria"
          opcaoVazia="Todas as categorias"
          opcoes={categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))}
          value={rascunho.categoria}
          onChange={(evento) => alterar('categoria', evento.target.value)}
        />
        <Campo
          rotulo="De"
          type="date"
          name="de"
          value={rascunho.de}
          onChange={(evento) => alterar('de', evento.target.value)}
        />
        <Campo
          rotulo="Até"
          type="date"
          name="ate"
          value={rascunho.ate}
          onChange={(evento) => alterar('ate', evento.target.value)}
          erro={erroPeriodo}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao type="submit">Filtrar</Botao>
        <Botao variante="secundaria" onClick={limpar}>
          Limpar filtros
        </Botao>
      </div>
    </form>
  );
}
