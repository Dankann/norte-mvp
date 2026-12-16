import {
  ESCOPOS,
  type ConexaoResposta,
  type Escopo,
  type InstituicaoResposta,
  type PrazoMeses,
} from '@norte/domain';
import { useId, useState, type FormEvent } from 'react';
import { ErroApi, obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useConectar } from '../../api/useConexoes';
import { useInstituicoes } from '../../api/useInstituicoes';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { ROTULO_ESCOPO, ROTULO_TIPO_INSTITUICAO } from '../../componentes/rotulos';
import { OPCOES_PRAZO } from './ItemConexao';

const DESCRICAO_ESCOPO: Record<Escopo, string> = {
  CONTAS: 'Conta corrente e poupança',
  CARTOES: 'Cartões de crédito e faturas',
  INVESTIMENTOS: 'Contas de investimento',
};

interface ErrosFormulario {
  instituicaoId?: string;
  escopos?: string;
  prazoMeses?: string;
}

export interface FormularioConexaoProps {
  conexoes: readonly ConexaoResposta[];
  aoConectar: (conexao: ConexaoResposta) => void;
  aoCancelar: () => void;
}

export function FormularioConexao({ conexoes, aoConectar, aoCancelar }: FormularioConexaoProps) {
  const instituicoes = useInstituicoes();
  const conectar = useConectar();
  const [instituicaoId, setInstituicaoId] = useState('');
  const [escopos, setEscopos] = useState<Escopo[]>([]);
  const [prazo, setPrazo] = useState<PrazoMeses>(12);
  const [erros, setErros] = useState<ErrosFormulario>({});
  const idErroInstituicao = useId();
  const idErroEscopos = useId();
  const nomeGrupo = useId();

  const conectadas = new Set(
    conexoes.filter((conexao) => conexao.status === 'ATIVA').map((c) => c.instituicaoId),
  );
  const errosDaApi = obterErrosDeCampo(conectar.error);
  const erroInstituicao = erros.instituicaoId ?? errosDaApi.instituicaoId;
  const erroEscopos = erros.escopos ?? errosDaApi.escopos;
  const limitePlano = conectar.error instanceof ErroApi && conectar.error.codigo === 'LIMITE_PLANO';

  function alternarEscopo(escopo: Escopo, marcado: boolean) {
    setEscopos((atuais) =>
      marcado ? [...atuais, escopo] : atuais.filter((atual) => atual !== escopo),
    );
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const novos: ErrosFormulario = {};
    if (!instituicaoId) {
      novos.instituicaoId = 'Escolha uma instituição.';
    }
    if (escopos.length === 0) {
      novos.escopos = 'Escolha ao menos um escopo.';
    }
    setErros(novos);
    if (Object.keys(novos).length > 0) {
      return;
    }
    conectar.mutate(
      { instituicaoId, escopos: ESCOPOS.filter((e) => escopos.includes(e)), prazoMeses: prazo },
      { onSuccess: aoConectar },
    );
  }

  return (
    <section
      aria-labelledby="titulo-nova-conexao"
      className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm sm:p-6"
    >
      <h2 id="titulo-nova-conexao" className="text-base font-semibold text-slate-900">
        Conectar instituição
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Escolha a instituição, o que o Norte pode ler e por quanto tempo vale o consentimento.
      </p>

      <ConteudoDaConsulta consulta={instituicoes} rotuloCarregando="Carregando o catálogo…">
        {(catalogo) => (
          <form noValidate onSubmit={aoEnviar} className="mt-4 space-y-5">
            <fieldset
              aria-invalid={erroInstituicao ? true : undefined}
              aria-describedby={erroInstituicao ? idErroInstituicao : undefined}
            >
              <legend className="mb-2 text-sm font-medium text-slate-700">Instituição</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {catalogo.map((instituicao: InstituicaoResposta) => {
                  const jaConectada = conectadas.has(instituicao.id);
                  return (
                    <label
                      key={instituicao.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
                        instituicaoId === instituicao.id
                          ? 'border-marca bg-marca/5'
                          : 'border-slate-300'
                      } ${jaConectada ? 'cursor-not-allowed bg-slate-50 text-slate-500' : 'cursor-pointer'}`}
                    >
                      <input
                        type="radio"
                        name={nomeGrupo}
                        value={instituicao.id}
                        checked={instituicaoId === instituicao.id}
                        disabled={jaConectada}
                        onChange={() => setInstituicaoId(instituicao.id)}
                        className="mt-0.5 accent-marca"
                      />
                      <span>
                        <span className="block font-medium text-slate-900">{instituicao.nome}</span>
                        <span className="block text-slate-600">
                          {ROTULO_TIPO_INSTITUICAO[instituicao.tipo]}
                          {jaConectada && ' · Já conectada'}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {erroInstituicao && (
                <p id={idErroInstituicao} className="mt-1 text-sm text-saida-texto">
                  {erroInstituicao}
                </p>
              )}
            </fieldset>

            <fieldset
              aria-invalid={erroEscopos ? true : undefined}
              aria-describedby={erroEscopos ? idErroEscopos : undefined}
            >
              <legend className="mb-2 text-sm font-medium text-slate-700">Escopos</legend>
              <div className="space-y-2">
                {ESCOPOS.map((escopo) => (
                  <label key={escopo} className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={escopos.includes(escopo)}
                      onChange={(evento) => alternarEscopo(escopo, evento.target.checked)}
                      className="mt-0.5 accent-marca"
                    />
                    <span>
                      <span className="block font-medium text-slate-900">
                        {ROTULO_ESCOPO[escopo]}
                      </span>
                      <span className="block text-slate-600">{DESCRICAO_ESCOPO[escopo]}</span>
                    </span>
                  </label>
                ))}
              </div>
              {erroEscopos && (
                <p id={idErroEscopos} className="mt-1 text-sm text-saida-texto">
                  {erroEscopos}
                </p>
              )}
            </fieldset>

            <CampoSelecao
              rotulo="Prazo do consentimento"
              opcoes={OPCOES_PRAZO}
              value={String(prazo)}
              onChange={(evento) => setPrazo(Number(evento.target.value) as PrazoMeses)}
              erro={errosDaApi.prazoMeses}
              className="w-full sm:w-56"
            />

            {conectar.isError &&
              (limitePlano ? (
                <Aviso tom="atencao" titulo="Limite do plano Free">
                  {obterMensagemDeErro(conectar.error)}
                </Aviso>
              ) : (
                <Aviso tom="perigo" titulo="Não foi possível conectar.">
                  {obterMensagemDeErro(conectar.error)}
                </Aviso>
              ))}

            <div className="flex flex-wrap gap-2">
              <Botao type="submit" carregando={conectar.isPending}>
                Conectar
              </Botao>
              <Botao variante="fantasma" onClick={aoCancelar}>
                Cancelar
              </Botao>
            </div>
          </form>
        )}
      </ConteudoDaConsulta>
    </section>
  );
}
