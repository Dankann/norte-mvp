import { useState } from 'react';
import { useAdminUsuarios } from '../../api/useAdmin';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { Paginacao } from '../../componentes/Paginacao';
import { ItemUsuario } from './ItemUsuario';

const TAMANHO_PAGINA = 20;

export function SecaoUsuarios() {
  const [pagina, setPagina] = useState(1);
  const usuarios = useAdminUsuarios({ pagina, tamanho: TAMANHO_PAGINA });

  return (
    <Cartao titulo="Usuários">
      <p className="-mt-2 mb-4 text-sm text-slate-600">
        Bloqueie ou desbloqueie o acesso e mude o plano do espaço. Esta lista não mostra dados
        financeiros.
      </p>
      <ConteudoDaConsulta
        consulta={usuarios}
        rotuloCarregando="Carregando os usuários…"
        vazio={(dados) => dados.itens.length === 0}
        estadoVazio={<EstadoVazio titulo="Nenhum usuário cadastrado" />}
      >
        {(dados) => (
          <>
            <ul className="space-y-3">
              {dados.itens.map((usuario) => (
                <ItemUsuario key={usuario.id} usuario={usuario} />
              ))}
            </ul>
            <Paginacao
              rotulo="Páginas de usuários"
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
