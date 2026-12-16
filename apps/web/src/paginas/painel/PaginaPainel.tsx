import type { ResumoResposta, SaldoPorTipo } from '@norte/domain';
import { Link } from 'react-router';
import { useMe } from '../../api/useAutenticacao';
import { useResumo } from '../../api/useResumo';
import { Aviso } from '../../componentes/Aviso';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { ROTULO_TIPO_CONTA } from '../../componentes/rotulos';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';
import { QuebraDeSaldos, type LinhaSaldo } from './QuebraDeSaldos';

const CLASSES_LINK = 'text-sm font-medium text-marca underline-offset-2 hover:underline';

const COR_POR_TIPO: Record<SaldoPorTipo['tipo'], { grafico: string; marcador: string }> = {
  CORRENTE: { grafico: 'var(--color-marca)', marcador: 'bg-marca' },
  POUPANCA: { grafico: 'var(--color-entrada)', marcador: 'bg-entrada' },
  INVESTIMENTO: { grafico: 'var(--color-investimento)', marcador: 'bg-investimento' },
};

const ATALHOS = [
  { caminho: '/comprometido', rotulo: 'Ver o comprometido detalhado' },
  { caminho: '/alertas', rotulo: 'Ver os alertas' },
  { caminho: '/conexoes', rotulo: 'Gerenciar conexões' },
];

function semContas(resumo: ResumoResposta): boolean {
  return resumo.porInstituicao.length === 0 && resumo.cartoes.length === 0;
}

function linhasPorInstituicao(resumo: ResumoResposta): LinhaSaldo[] {
  return resumo.porInstituicao.map((item) => ({
    chave: item.instituicaoId,
    rotulo: item.nome,
    saldoCentavos: item.saldoCentavos,
    corGrafico: 'var(--color-marca)',
    corMarcador: 'bg-marca',
  }));
}

function linhasPorTipo(resumo: ResumoResposta): LinhaSaldo[] {
  return resumo.porTipo.map((item) => ({
    chave: item.tipo,
    rotulo: ROTULO_TIPO_CONTA[item.tipo],
    saldoCentavos: item.saldoCentavos,
    corGrafico: COR_POR_TIPO[item.tipo].grafico,
    corMarcador: COR_POR_TIPO[item.tipo].marcador,
  }));
}

function ConteudoPainel({ dados }: { dados: ResumoResposta }) {
  const livreNegativo = dados.livreParaGastarCentavos < 0;
  return (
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
        <Cartao titulo="Saldo consolidado" className="sm:col-span-2 xl:col-span-1">
          <ValorDinheiro centavos={dados.saldoConsolidadoCentavos} destaque />
          <p className="mt-1 text-sm text-slate-600">
            Contas correntes, poupanças e investimentos. Cartões ficam à parte.
          </p>
        </Cartao>
        <Cartao
          titulo="Comprometido em 30 dias"
          acoes={
            <Link to="/comprometido" className={CLASSES_LINK}>
              Detalhar
            </Link>
          }
        >
          <ValorDinheiro centavos={dados.comprometido30Centavos} destaque />
          <p className="mt-1 text-sm text-slate-600">Faturas, parcelas e assinaturas.</p>
        </Cartao>
        <Cartao titulo="Livre para gastar">
          <ValorDinheiro centavos={dados.livreParaGastarCentavos} destaque />
          <p className="mt-1 text-sm text-slate-600">
            {livreNegativo
              ? 'Negativo: o comprometido em 30 dias passa do saldo das contas correntes.'
              : 'Saldo das contas correntes menos o comprometido em 30 dias.'}
          </p>
        </Cartao>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {dados.porInstituicao.length > 0 && (
          <QuebraDeSaldos
            titulo="Saldo por instituição"
            rotuloColuna="Instituição"
            linhas={linhasPorInstituicao(dados)}
          />
        )}
        {dados.porTipo.length > 0 && (
          <QuebraDeSaldos
            titulo="Saldo por tipo de conta"
            rotuloColuna="Tipo"
            linhas={linhasPorTipo(dados)}
          />
        )}
      </div>

      {dados.cartoes.length > 0 && (
        <Cartao titulo="Cartões">
          <ul className="divide-y divide-slate-100">
            {dados.cartoes.map((cartao) => (
              <li
                key={cartao.contaId}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
              >
                <span className="font-medium text-slate-900">{cartao.apelido}</span>
                <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <div className="flex gap-2">
                    <dt className="text-slate-600">Fatura aberta</dt>
                    <dd>
                      <ValorDinheiro centavos={cartao.faturaAbertaCentavos} />
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-slate-600">Limite</dt>
                    <dd>
                      {cartao.limiteCentavos === null ? (
                        'Não informado'
                      ) : (
                        <ValorDinheiro centavos={cartao.limiteCentavos} />
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <nav aria-label="Atalhos do painel">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {ATALHOS.map((atalho) => (
            <li key={atalho.caminho}>
              <Link to={atalho.caminho} className={CLASSES_LINK}>
                {atalho.rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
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
              <Link
                to="/conexoes"
                className="rounded-lg bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-marca/90"
              >
                Conectar instituição
              </Link>
            }
          />
        }
      >
        {(dados) => <ConteudoPainel dados={dados} />}
      </ConteudoDaConsulta>
    </>
  );
}
