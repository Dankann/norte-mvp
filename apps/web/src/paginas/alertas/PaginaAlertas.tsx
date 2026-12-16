import type { AlertaResposta, TipoAlerta } from '@norte/domain';
import { useId, useState } from 'react';
import { obterMensagemDeErro } from '../../api/cliente';
import { useAlertas, useMarcarAlerta } from '../../api/useAlertas';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { formatarDataDoInstante } from '../../componentes/formatarDatas';
import { ROTULO_TIPO_ALERTA } from '../../componentes/rotulos';
import { SeloStatus, type TomSelo } from '../../componentes/SeloStatus';

const TAMANHO_PAGINA = 20;

const TOM_TIPO: Record<TipoAlerta, TomSelo> = {
  ENVELOPE: 'atencao',
  FATURA: 'saida',
  VENCIMENTO: 'saida',
};

function ItemAlerta({
  alerta,
  marcando,
  aoMarcar,
}: {
  alerta: AlertaResposta;
  marcando: boolean;
  aoMarcar: (lido: boolean) => void;
}) {
  const idMensagem = useId();
  return (
    <li
      className={`flex flex-col gap-3 rounded-cartao border bg-cartao p-4 shadow-sm sm:flex-row sm:items-start sm:justify-between ${
        alerta.lido ? 'border-slate-200' : 'border-l-4 border-slate-200 border-l-marca'
      }`}
    >
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <SeloStatus tom={TOM_TIPO[alerta.tipo]}>{ROTULO_TIPO_ALERTA[alerta.tipo]}</SeloStatus>
          {alerta.lido ? (
            <span className="text-xs text-slate-600">Lido</span>
          ) : (
            <SeloStatus tom="marca">Não lido</SeloStatus>
          )}
          <span className="text-xs text-slate-600">{formatarDataDoInstante(alerta.criadoEm)}</span>
        </div>
        <p
          id={idMensagem}
          className={`text-sm break-words text-slate-900 ${alerta.lido ? '' : 'font-semibold'}`}
        >
          {alerta.mensagem}
        </p>
      </div>
      <Botao
        variante="secundaria"
        carregando={marcando}
        aria-describedby={idMensagem}
        onClick={() => aoMarcar(!alerta.lido)}
        className="shrink-0 self-start"
      >
        {alerta.lido ? 'Marcar como não lido' : 'Marcar como lido'}
      </Botao>
    </li>
  );
}

export function PaginaAlertas() {
  const [pagina, setPagina] = useState(1);
  const alertas = useAlertas({ pagina, tamanho: TAMANHO_PAGINA });
  const marcar = useMarcarAlerta();

  return (
    <>
      <CabecalhoPagina
        titulo="Alertas"
        descricao="Avisos de envelopes, faturas acima do livre para gastar e vencimentos próximos."
      />
      <ConteudoDaConsulta
        consulta={alertas}
        rotuloCarregando="Carregando os alertas…"
        vazio={(dados) => dados.total === 0}
        estadoVazio={
          <EstadoVazio
            titulo="Nenhum alerta por enquanto"
            descricao="Quando um envelope chegar perto do limite ou uma fatura pedir atenção, o aviso aparece aqui."
          />
        }
      >
        {(dados) => {
          const totalPaginas = Math.max(1, Math.ceil(dados.total / dados.tamanho));
          return (
            <div className="space-y-4">
              {marcar.isError && (
                <Aviso tom="perigo" titulo="Não foi possível atualizar o alerta.">
                  {obterMensagemDeErro(marcar.error)}
                </Aviso>
              )}
              <ul aria-label="Alertas" className="space-y-3">
                {dados.itens.map((alerta) => (
                  <ItemAlerta
                    key={alerta.id}
                    alerta={alerta}
                    marcando={marcar.isPending && marcar.variables.id === alerta.id}
                    aoMarcar={(lido) => marcar.mutate({ id: alerta.id, lido })}
                  />
                ))}
              </ul>
              {totalPaginas > 1 && (
                <nav
                  aria-label="Páginas de alertas"
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <Botao
                    variante="secundaria"
                    disabled={pagina <= 1}
                    onClick={() => setPagina((atual) => atual - 1)}
                  >
                    Anterior
                  </Botao>
                  <span className="text-sm text-slate-600">
                    Página {dados.pagina} de {totalPaginas}
                  </span>
                  <Botao
                    variante="secundaria"
                    disabled={pagina >= totalPaginas}
                    onClick={() => setPagina((atual) => atual + 1)}
                  >
                    Próxima
                  </Botao>
                </nav>
              )}
            </div>
          );
        }}
      </ConteudoDaConsulta>
    </>
  );
}
