import {
  MAXIMO_MEMBROS_ESPACO,
  MENSAGEM_LIMITE_CONVITE,
  permitirConvite,
  VALIDADE_CONVITE_DIAS,
  type ConviteResposta,
  type EspacoResposta,
  type StatusConvite,
} from '@norte/domain';
import { useMe } from '../../api/useAutenticacao';
import { useEspaco } from '../../api/useEspaco';
import { Aviso } from '../../componentes/Aviso';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { SeloStatus, type TomSelo } from '../../componentes/SeloStatus';
import { ROTULO_PLANO } from '../../componentes/rotulos';
import { formatarDataDoInstante } from '../../componentes/formatarDatas';
import { FormularioConvite } from './FormularioConvite';
import { ItemMembro } from './ItemMembro';
import { LinkConvite } from './LinkConvite';

const STATUS_CONVITE: Readonly<Record<StatusConvite, { rotulo: string; tom: TomSelo }>> = {
  PENDENTE: { rotulo: 'Pendente', tom: 'atencao' },
  ACEITO: { rotulo: 'Aceito', tom: 'entrada' },
  EXPIRADO: { rotulo: 'Expirado', tom: 'neutro' },
};

function ItemConvite({ convite, mostrarLink }: { convite: ConviteResposta; mostrarLink: boolean }) {
  const status = STATUS_CONVITE[convite.status];
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium break-all text-slate-900">{convite.email}</p>
          <p className="text-sm text-slate-600">
            {convite.status === 'PENDENTE' ? 'Vale até' : 'Validade'}{' '}
            {formatarDataDoInstante(convite.expiraEm)}
          </p>
        </div>
        <SeloStatus tom={status.tom}>{status.rotulo}</SeloStatus>
      </div>
      {mostrarLink && convite.status === 'PENDENTE' && (
        <LinkConvite token={convite.token} email={convite.email} />
      )}
    </li>
  );
}

function SecaoConvidar({ espaco }: { espaco: EspacoResposta }) {
  if (!permitirConvite(espaco.plano)) {
    return (
      <Aviso tom="atencao" titulo="Recurso do Norte+">
        {MENSAGEM_LIMITE_CONVITE}
      </Aviso>
    );
  }
  if (espaco.membros.length >= MAXIMO_MEMBROS_ESPACO) {
    return (
      <p className="text-sm text-slate-600">O espaço já tem dois membros, o máximo permitido.</p>
    );
  }
  if (espaco.convites.some((convite) => convite.status === 'PENDENTE')) {
    return (
      <p className="text-sm text-slate-600">
        Já existe um convite pendente. Um novo convite fica disponível quando ele for aceito ou
        expirar.
      </p>
    );
  }
  return <FormularioConvite />;
}

export function PaginaEspaco() {
  const { data: me } = useMe();
  const espaco = useEspaco();
  const titular = me?.espaco?.papel === 'TITULAR';

  return (
    <>
      <CabecalhoPagina
        titulo="Espaço"
        descricao="Quem compartilha os dados financeiros com você."
      />
      <ConteudoDaConsulta consulta={espaco} rotuloCarregando="Carregando o espaço…">
        {(dados) => (
          <div className="space-y-6">
            <Cartao>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">{dados.nome}</h2>
                <SeloStatus tom={dados.plano === 'NORTE_PLUS' ? 'marca' : 'neutro'}>
                  Plano {ROTULO_PLANO[dados.plano]}
                </SeloStatus>
              </div>
            </Cartao>

            <Cartao titulo="Membros">
              <ul className="divide-y divide-slate-200">
                {dados.membros.map((membro) => (
                  <ItemMembro
                    key={membro.usuarioId}
                    membro={membro}
                    ehVoce={membro.usuarioId === me?.usuario.id}
                    podeRemover={titular && membro.papel === 'SEGUNDO_TITULAR'}
                  />
                ))}
              </ul>
            </Cartao>

            <Cartao titulo="Convites">
              {dados.convites.length === 0 ? (
                <p className="text-sm text-slate-600">Nenhum convite enviado.</p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {dados.convites.map((convite) => (
                    <ItemConvite key={convite.id} convite={convite} mostrarLink={titular} />
                  ))}
                </ul>
              )}
            </Cartao>

            {titular && (
              <Cartao titulo="Convidar segundo titular">
                <p className="mb-4 text-sm text-slate-600">
                  O segundo titular vê e gerencia tudo no espaço, menos convidar e remover membros.
                  As conexões continuam de quem consentiu. O convite vale {VALIDADE_CONVITE_DIAS}{' '}
                  dias.
                </p>
                <SecaoConvidar espaco={dados} />
              </Cartao>
            )}
          </div>
        )}
      </ConteudoDaConsulta>
    </>
  );
}
