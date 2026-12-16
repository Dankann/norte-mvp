import type { Plano, UsuarioAdminResposta } from '@norte/domain';
import { useState } from 'react';
import { obterMensagemDeErro } from '../../api/cliente';
import { useAlterarUsuario } from '../../api/useAdmin';
import { Botao } from '../../componentes/Botao';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { ROTULO_PAPEL_ESPACO, ROTULO_PLANO } from '../../componentes/rotulos';
import { SeloStatus } from '../../componentes/SeloStatus';
import { OPCOES_PLANO, ROTULO_PAPEL_SISTEMA, ROTULO_STATUS_USUARIO } from './rotulos';

function descreverEspaco(usuario: UsuarioAdminResposta): string {
  if (usuario.espaco === null) {
    return 'Sem espaço';
  }
  const partes = [usuario.espaco];
  if (usuario.papelEspaco) {
    partes.push(ROTULO_PAPEL_ESPACO[usuario.papelEspaco]);
  }
  if (usuario.plano) {
    partes.push(`Plano ${ROTULO_PLANO[usuario.plano]}`);
  }
  return partes.join(' · ');
}

export function ItemUsuario({ usuario }: { usuario: UsuarioAdminResposta }) {
  const alterar = useAlterarUsuario();
  const [plano, setPlano] = useState<Plano>(usuario.plano ?? 'FREE');
  const bloqueado = usuario.status === 'BLOQUEADO';
  const temPlano = usuario.espacoId !== null && usuario.plano !== null;
  const enviado = alterar.variables;

  function descreverSucesso(): string | null {
    if (!alterar.isSuccess || !enviado) {
      return null;
    }
    if (enviado.plano) {
      return `Plano de ${usuario.nome} alterado para ${ROTULO_PLANO[enviado.plano]}.`;
    }
    return enviado.status === 'BLOQUEADO'
      ? `${usuario.nome} foi bloqueado.`
      : `${usuario.nome} foi desbloqueado.`;
  }

  const sucesso = descreverSucesso();

  return (
    <li className="rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{usuario.nome}</h3>
          <p className="break-all text-sm text-slate-600">{usuario.email}</p>
        </div>
        <SeloStatus tom={bloqueado ? 'saida' : 'entrada'}>
          {ROTULO_STATUS_USUARIO[usuario.status]}
        </SeloStatus>
      </div>
      <p className="mt-2 text-sm text-slate-700">
        {ROTULO_PAPEL_SISTEMA[usuario.papelSistema]} · {descreverEspaco(usuario)}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Botao
          variante={bloqueado ? 'secundaria' : 'perigo'}
          carregando={alterar.isPending && enviado?.status !== undefined}
          disabled={alterar.isPending}
          aria-label={`${bloqueado ? 'Desbloquear' : 'Bloquear'} ${usuario.nome}`}
          onClick={() =>
            alterar.mutate({ id: usuario.id, status: bloqueado ? 'ATIVO' : 'BLOQUEADO' })
          }
        >
          {bloqueado ? 'Desbloquear' : 'Bloquear'}
        </Botao>
        {temPlano && (
          <>
            <CampoSelecao
              rotulo={`Plano do espaço de ${usuario.nome}`}
              opcoes={OPCOES_PLANO}
              value={plano}
              onChange={(evento) => setPlano(evento.target.value as Plano)}
              className="w-40"
            />
            <Botao
              variante="secundaria"
              carregando={alterar.isPending && enviado?.plano !== undefined}
              disabled={alterar.isPending || plano === usuario.plano}
              aria-label={`Alterar plano de ${usuario.nome}`}
              onClick={() => alterar.mutate({ id: usuario.id, plano })}
            >
              Alterar plano
            </Botao>
          </>
        )}
      </div>

      {alterar.isError && (
        <p role="alert" className="mt-3 text-sm text-saida-texto">
          {obterMensagemDeErro(alterar.error)}
        </p>
      )}
      {sucesso && (
        <p role="status" className="mt-3 text-sm text-slate-700">
          {sucesso}
        </p>
      )}
    </li>
  );
}
