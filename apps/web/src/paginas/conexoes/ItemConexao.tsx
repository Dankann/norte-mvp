import {
  calcularDiasAteExpirar,
  PRAZOS_MESES,
  verificarAvisoExpiracao,
  type ConexaoResposta,
  type Data,
  type PrazoMeses,
  type StatusConexao,
} from '@norte/domain';
import { useId, useState, type FormEvent } from 'react';
import { obterMensagemDeErro } from '../../api/cliente';
import { useRenovar, useRevogar, useSincronizar } from '../../api/useConexoes';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { formatarDataDoInstante } from '../../componentes/formatarDatas';
import { ROTULO_ESCOPO, ROTULO_STATUS_CONEXAO } from '../../componentes/rotulos';
import { SeloStatus, type TomSelo } from '../../componentes/SeloStatus';

const TOM_STATUS: Record<StatusConexao, TomSelo> = {
  ATIVA: 'entrada',
  EXPIRADA: 'atencao',
  REVOGADA: 'neutro',
};

export const OPCOES_PRAZO = PRAZOS_MESES.map((prazo) => ({
  valor: String(prazo),
  rotulo: `${prazo} meses`,
}));

function descreverExpiracao(dias: number): string {
  if (dias <= 0) {
    return 'O consentimento expira hoje.';
  }
  return dias === 1
    ? 'O consentimento expira em 1 dia.'
    : `O consentimento expira em ${dias} dias.`;
}

type Painel = 'nenhum' | 'renovar' | 'revogar';

export interface ItemConexaoProps {
  conexao: ConexaoResposta;
  /** Só quem consentiu renova e revoga (R4). */
  consentidaPorMim: boolean;
  hoje: Data;
}

