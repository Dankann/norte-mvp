import { useMetricas } from '../../api/useAdmin';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';

export function SecaoMetricas() {
  const metricas = useMetricas();

  return (
    <Cartao titulo="Métricas">
      <ConteudoDaConsulta consulta={metricas} rotuloCarregando="Carregando as métricas…">
        {(dados) => (
          <div className="space-y-4">
            <dl className="flex flex-wrap gap-x-10 gap-y-3">
              <div>
                <dt className="text-sm text-slate-600">Usuários</dt>
                <dd className="text-2xl font-semibold text-slate-900">{dados.usuarios}</dd>
              </div>
              <div>
                <dt className="text-sm text-slate-600">Categorização automática</dt>
                <dd className="text-sm text-slate-900">
                  {dados.taxaCategorizacaoAutomatica}% das transações foram categorizadas
                  automaticamente
                </dd>
              </div>
            </dl>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Conexões por instituição</h3>
              {dados.conexoesPorInstituicao.length === 0 ? (
                <p className="mt-1 text-sm text-slate-600">Nenhuma conexão ainda.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-sm text-slate-700">
                  {dados.conexoesPorInstituicao.map((item) => (
                    <li key={item.instituicaoId}>
                      {item.nome}: {item.quantidade}{' '}
                      {item.quantidade === 1 ? 'conexão' : 'conexões'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </ConteudoDaConsulta>
    </Cartao>
  );
}
