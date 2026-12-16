import type { ConexaoResposta, StatusConexao } from '@norte/domain';
import { useState } from 'react';
import { useRevogar } from '../../api/useConexoes';
import { Botao } from '../../componentes/Botao';
import { formatarDataDoInstante } from '../../componentes/formatarDatas';
import { ROTULO_ESCOPO, ROTULO_STATUS_CONEXAO } from '../../componentes/rotulos';
import { SeloStatus, type TomSelo } from '../../componentes/SeloStatus';
import { Confirmacao } from '../../componentes/Confirmacao';

const TOM_STATUS: Readonly<Record<StatusConexao, TomSelo>> = {
  ATIVA: 'entrada',
  EXPIRADA: 'atencao',
  REVOGADA: 'neutro',
};

export interface ItemConsentimentoProps {
  conexao: ConexaoResposta;
  /** Id de quem está na sessão: só quem consentiu revoga (R4). */
  usuarioId: string | undefined;
}

export function ItemConsentimento({ conexao, usuarioId }: ItemConsentimentoProps) {
  const revogar = useRevogar();
  const [confirmando, setConfirmando] = useState(false);
  const consentiuVoce = conexao.usuarioId === usuarioId;
  const podeRevogar = consentiuVoce && conexao.status !== 'REVOGADA';

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium text-slate-900">{conexao.instituicao}</p>
        <SeloStatus tom={TOM_STATUS[conexao.status]}>
          {ROTULO_STATUS_CONEXAO[conexao.status]}
        </SeloStatus>
      </div>
      <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div className="flex flex-wrap gap-1">
          <dt className="text-slate-600">Escopos:</dt>
          <dd className="text-slate-900">
            {conexao.escopos.map((escopo) => ROTULO_ESCOPO[escopo]).join(', ')}
          </dd>
        </div>
        <div className="flex flex-wrap gap-1">
          <dt className="text-slate-600">Consentido por:</dt>
          <dd className="text-slate-900">
            {conexao.usuario}
            {consentiuVoce && ' (você)'}
          </dd>
        </div>
        <div className="flex flex-wrap gap-1">
          <dt className="text-slate-600">Consentido em:</dt>
          <dd className="text-slate-900">{formatarDataDoInstante(conexao.consentidoEm)}</dd>
        </div>
        <div className="flex flex-wrap gap-1">
          <dt className="text-slate-600">Validade:</dt>
          <dd className="text-slate-900">{formatarDataDoInstante(conexao.expiraEm)}</dd>
        </div>
      </dl>

      {podeRevogar && !confirmando && (
        <Botao
          variante="secundaria"
          className="mt-3"
          aria-label={`Revogar consentimento de ${conexao.instituicao}`}
          onClick={() => {
            revogar.reset();
            setConfirmando(true);
          }}
        >
          Revogar consentimento
        </Botao>
      )}
      {podeRevogar && confirmando && (
        <div className="mt-3">
          <Confirmacao
            titulo={`Revogar o consentimento de ${conexao.instituicao}?`}
            rotuloConfirmar="Confirmar revogação"
            carregando={revogar.isPending}
            erro={revogar.error}
            aoConfirmar={() =>
              revogar.mutate(conexao.id, { onSuccess: () => setConfirmando(false) })
            }
            aoCancelar={() => setConfirmando(false)}
          >
            <p>
              A conexão deixa de sincronizar. As contas, transações, faturas e assinaturas dela saem
              do espaço, e os envelopes passam a contar sem essas transações.
            </p>
            <p>O registro do consentimento fica neste histórico, como revogado.</p>
          </Confirmacao>
        </div>
      )}
      {!consentiuVoce && conexao.status !== 'REVOGADA' && (
        <p className="mt-3 text-sm text-slate-600">
          Só {conexao.usuario}, que deu o consentimento, pode revogá-lo.
        </p>
      )}
    </li>
  );
}
