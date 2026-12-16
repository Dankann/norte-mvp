import type { ResumoResposta } from '@norte/domain';
import { Link } from 'react-router';
import { useMe } from '../../api/useAutenticacao';
import { useResumo } from '../../api/useResumo';
import { Aviso } from '../../componentes/Aviso';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';

const CLASSES_LINK = 'text-sm font-medium text-marca underline-offset-2 hover:underline';

function semContas(resumo: ResumoResposta): boolean {
  return resumo.porInstituicao.length === 0 && resumo.cartoes.length === 0;
}

export function PaginaPainel() {
  const { data: me } = useMe();
  const resumo = useResumo();
  const primeiroNome = me?.usuario.nome.split(' ')[0];

  return (
    <>
      <CabecalhoPagina
        titulo={primeiroNome ? `Olá, ${primeiroNome}` : 'Painel'}
        descricao="Sua visão consolidada e o que já está comprometido nos próximos 30 dias."
      />
      <ConteudoDaConsulta
        consulta={resumo}
        rotuloCarregando="Carregando o painel…"
        vazio={semContas}
        estadoVazio={
          <EstadoVazio
            titulo="Nenhuma instituição conectada"
            descricao="Conecte um banco, carteira ou corretora para ver seus saldos aqui."
            acao={
              <Link to="/conexoes" className={CLASSES_LINK}>
                Conectar instituição
              </Link>
            }
          />
        }
      >
        {(dados) => (
          <div className="space-y-4">
            {dados.conexoesDesatualizadas > 0 && (
              <Aviso
                tom="atencao"
                titulo="Dados desatualizados"
                acao={
                  <Link to="/conexoes" className={CLASSES_LINK}>
                    Ver conexões
                  </Link>
                }
              >
                {dados.conexoesDesatualizadas === 1
                  ? 'Uma conexão expirou e não sincroniza mais.'
                  : `${dados.conexoesDesatualizadas} conexões expiraram e não sincronizam mais.`}
              </Aviso>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Cartao titulo="Saldo consolidado">
                <ValorDinheiro centavos={dados.saldoConsolidadoCentavos} destaque />
              </Cartao>
              <Cartao titulo="Comprometido em 30 dias">
                <ValorDinheiro centavos={dados.comprometido30Centavos} destaque />
              </Cartao>
              <Cartao titulo="Livre para gastar">
                <ValorDinheiro centavos={dados.livreParaGastarCentavos} destaque />
              </Cartao>
            </div>
          </div>
        )}
      </ConteudoDaConsulta>
    </>
  );
}
