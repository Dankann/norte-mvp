import { TIPOS_INSTITUICAO, type TipoInstituicao } from '@norte/domain';
import { useId, useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useCriarInstituicao } from '../../api/useAdmin';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { OPCOES_TIPO_INSTITUICAO } from './rotulos';

interface ErrosInstituicao {
  nome?: string;
  tipo?: string;
}

function ehTipo(valor: string): valor is TipoInstituicao {
  return (TIPOS_INSTITUICAO as readonly string[]).includes(valor);
}

export function FormularioNovaInstituicao() {
  const criar = useCriarInstituicao();
  const idAtiva = useId();
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('');
  const [ativa, setAtiva] = useState(true);
  const [erros, setErros] = useState<ErrosInstituicao>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    const novosErros: ErrosInstituicao = {};
    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome da instituição.';
    }
    if (!ehTipo(tipo)) {
      novosErros.tipo = 'Escolha o tipo da instituição.';
    }
    setErros(novosErros);
    if (!ehTipo(tipo) || Object.keys(novosErros).length > 0) {
      return;
    }
    criar.mutate(
      { nome: nomeLimpo, tipo, ativa },
      {
        onSuccess: () => {
          setNome('');
          setTipo('');
          setAtiva(true);
        },
      },
    );
  }

  const errosDaApi = obterErrosDeCampo(criar.error);

  return (
    <form noValidate onSubmit={enviar} className="mt-6 space-y-4 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">Nova instituição</h3>
      {criar.isError && (
        <Aviso tom="perigo" titulo="Não foi possível criar a instituição.">
          {obterMensagemDeErro(criar.error)}
        </Aviso>
      )}
      {criar.isSuccess && <Aviso tom="sucesso" titulo="Instituição criada." />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          rotulo="Nome da instituição"
          name="nome"
          autoComplete="off"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          erro={erros.nome ?? errosDaApi.nome}
        />
        <CampoSelecao
          rotulo="Tipo da instituição"
          name="tipo"
          opcaoVazia="Escolha o tipo"
          opcoes={OPCOES_TIPO_INSTITUICAO}
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value)}
          erro={erros.tipo ?? errosDaApi.tipo}
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          id={idAtiva}
          type="checkbox"
          checked={ativa}
          onChange={(evento) => setAtiva(evento.target.checked)}
          className="size-4 rounded border-slate-300"
        />
        <label htmlFor={idAtiva} className="text-sm font-medium text-slate-700">
          Ativa
        </label>
      </div>
      <Botao type="submit" carregando={criar.isPending}>
        Criar instituição
      </Botao>
    </form>
  );
}
