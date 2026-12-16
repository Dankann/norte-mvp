import { validarMes, type CategoriaResposta, type EnvelopeResposta, type Mes } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useCriarEnvelope } from '../../api/useEnvelopes';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { MENSAGEM_LIMITE_INVALIDO } from './ItemEnvelope';
import { lerReaisEmCentavos } from './valorEmReais';

interface ErrosEnvelope {
  categoriaId?: string;
  mes?: string;
  limiteCentavos?: string;
}

export interface FormularioEnvelopeProps {
  categorias: readonly CategoriaResposta[];
  /** Mês que a tela está mostrando, usado como valor inicial. */
  mesInicial: Mes;
  aoCriar: (envelope: EnvelopeResposta) => void;
}

export function FormularioEnvelope({ categorias, mesInicial, aoCriar }: FormularioEnvelopeProps) {
  const criar = useCriarEnvelope();
  const [categoriaId, setCategoriaId] = useState('');
  const [mes, setMes] = useState<string>(mesInicial);
  const [limite, setLimite] = useState('');
  const [erros, setErros] = useState<ErrosEnvelope>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const limiteCentavos = lerReaisEmCentavos(limite);
    const novosErros: ErrosEnvelope = {};
    if (!categoriaId) {
      novosErros.categoriaId = 'Escolha a categoria.';
    }
    if (!validarMes(mes)) {
      novosErros.mes = 'Informe o mês no formato AAAA-MM.';
    }
    if (limiteCentavos === null) {
      novosErros.limiteCentavos = MENSAGEM_LIMITE_INVALIDO;
    }
    setErros(novosErros);
    if (limiteCentavos === null || Object.keys(novosErros).length > 0) {
      return;
    }
    criar.mutate(
      { categoriaId, mes, limiteCentavos },
      {
        onSuccess: (envelope) => {
          setCategoriaId('');
          setLimite('');
          aoCriar(envelope);
        },
      },
    );
  }

  const errosDaApi = obterErrosDeCampo(criar.error);

  return (
    <form noValidate onSubmit={enviar} className="space-y-4">
      {criar.isError && (
        <Aviso tom="perigo" titulo="Não foi possível criar o envelope.">
          {obterMensagemDeErro(criar.error)}
        </Aviso>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoSelecao
          rotulo="Categoria"
          name="categoriaId"
          opcaoVazia="Escolha uma categoria"
          opcoes={categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))}
          value={categoriaId}
          onChange={(evento) => setCategoriaId(evento.target.value)}
          erro={erros.categoriaId ?? errosDaApi.categoriaId}
        />
        <Campo
          rotulo="Mês do envelope"
          type="month"
          name="mes"
          value={mes}
          onChange={(evento) => setMes(evento.target.value)}
          erro={erros.mes ?? errosDaApi.mes}
        />
        <Campo
          rotulo="Limite (R$)"
          name="limite"
          inputMode="decimal"
          autoComplete="off"
          placeholder="800,00"
          value={limite}
          onChange={(evento) => setLimite(evento.target.value)}
          erro={erros.limiteCentavos ?? errosDaApi.limiteCentavos}
        />
      </div>
      <Botao type="submit" carregando={criar.isPending}>
        Criar envelope
      </Botao>
    </form>
  );
}
