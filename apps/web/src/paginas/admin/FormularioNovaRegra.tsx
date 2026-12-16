import type { CategoriaResposta } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useCriarRegra } from '../../api/useAdmin';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { CampoSelecao } from '../../componentes/CampoSelecao';

interface ErrosRegra {
  padraoDescricao?: string;
  categoriaId?: string;
  ordem?: string;
}

const MENSAGEM_ORDEM_INVALIDA = 'Informe um número inteiro maior ou igual a 1.';

function lerOrdem(texto: string): number | null {
  if (!/^\d+$/.test(texto.trim())) {
    return null;
  }
  const ordem = Number(texto);
  return Number.isSafeInteger(ordem) && ordem >= 1 ? ordem : null;
}

export function FormularioNovaRegra({ categorias }: { categorias: readonly CategoriaResposta[] }) {
  const criar = useCriarRegra();
  const [padrao, setPadrao] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [ordem, setOrdem] = useState('');
  const [erros, setErros] = useState<ErrosRegra>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const padraoLimpo = padrao.trim();
    const ordemLida = lerOrdem(ordem);
    const novosErros: ErrosRegra = {};
    if (!padraoLimpo) {
      novosErros.padraoDescricao = 'Informe o padrão da descrição.';
    }
    if (!categoriaId) {
      novosErros.categoriaId = 'Escolha a categoria.';
    }
    if (ordemLida === null) {
      novosErros.ordem = MENSAGEM_ORDEM_INVALIDA;
    }
    setErros(novosErros);
    if (ordemLida === null || Object.keys(novosErros).length > 0) {
      return;
    }
    criar.mutate(
      { categoriaId, padraoDescricao: padraoLimpo, ordem: ordemLida },
      {
        onSuccess: () => {
          setPadrao('');
          setCategoriaId('');
          setOrdem('');
        },
      },
    );
  }

  const errosDaApi = obterErrosDeCampo(criar.error);

  return (
    <form noValidate onSubmit={enviar} className="mt-6 space-y-4 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">Nova regra</h3>
      {criar.isError && (
        <Aviso tom="perigo" titulo="Não foi possível criar a regra.">
          {obterMensagemDeErro(criar.error)}
        </Aviso>
      )}
      {criar.isSuccess && <Aviso tom="sucesso" titulo="Regra criada." />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo
          rotulo="Padrão da descrição"
          name="padraoDescricao"
          autoComplete="off"
          placeholder="mercado"
          dica="Basta a descrição conter este texto."
          value={padrao}
          onChange={(evento) => setPadrao(evento.target.value)}
          erro={erros.padraoDescricao ?? errosDaApi.padraoDescricao}
        />
        <CampoSelecao
          rotulo="Categoria da regra"
          name="categoriaId"
          opcaoVazia="Escolha uma categoria"
          opcoes={categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))}
          value={categoriaId}
          onChange={(evento) => setCategoriaId(evento.target.value)}
          erro={erros.categoriaId ?? errosDaApi.categoriaId}
        />
        <Campo
          rotulo="Ordem"
          name="ordem"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          dica="Vence a regra de menor ordem."
          value={ordem}
          onChange={(evento) => setOrdem(evento.target.value)}
          erro={erros.ordem ?? errosDaApi.ordem}
        />
      </div>
      <Botao type="submit" carregando={criar.isPending}>
        Criar regra
      </Botao>
    </form>
  );
}
