import { useAdminInstituicoes } from '../../api/useAdmin';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FormularioNovaInstituicao } from './FormularioNovaInstituicao';
import { ItemInstituicao } from './ItemInstituicao';

export function SecaoInstituicoes() {
  const instituicoes = useAdminInstituicoes();

  return (
    <Cartao titulo="Instituições">
      <p className="-mt-2 mb-4 text-sm text-slate-600">
        O catálogo de instituições que as pessoas podem conectar. Desativar uma instituição a tira
        das novas conexões.
      </p>
      <ConteudoDaConsulta
        consulta={instituicoes}
        rotuloCarregando="Carregando as instituições…"
        vazio={(dados) => dados.length === 0}
        estadoVazio={<EstadoVazio titulo="Nenhuma instituição no catálogo" />}
      >
        {(dados) => (
          <ul className="space-y-3">
            {dados.map((instituicao) => (
              <ItemInstituicao key={instituicao.id} instituicao={instituicao} />
            ))}
          </ul>
        )}
      </ConteudoDaConsulta>
      <FormularioNovaInstituicao />
    </Cartao>
  );
}
