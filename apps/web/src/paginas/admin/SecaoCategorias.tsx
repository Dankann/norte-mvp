import { useAdminCategorias } from '../../api/useAdmin';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FormularioNovaCategoria } from './FormularioNovaCategoria';
import { ItemCategoria } from './ItemCategoria';

export function SecaoCategorias() {
  const categorias = useAdminCategorias();

  return (
    <Cartao titulo="Categorias">
      <ConteudoDaConsulta
        consulta={categorias}
        rotuloCarregando="Carregando as categorias…"
        vazio={(dados) => dados.length === 0}
        estadoVazio={<EstadoVazio titulo="Nenhuma categoria cadastrada" />}
      >
        {(dados) => (
          <ul className="grid gap-3 md:grid-cols-2">
            {dados.map((categoria) => (
              <ItemCategoria key={categoria.id} categoria={categoria} />
            ))}
          </ul>
        )}
      </ConteudoDaConsulta>
      <FormularioNovaCategoria />
    </Cartao>
  );
}
