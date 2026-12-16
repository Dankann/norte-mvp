import { obterPrimeiroNome, type MembroResposta } from '@norte/domain';
import { useState } from 'react';
import { useRemoverMembro } from '../../api/useEspaco';
import { Botao } from '../../componentes/Botao';
import { SeloStatus } from '../../componentes/SeloStatus';
import { ROTULO_PAPEL_ESPACO } from '../../componentes/rotulos';
import { Confirmacao } from '../../componentes/Confirmacao';

export interface ItemMembroProps {
  membro: MembroResposta;
  ehVoce: boolean;
  /** Só o titular remove, e só o segundo titular pode sair. */
  podeRemover: boolean;
}

export function ItemMembro({ membro, ehVoce, podeRemover }: ItemMembroProps) {
  const remover = useRemoverMembro();
  const [confirmando, setConfirmando] = useState(false);
  const primeiroNome = obterPrimeiroNome(membro.nome);

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-slate-900">
            {membro.nome}
            {ehVoce && <span className="font-normal text-slate-600"> (você)</span>}
          </p>
          <p className="text-sm break-all text-slate-600">{membro.email}</p>
        </div>
        <SeloStatus tom={membro.papel === 'TITULAR' ? 'marca' : 'neutro'}>
          {ROTULO_PAPEL_ESPACO[membro.papel]}
        </SeloStatus>
      </div>
      {podeRemover && !confirmando && (
        <Botao
          variante="secundaria"
          className="mt-3"
          aria-label={`Remover ${membro.nome} do espaço`}
          onClick={() => {
            remover.reset();
            setConfirmando(true);
          }}
        >
          Remover
        </Botao>
      )}
      {podeRemover && confirmando && (
        <div className="mt-3">
          <Confirmacao
            titulo={`Remover ${membro.nome} do espaço?`}
            rotuloConfirmar="Remover do espaço"
            carregando={remover.isPending}
            erro={remover.error}
            aoConfirmar={() => remover.mutate(membro.usuarioId)}
            aoCancelar={() => setConfirmando(false)}
          >
            <p>
              As conexões que {primeiroNome} consentiu são revogadas agora, e as contas, transações
              e faturas delas saem do espaço. Os registros de consentimento ficam no histórico.
            </p>
            <p>
              {primeiroNome} passa a ter um espaço Free próprio e vazio, e precisa entrar de novo.
            </p>
          </Confirmacao>
        </div>
      )}
    </li>
  );
}
