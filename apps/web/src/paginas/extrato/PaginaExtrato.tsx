import type { ConsultaTransacoes } from '@norte/domain';
import { useState } from 'react';
import { Link } from 'react-router';
import { obterMensagemDeErro } from '../../api/cliente';
import { useCategorias } from '../../api/useCategorias';
import { useContas } from '../../api/useContas';
import { useReclassificar, useTransacoes } from '../../api/useTransacoes';
import { Aviso } from '../../componentes/Aviso';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FILTROS_VAZIOS, FiltrosExtrato, temFiltro, type Filtros } from './FiltrosExtrato';
import { ItemTransacao } from './ItemTransacao';
import { Paginacao } from '../../componentes/Paginacao';

const TAMANHO_PAGINA = 20;

function montarConsulta(filtros: Filtros, pagina: number): ConsultaTransacoes {
  return {
    conta: filtros.conta || undefined,
    categoria: filtros.categoria || undefined,
    de: filtros.de || undefined,
    ate: filtros.ate || undefined,
    q: filtros.q || undefined,
    pagina,
    tamanho: TAMANHO_PAGINA,
  };
}

export function PaginaExtrato() {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  const [pagina, setPagina] = useState(1);
  const transacoes = useTransacoes(montarConsulta(filtros, pagina));
  const contas = useContas();
  const categorias = useCategorias();
  const reclassificar = useReclassificar();

  function aplicarFiltros(novos: Filtros) {
    setFiltros(novos);
    setPagina(1);
    reclassificar.reset();
  }

  const emEnvio = reclassificar.isPending ? reclassificar.variables : undefined;

  return (
    <>
      <CabecalhoPagina
        titulo="Extrato"
        descricao="As transações de todas as contas, já categorizadas. Troque a categoria quando precisar."
      />
      <FiltrosExtrato
        contas={contas.data ?? []}
        categorias={categorias.data ?? []}
        aoAplicar={aplicarFiltros}
      />

      {reclassificar.isSuccess && (
        <div className="mb-4">
          <Aviso tom="sucesso" titulo="Categoria alterada.">
            “{reclassificar.data.descricao}” agora está em {reclassificar.data.categoria}.
          </Aviso>
        </div>
      )}
      {reclassificar.isError && (
        <div className="mb-4">
          <Aviso tom="perigo" titulo="Não foi possível trocar a categoria.">
            {obterMensagemDeErro(reclassificar.error)}
          </Aviso>
        </div>
      )}

      <ConteudoDaConsulta
        consulta={transacoes}
        rotuloCarregando="Carregando o extrato…"
        vazio={(dados) => dados.itens.length === 0}
        estadoVazio={
          temFiltro(filtros) ? (
            <EstadoVazio
              titulo="Nenhuma transação encontrada"
              descricao="Nenhuma transação atende a estes filtros. Ajuste ou limpe os filtros."
            />
          ) : (
            <EstadoVazio
              titulo="Nenhuma transação ainda"
              descricao="As transações aparecem aqui depois que você conecta uma instituição."
              acao={
                <Link
                  to="/conexoes"
                  className="text-sm font-medium text-marca underline-offset-2 hover:underline"
                >
                  Conectar instituição
                </Link>
              }
            />
          )
        }
      >
        {(dados) => (
          <section aria-labelledby="titulo-transacoes">
            <h2 id="titulo-transacoes" className="mb-2 text-sm text-slate-600">
              {dados.total === 1 ? '1 transação' : `${dados.total} transações`}
            </h2>
            <ul
              aria-busy={transacoes.isFetching || undefined}
              className="divide-y divide-slate-200 rounded-cartao border border-slate-200 bg-cartao shadow-sm"
            >
              {dados.itens.map((transacao) => (
                <ItemTransacao
                  key={transacao.id}
                  transacao={transacao}
                  categorias={categorias.data ?? []}
                  categoriaEmEnvio={emEnvio?.id === transacao.id ? emEnvio.categoriaId : undefined}
                  aoReclassificar={(categoriaId) =>
                    reclassificar.mutate({ id: transacao.id, categoriaId })
                  }
                />
              ))}
            </ul>
            <Paginacao
              rotulo="Páginas do extrato"
              pagina={dados.pagina}
              tamanho={dados.tamanho}
              total={dados.total}
              aoMudar={setPagina}
            />
          </section>
        )}
      </ConteudoDaConsulta>
    </>
  );
}
