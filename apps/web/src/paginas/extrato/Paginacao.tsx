import { Botao } from '../../componentes/Botao';

export interface PaginacaoProps {
  /** Nome da navegação para leitor de tela, como "Páginas do extrato". */
  rotulo: string;
  pagina: number;
  tamanho: number;
  total: number;
  aoMudar: (pagina: number) => void;
}

/** Anterior e próxima para uma resposta `{ pagina, tamanho, total }`. Some quando tudo cabe em uma. */
export function Paginacao({ rotulo, pagina, tamanho, total, aoMudar }: PaginacaoProps) {
  const totalPaginas = Math.max(1, Math.ceil(total / tamanho));
  if (totalPaginas === 1 && pagina === 1) {
    return null;
  }
  return (
    <nav aria-label={rotulo} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-600">
        Página {pagina} de {totalPaginas}
      </p>
      <div className="flex gap-2">
        <Botao variante="secundaria" disabled={pagina <= 1} onClick={() => aoMudar(pagina - 1)}>
          Anterior
        </Botao>
        <Botao
          variante="secundaria"
          disabled={pagina >= totalPaginas}
          onClick={() => aoMudar(pagina + 1)}
        >
          Próxima
        </Botao>
      </div>
    </nav>
  );
}
