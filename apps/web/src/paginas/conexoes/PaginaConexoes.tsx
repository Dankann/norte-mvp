import { obterHoje, type ConexaoResposta } from '@norte/domain';
import { useState } from 'react';
import { useMe } from '../../api/useAutenticacao';
import { useConexoes } from '../../api/useConexoes';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { FormularioConexao } from './FormularioConexao';
import { ItemConexao } from './ItemConexao';

export function PaginaConexoes() {
  const { data: me } = useMe();
  const conexoes = useConexoes();
  const [conectando, setConectando] = useState(false);
  const [conectada, setConectada] = useState<string | null>(null);
  const hoje = obterHoje();

  function abrirFormulario() {
    setConectada(null);
    setConectando(true);
  }

  function aoConectar(conexao: ConexaoResposta) {
    setConectando(false);
    setConectada(conexao.instituicao);
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Conexões"
        descricao="Instituições conectadas, consentimentos e validade."
        acoes={!conectando && <Botao onClick={abrirFormulario}>Conectar instituição</Botao>}
      />
      <div className="space-y-4">
        {conectada && (
          <Aviso tom="sucesso" titulo={`${conectada} conectada.`}>
            As contas já entram no painel e no comprometido.
          </Aviso>
        )}
        <ConteudoDaConsulta
          consulta={conexoes}
          rotuloCarregando="Carregando as conexões…"
          vazio={(lista) => lista.length === 0 && !conectando}
          estadoVazio={
            <EstadoVazio
              titulo="Nenhuma instituição conectada"
              descricao="Conecte um banco, carteira ou corretora para o Norte ler suas contas."
              acao={<Botao onClick={abrirFormulario}>Conectar instituição</Botao>}
            />
          }
        >
          {(lista) => (
            <>
              {conectando && (
                <FormularioConexao
                  conexoes={lista}
                  aoConectar={aoConectar}
                  aoCancelar={() => setConectando(false)}
                />
              )}
              {lista.length > 0 && (
                <ul aria-label="Conexões do espaço" className="mt-4 space-y-4">
                  {lista.map((conexao) => (
                    <ItemConexao
                      key={conexao.id}
                      conexao={conexao}
                      consentidaPorMim={conexao.usuarioId === me?.usuario.id}
                      hoje={hoje}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </ConteudoDaConsulta>
      </div>
    </>
  );
}
