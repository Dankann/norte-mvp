import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { SecaoCategorias } from './SecaoCategorias';
import { SecaoInstituicoes } from './SecaoInstituicoes';
import { SecaoMetricas } from './SecaoMetricas';
import { SecaoRegras } from './SecaoRegras';
import { SecaoUsuarios } from './SecaoUsuarios';

export function PaginaAdmin() {
  return (
    <>
      <CabecalhoPagina
        titulo="Administração"
        descricao="Catálogo, categorias, regras, usuários e métricas."
      />
      <div className="space-y-6">
        <SecaoMetricas />
        <SecaoUsuarios />
        <SecaoInstituicoes />
        <SecaoCategorias />
        <SecaoRegras />
      </div>
    </>
  );
}
