import { useAdminCategorias, useRegrasCategorizacao } from '../../api/useAdmin';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FormularioNovaRegra } from './FormularioNovaRegra';
import { ItemRegra } from './ItemRegra';

export function SecaoRegras() {
  const regras = useRegrasCategorizacao();
  const categorias = useAdminCategorias();

  return (
    <Cartao titulo="Regras de categorização">
      <p className="-mt-2 mb-4 text-sm text-slate-600">
        Quando duas regras casam com a mesma descrição, vence a de menor ordem. Regras novas valem
        só para as transações importadas depois delas.
      </p>
      <ConteudoDaConsulta
        consulta={regras}
        rotuloCarregando="Carregando as regras…"
        vazio={(dados) => dados.length === 0}
        estadoVazio={<EstadoVazio titulo="Nenhuma regra cadastrada" />}
      >
        {(dados) => (
          <ul className="space-y-3">
            {dados.map((regra) => (
              <ItemRegra key={regra.id} regra={regra} />
            ))}
          </ul>
        )}
      </ConteudoDaConsulta>
      <FormularioNovaRegra categorias={categorias.data ?? []} />
    </Cartao>
  );
}
