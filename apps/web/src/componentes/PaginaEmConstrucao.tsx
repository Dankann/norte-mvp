import { CabecalhoPagina } from './CabecalhoPagina';
import { EstadoVazio } from './EstadoVazio';

export interface PaginaEmConstrucaoProps {
  titulo: string;
  descricao: string;
}

/** Tela autenticada ainda sem conteúdo. */
export function PaginaEmConstrucao({ titulo, descricao }: PaginaEmConstrucaoProps) {
  return (
    <>
      <CabecalhoPagina titulo={titulo} descricao={descricao} />
      <EstadoVazio titulo="Nada por aqui ainda" descricao="Esta tela está em construção." />
    </>
  );
}