export function ItemConexao({ conexao, consentidaPorMim, hoje }: ItemConexaoProps) {
  const sincronizar = useSincronizar();
  const renovar = useRenovar();
  const revogar = useRevogar();
  const [painel, setPainel] = useState<Painel>('nenhum');
  const [prazo, setPrazo] = useState<PrazoMeses>(12);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const idTitulo = useId();
  const idRestricao = useId();
  const idRevogacao = useId();

  const ativa = conexao.status === 'ATIVA';
  const revogada = conexao.status === 'REVOGADA';
  const avisarExpiracao = verificarAvisoExpiracao(conexao, hoje);
  const erro = sincronizar.error ?? renovar.error ?? revogar.error;

  function limparRetornos() {
    sincronizar.reset();
    renovar.reset();
    revogar.reset();
    setSucesso(null);
  }

  function abrir(proximo: Painel) {
    limparRetornos();
    setPainel((atual) => (atual === proximo ? 'nenhum' : proximo));
  }

  function aoSincronizar() {
    limparRetornos();
    setPainel('nenhum');
    sincronizar.mutate(conexao.id, { onSuccess: () => setSucesso('Conexão sincronizada.') });
  }

  function aoRenovar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    renovar.mutate(
      { id: conexao.id, prazoMeses: prazo },
      {
        onSuccess: () => {
          setPainel('nenhum');
          setSucesso(`Consentimento renovado por ${prazo} meses.`);
        },
      },
    );
  }

  function aoRevogar() {
    revogar.mutate(conexao.id, {
      onSuccess: () => {
        setPainel('nenhum');
        setSucesso('Consentimento revogado. Os dados desta conexão foram apagados.');
      },
    });
  }

  return (
    <li
      aria-labelledby={idTitulo}
      className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={idTitulo} className="text-base font-semibold text-slate-900">
          {conexao.instituicao}
        </h2>
        <SeloStatus tom={TOM_STATUS[conexao.status]}>
          {ROTULO_STATUS_CONEXAO[conexao.status]}
        </SeloStatus>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-600">Escopos</dt>
          <dd className="font-medium text-slate-900">
            {conexao.escopos.map((escopo) => ROTULO_ESCOPO[escopo]).join(', ')}
          </dd>
        </div>
        <div>
          <dt className="text-slate-600">Consentida por</dt>
          <dd className="font-medium text-slate-900">
            {consentidaPorMim ? `Você (${conexao.usuario})` : conexao.usuario}
          </dd>
        </div>
        <div>
          <dt className="text-slate-600">Consentimento em</dt>
          <dd className="font-medium text-slate-900">
            {formatarDataDoInstante(conexao.consentidoEm)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-600">{revogada ? 'Validade era até' : 'Válida até'}</dt>
          <dd className="font-medium text-slate-900">{formatarDataDoInstante(conexao.expiraEm)}</dd>
        </div>
        <div>
          <dt className="text-slate-600">Última sincronização</dt>
          <dd className="font-medium text-slate-900">
            {conexao.ultimaSincEm
              ? formatarDataDoInstante(conexao.ultimaSincEm)
              : 'Ainda não sincronizada'}
          </dd>
        </div>
      </dl>

      <div className="mt-4 space-y-3">
        {avisarExpiracao && (
          <Aviso tom="atencao" titulo="Consentimento perto do fim">
            {descreverExpiracao(calcularDiasAteExpirar(conexao.expiraEm, hoje))}{' '}
            {consentidaPorMim
              ? 'Renove para continuar sincronizando.'
              : `Só ${conexao.usuario} pode renovar.`}
          </Aviso>
        )}
        {conexao.status === 'EXPIRADA' && (
          <Aviso tom="atencao" titulo="Dados desatualizados">
            O consentimento expirou e esta conexão não sincroniza mais. As contas continuam nos
            totais com os últimos dados recebidos.{' '}
            {consentidaPorMim
              ? 'Renove para voltar a sincronizar.'
              : `Só ${conexao.usuario} pode renovar.`}
          </Aviso>
        )}
        {revogada && (
          <p className="text-sm text-slate-600">
            Consentimento revogado. A conexão fica aqui como histórico e não tem mais dados.
          </p>
        )}
      </div>

      {!revogada && (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {ativa && (
              <Botao
                variante="secundaria"
                carregando={sincronizar.isPending}
                onClick={aoSincronizar}
              >
                Sincronizar
              </Botao>
            )}
            <Botao
              variante="secundaria"
              disabled={!consentidaPorMim}
              aria-describedby={consentidaPorMim ? undefined : idRestricao}
              aria-expanded={consentidaPorMim ? painel === 'renovar' : undefined}
              onClick={() => abrir('renovar')}
            >
              Renovar
            </Botao>
            <Botao
              variante="secundaria"
              disabled={!consentidaPorMim}
              aria-describedby={consentidaPorMim ? undefined : idRestricao}
              aria-expanded={consentidaPorMim ? painel === 'revogar' : undefined}
              onClick={() => abrir('revogar')}
            >
              Revogar
            </Botao>
          </div>
          {!consentidaPorMim && (
            <p id={idRestricao} className="mt-2 text-sm text-slate-600">
              Só {conexao.usuario}, que deu o consentimento, pode renovar ou revogar esta conexão.
            </p>
          )}
        </>
      )}

      {painel === 'renovar' && (
        <form
          onSubmit={aoRenovar}
          className="mt-4 flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-4"
        >
          <CampoSelecao
            rotulo="Novo prazo do consentimento"
            opcoes={OPCOES_PRAZO}
            value={String(prazo)}
            onChange={(evento) => setPrazo(Number(evento.target.value) as PrazoMeses)}
            className="w-full sm:w-56"
          />
          <div className="flex flex-wrap gap-2">
            <Botao type="submit" carregando={renovar.isPending}>
              Confirmar renovação
            </Botao>
            <Botao variante="fantasma" onClick={() => setPainel('nenhum')}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}

      {painel === 'revogar' && (
        <div
          role="group"
          aria-labelledby={idRevogacao}
          className="mt-4 rounded-lg border border-saida/40 bg-saida/5 p-4 text-sm text-slate-800"
        >
          <p id={idRevogacao} className="font-semibold text-slate-900">
            Revogar o consentimento de {conexao.instituicao}?
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>As contas, transações, faturas e assinaturas desta conexão serão apagadas.</li>
            <li>Os envelopes continuam, mas o consumo deles cai sem essas transações.</li>
            <li>A conexão fica na lista como revogada, para o histórico de consentimentos.</li>
            <li>
              Não dá para desfazer. Para ver esses dados de novo, conecte a instituição outra vez.
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Botao variante="perigo" carregando={revogar.isPending} onClick={aoRevogar}>
              Confirmar revogação
            </Botao>
            <Botao variante="fantasma" onClick={() => setPainel('nenhum')}>
              Cancelar
            </Botao>
          </div>
        </div>
      )}

      {(erro || sucesso) && (
        <div className="mt-4">
          {erro ? (
            <Aviso tom="perigo" titulo="Não foi possível concluir.">
              {obterMensagemDeErro(erro)}
            </Aviso>
          ) : (
            <Aviso tom="sucesso">{sucesso}</Aviso>
          )}
        </div>
      )}
    </li>
  );
}
