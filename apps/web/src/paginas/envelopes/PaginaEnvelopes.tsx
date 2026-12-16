import {
  formatarMesPorExtenso,
  obterHoje,
  obterMes,
  somarMeses,
  validarMes,
  type EnvelopeResposta,
  type Mes,
} from '@norte/domain';
import { useState } from 'react';
import { useCategorias } from '../../api/useCategorias';
import { useEnvelopes } from '../../api/useEnvelopes';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Campo } from '../../componentes/Campo';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FormularioEnvelope } from './FormularioEnvelope';
import { ItemEnvelope } from './ItemEnvelope';

function deslocarMes(mes: Mes, meses: number): Mes {
  return obterMes(somarMeses(`${mes}-01`, meses));
}

function SeletorMes({ mes, aoMudar }: { mes: Mes; aoMudar: (mes: Mes) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Botao
        variante="secundaria"
        aria-label="Mês anterior"
        onClick={() => aoMudar(deslocarMes(mes, -1))}
      >
        <span aria-hidden="true">‹</span>
      </Botao>
      <Campo
        rotulo="Mês"
        type="month"
        value={mes}
        onChange={(evento) => {
          if (validarMes(evento.target.value)) {
            aoMudar(evento.target.value);
          }
        }}
        className="w-44"
      />
      <Botao
        variante="secundaria"
        aria-label="Próximo mês"
        onClick={() => aoMudar(deslocarMes(mes, 1))}
      >
        <span aria-hidden="true">›</span>
      </Botao>
    </div>
  );
}

export function PaginaEnvelopes() {
  const [mes, setMes] = useState<Mes>(() => obterMes(obterHoje()));
  const [criado, setCriado] = useState<EnvelopeResposta | null>(null);
  const envelopes = useEnvelopes(mes);
  const categorias = useCategorias();
  const mesPorExtenso = formatarMesPorExtenso(mes);

  function mudarMes(novo: Mes) {
    setMes(novo);
    setCriado(null);
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Envelopes"
        descricao="Um limite mensal por categoria e quanto dele você já usou."
        acoes={<SeletorMes mes={mes} aoMudar={mudarMes} />}
      />

      <section aria-labelledby="titulo-envelopes-do-mes" className="space-y-4">
        <h2 id="titulo-envelopes-do-mes" className="text-base font-semibold text-slate-900">
          Envelopes de {mesPorExtenso}
        </h2>
        {criado && (
          <Aviso tom="sucesso" titulo="Envelope criado.">
            {criado.categoria}, com limite para {formatarMesPorExtenso(criado.mes)}.
          </Aviso>
        )}
        <ConteudoDaConsulta
          consulta={envelopes}
          rotuloCarregando="Carregando os envelopes…"
          vazio={(dados) => dados.length === 0}
          estadoVazio={
            <EstadoVazio
              titulo={`Nenhum envelope em ${mesPorExtenso}`}
              descricao="Crie um envelope abaixo para acompanhar o consumo de uma categoria."
            />
          }
        >
          {(dados) => (
            <ul className="grid gap-4 md:grid-cols-2">
              {dados.map((envelope) => (
                <ItemEnvelope key={envelope.id} envelope={envelope} />
              ))}
            </ul>
          )}
        </ConteudoDaConsulta>
      </section>

      <Cartao titulo="Novo envelope" className="mt-8">
        <FormularioEnvelope
          key={mes}
          categorias={categorias.data ?? []}
          mesInicial={mes}
          aoCriar={(envelope) => {
            setMes(envelope.mes);
            setCriado(envelope);
          }}
        />
      </Cartao>
    </>
  );
}
