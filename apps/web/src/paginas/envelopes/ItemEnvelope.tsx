import {
  formatarMesPorExtenso,
  obterMaiorFaixaPorPercentual,
  type EnvelopeResposta,
  type FaixaEnvelope,
} from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useAlterarEnvelope, useExcluirEnvelope } from '../../api/useEnvelopes';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { SeloStatus, type TomSelo } from '../../componentes/SeloStatus';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';
import { Confirmacao } from '../../componentes/Confirmacao';
import { formatarReaisParaCampo, lerReaisEmCentavos } from './valorEmReais';

interface AparenciaFaixa {
  barra: string;
  tom: TomSelo;
  rotulo: string;
}

// A cor acompanha a maior faixa atingida; o selo e o percentual escrito dizem o mesmo em texto.
function obterAparencia(faixa: FaixaEnvelope | null): AparenciaFaixa {
  switch (faixa) {
    case 100:
      return { barra: 'bg-saida', tom: 'saida', rotulo: 'Limite atingido' };
    case 90:
      return { barra: 'bg-atencao', tom: 'atencao', rotulo: 'Passou de 90%' };
    case 70:
      return { barra: 'bg-atencao', tom: 'atencao', rotulo: 'Passou de 70%' };
    default:
      return { barra: 'bg-entrada', tom: 'entrada', rotulo: 'Dentro do limite' };
  }
}

export const MENSAGEM_LIMITE_INVALIDO = 'Informe um limite maior que zero, como 800,00.';

function FormularioLimite({
  envelope,
  aoFechar,
}: {
  envelope: EnvelopeResposta;
  aoFechar: () => void;
}) {
  const alterar = useAlterarEnvelope();
  const [valor, setValor] = useState(() => formatarReaisParaCampo(envelope.limiteCentavos));
  const [erro, setErro] = useState<string>();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const limiteCentavos = lerReaisEmCentavos(valor);
    if (limiteCentavos === null) {
      setErro(MENSAGEM_LIMITE_INVALIDO);
      return;
    }
    setErro(undefined);
    alterar.mutate({ id: envelope.id, limiteCentavos }, { onSuccess: aoFechar });
  }

  return (
    <form noValidate onSubmit={enviar} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <Campo
        rotulo={`Novo limite de ${envelope.categoria} (R$)`}
        inputMode="decimal"
        autoComplete="off"
        value={valor}
        onChange={(evento) => setValor(evento.target.value)}
        erro={erro ?? obterErrosDeCampo(alterar.error).limiteCentavos}
      />
      {alterar.isError && (
        <p role="alert" className="text-sm text-saida-texto">
          {obterMensagemDeErro(alterar.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={alterar.isPending}>
          Salvar limite
        </Botao>
        <Botao variante="secundaria" onClick={aoFechar} disabled={alterar.isPending}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

export function ItemEnvelope({ envelope }: { envelope: EnvelopeResposta }) {
  const excluir = useExcluirEnvelope();
  const [acao, setAcao] = useState<'alterar' | 'excluir' | null>(null);
  const aparencia = obterAparencia(obterMaiorFaixaPorPercentual(envelope.percentual));
  const preenchimento = Math.min(envelope.percentual, 100);

  return (
    <li className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{envelope.categoria}</h3>
        <SeloStatus tom={aparencia.tom}>{aparencia.rotulo}</SeloStatus>
      </div>

      <p className="mt-3 text-sm text-slate-700">
        <ValorDinheiro centavos={envelope.consumoCentavos} className="font-semibold" /> usados de{' '}
        <ValorDinheiro centavos={envelope.limiteCentavos} />
      </p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{envelope.percentual}%</p>
      <div
        role="progressbar"
        aria-label={`Consumo do envelope de ${envelope.categoria}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={preenchimento}
        aria-valuetext={`${envelope.percentual}% do limite usado`}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
      >
        {/* A largura muda com o percentual da API; é o único valor que o Tailwind não cobre. */}
        <div
          className={`h-full rounded-full ${aparencia.barra}`}
          style={{ width: `${preenchimento}%` }}
        />
      </div>

      {acao === null && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Botao
            variante="secundaria"
            onClick={() => setAcao('alterar')}
            aria-label={`Alterar limite de ${envelope.categoria}`}
          >
            Alterar limite
          </Botao>
          <Botao
            variante="fantasma"
            onClick={() => {
              excluir.reset();
              setAcao('excluir');
            }}
            aria-label={`Excluir envelope de ${envelope.categoria}`}
          >
            Excluir
          </Botao>
        </div>
      )}
      {acao === 'alterar' && (
        <FormularioLimite envelope={envelope} aoFechar={() => setAcao(null)} />
      )}
      {acao === 'excluir' && (
        <div className="mt-4">
          <Confirmacao
            titulo={`Excluir o envelope de ${envelope.categoria}?`}
            rotuloConfirmar="Excluir envelope"
            carregando={excluir.isPending}
            erro={excluir.error}
            aoConfirmar={() => excluir.mutate(envelope.id)}
            aoCancelar={() => setAcao(null)}
          >
            <p>
              O limite de {formatarMesPorExtenso(envelope.mes)} deixa de existir e os alertas deste
              envelope também são apagados. As transações não mudam.
            </p>
          </Confirmacao>
        </div>
      )}
    </li>
  );
}
