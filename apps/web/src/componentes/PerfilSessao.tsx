import type { MeResposta } from '@norte/domain';
import { useSair } from '../api/useAutenticacao';
import { Botao } from './Botao';
import { Icone } from './Icone';
import { SeloStatus } from './SeloStatus';
import { ROTULO_PLANO } from './rotulos';

export interface PerfilSessaoProps {
  me: MeResposta;
}

/** Nome do usuário, espaço, plano e o botão de sair. */
export function PerfilSessao({ me }: PerfilSessaoProps) {
  const sair = useSair();
  return (
    <div className="space-y-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{me.usuario.nome}</p>
        {me.espaco ? (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="truncate text-xs text-slate-600">{me.espaco.nome}</span>
            <SeloStatus tom={me.espaco.plano === 'NORTE_PLUS' ? 'marca' : 'neutro'}>
              {ROTULO_PLANO[me.espaco.plano]}
            </SeloStatus>
          </div>
        ) : (
          <p className="mt-1 text-xs text-slate-600">Equipe Norte</p>
        )}
      </div>
      <Botao variante="secundaria" onClick={sair} className="w-full">
        <Icone nome="sair" className="size-4" />
        Sair
      </Botao>
    </div>
  );
}
