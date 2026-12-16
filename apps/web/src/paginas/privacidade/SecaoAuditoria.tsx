import type { AcaoAuditoria } from '@norte/domain';
import { useState } from 'react';
import { useAuditoria } from '../../api/usePrivacidade';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { Paginacao } from '../../componentes/Paginacao';
import { formatarDataHora } from '../../componentes/formatarDatas';

const TAMANHO_PAGINA = 20;

const ROTULO_ACAO: Readonly<Record<AcaoAuditoria, string>> = {
  CONEXAO_CRIADA: 'Conexão criada',
  CONEXAO_SINCRONIZADA: 'Conexão sincronizada',
  CONEXAO_RENOVADA: 'Conexão renovada',
  CONEXAO_REVOGADA: 'Conexão revogada',
  DADOS_EXPORTADOS: 'Dados exportados',
  CONVITE_CRIADO: 'Convite criado',
  CONVITE_ACEITO: 'Convite aceito',
  MEMBRO_REMOVIDO: 'Membro removido',
  CONTA_EXCLUIDA: 'Conta excluída',
};

export function SecaoAuditoria() {
  const [pagina, setPagina] = useState(1);
  const auditoria = useAuditoria({ pagina, tamanho: TAMANHO_PAGINA });

  return (
    <Cartao titulo="Trilha de auditoria">
      <p className="mb-4 text-sm text-slate-600">
        O que foi feito no espaço e por quem, do mais recente para o mais antigo.
      </p>
      <ConteudoDaConsulta
        consulta={auditoria}
        rotuloCarregando="Carregando a trilha de auditoria…"
        vazio={(dados) => dados.itens.length === 0}
        estadoVazio={<EstadoVazio titulo="Nenhum registro ainda" />}
      >
        {(dados) => (
          <>
            <ul aria-busy={auditoria.isFetching || undefined} className="divide-y divide-slate-200">
              {dados.itens.map((registro) => (
                <li key={registro.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-medium text-slate-900">{ROTULO_ACAO[registro.acao]}</p>
                    <time dateTime={registro.criadoEm} className="text-sm text-slate-600">
                      {formatarDataHora(registro.criadoEm)}
                    </time>
                  </div>
                  {registro.detalhe && (
                    <p className="mt-1 text-sm break-words text-slate-700">{registro.detalhe}</p>
                  )}
                  <p className="mt-1 text-sm text-slate-600">
                    Por {registro.usuario ?? 'uma conta excluída'}
                  </p>
                </li>
              ))}
            </ul>
            <Paginacao
              rotulo="Páginas da trilha de auditoria"
              pagina={dados.pagina}
              tamanho={dados.tamanho}
              total={dados.total}
              aoMudar={setPagina}
            />
          </>
        )}
      </ConteudoDaConsulta>
    </Cartao>
  );
}
