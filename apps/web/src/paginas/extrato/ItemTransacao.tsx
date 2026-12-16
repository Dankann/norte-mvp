import type { CategoriaResposta, TransacaoResposta } from '@norte/domain';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { SeloStatus } from '../../componentes/SeloStatus';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';
import { formatarData } from '../../componentes/formatarDatas';

export interface ItemTransacaoProps {
  transacao: TransacaoResposta;
  categorias: readonly CategoriaResposta[];
  /** Categoria enviada e ainda sem resposta, mostrada no seletor enquanto a API responde. */
  categoriaEmEnvio?: string;
  aoReclassificar: (categoriaId: string) => void;
}

function ValorTransacao({ transacao }: { transacao: TransacaoResposta }) {
  const entrada = transacao.tipo === 'ENTRADA';
  return (
    <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
      <span className="text-xs font-medium tracking-wide text-slate-600 uppercase">
        {entrada ? 'Entrada' : 'Saída'}
      </span>
      <span className="text-base font-semibold">
        {entrada && (
          <span aria-hidden="true" className="text-entrada-texto">
            +
          </span>
        )}
        <ValorDinheiro
          centavos={entrada ? transacao.valorCentavos : -transacao.valorCentavos}
          tom={entrada ? 'entrada' : 'saida'}
        />
      </span>
    </div>
  );
}

export function ItemTransacao({
  transacao,
  categorias,
  categoriaEmEnvio,
  aoReclassificar,
}: ItemTransacaoProps) {
  const temParcela = transacao.parcelaAtual !== null && transacao.parcelasTotal !== null;
  const categoriaMostrada = categoriaEmEnvio ?? transacao.categoriaId ?? '';
  const opcoes = categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }));
  // Enquanto a lista de categorias não chega, o seletor mostra ao menos a categoria atual.
  if (
    transacao.categoriaId !== null &&
    transacao.categoria !== null &&
    !opcoes.some((opcao) => opcao.valor === transacao.categoriaId)
  ) {
    opcoes.unshift({ valor: transacao.categoriaId, rotulo: transacao.categoria });
  }

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words text-slate-900">{transacao.descricao}</p>
        <p className="mt-1 text-sm text-slate-600">
          <time dateTime={transacao.data}>{formatarData(transacao.data)}</time>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {transacao.conta}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {transacao.instituicao}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CampoSelecao
            rotulo="Categoria"
            aria-label={`Categoria de ${transacao.descricao}`}
            opcaoVazia={transacao.categoriaId === null ? 'Sem categoria' : undefined}
            opcoes={opcoes}
            value={categoriaMostrada}
            disabled={categoriaEmEnvio !== undefined}
            onChange={(evento) => {
              const categoriaId = evento.target.value;
              if (categoriaId && categoriaId !== transacao.categoriaId) {
                aoReclassificar(categoriaId);
              }
            }}
            className="w-full sm:w-56"
          />
          <div className="flex flex-wrap gap-2 self-end pb-1">
            {temParcela && (
              <SeloStatus>
                Parcela {transacao.parcelaAtual}/{transacao.parcelasTotal}
              </SeloStatus>
            )}
            {transacao.categoriaManual && <SeloStatus tom="marca">Categoria manual</SeloStatus>}
          </div>
        </div>
      </div>
      <ValorTransacao transacao={transacao} />
    </li>
  );
}
