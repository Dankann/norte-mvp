import { useMe } from '../../api/useAutenticacao';
import { useConexoes } from '../../api/useConexoes';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { ItemConsentimento } from './ItemConsentimento';
import { SecaoAuditoria } from './SecaoAuditoria';
import { SecaoExcluirConta } from './SecaoExcluirConta';
import { SecaoExportacao } from './SecaoExportacao';

export function PaginaPrivacidade() {
  const { data: me } = useMe();
  const conexoes = useConexoes();

  return (
    <>
      <CabecalhoPagina
        titulo="Privacidade"
        descricao="Seus consentimentos, a exportação dos dados, a trilha de auditoria e a exclusão da conta."
      />
      <div className="space-y-6">
        <Cartao titulo="Consentimentos">
          <ConteudoDaConsulta
            consulta={conexoes}
            rotuloCarregando="Carregando os consentimentos…"
            vazio={(dados) => dados.length === 0}
            estadoVazio={
              <EstadoVazio
                titulo="Nenhum consentimento"
                descricao="Quando você conectar uma instituição, o consentimento aparece aqui."
              />
            }
          >
            {(dados) => (
              <ul className="divide-y divide-slate-200">
                {dados.map((conexao) => (
                  <ItemConsentimento
                    key={conexao.id}
                    conexao={conexao}
                    usuarioId={me?.usuario.id}
                  />
                ))}
              </ul>
            )}
          </ConteudoDaConsulta>
        </Cartao>
        <SecaoExportacao />
        <SecaoAuditoria />
        {me && <SecaoExcluirConta me={me} />}
      </div>
    </>
  );
}
