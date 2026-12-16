import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useAlertasNaoLidos } from '../api/useAlertas';
import { useMe } from '../api/useAutenticacao';
import { Icone } from './Icone';
import { Navegacao, type ItemNavegacao } from './Navegacao';
import { PerfilSessao } from './PerfilSessao';

function montarItens(admin: boolean, naoLidos: number | undefined): ItemNavegacao[] {
  if (admin) {
    return [{ rotulo: 'Administração', caminho: '/admin' }];
  }
  return [
    { rotulo: 'Painel', caminho: '/' },
    { rotulo: 'Conexões', caminho: '/conexoes' },
    { rotulo: 'Comprometido', caminho: '/comprometido' },
    {
      rotulo: 'Alertas',
      caminho: '/alertas',
      contagem: naoLidos,
      descricaoContagem: 'não lidos',
    },
    { rotulo: 'Extrato', caminho: '/extrato' },
    { rotulo: 'Envelopes', caminho: '/envelopes' },
    { rotulo: 'Espaço', caminho: '/espaco' },
    { rotulo: 'Privacidade', caminho: '/privacidade' },
  ];
}

function Marca() {
  return <span className="text-lg font-semibold tracking-tight text-marca">Norte</span>;
}

/** Barra lateral em telas largas e menu compacto em telas estreitas. Só aparece com sessão. */
export function Layout() {
  const { data: me } = useMe();
  const admin = me?.usuario.papelSistema === 'ADMIN';
  const { data: naoLidos } = useAlertasNaoLidos(me !== undefined && !admin);
  const [menuAberto, setMenuAberto] = useState(false);

  if (!me) {
    return null;
  }
  const itens = montarItens(admin, naoLidos);
  const fecharMenu = () => setMenuAberto(false);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden border-r border-slate-200 bg-cartao lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:p-4">
        <Link to={admin ? '/admin' : '/'} className="rounded-lg px-3 py-1">
          <Marca />
        </Link>
        <div className="flex-1 overflow-y-auto">
          <Navegacao itens={itens} />
        </div>
        <PerfilSessao me={me} />
      </aside>

      <header className="border-b border-slate-200 bg-cartao lg:hidden">
        <div className="flex items-center gap-2 px-4 py-3">
          <Link to={admin ? '/admin' : '/'} className="rounded-lg" onClick={fecharMenu}>
            <Marca />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {!admin && (
              <Link
                to="/alertas"
                onClick={fecharMenu}
                aria-label={naoLidos ? `Alertas, ${naoLidos} não lidos` : 'Alertas'}
                className="relative rounded-lg p-2 text-slate-700 hover:bg-slate-100"
              >
                <Icone nome="sino" />
                {naoLidos ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 rounded-full bg-saida-texto px-1.5 text-xs font-semibold text-white"
                  >
                    {naoLidos}
                  </span>
                ) : null}
              </Link>
            )}
            <button
              type="button"
              aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={menuAberto}
              aria-controls="menu-compacto"
              onClick={() => setMenuAberto((aberto) => !aberto)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            >
              <Icone nome={menuAberto ? 'fechar' : 'menu'} />
            </button>
          </div>
        </div>
        <div
          id="menu-compacto"
          hidden={!menuAberto}
          className="space-y-4 border-t border-slate-200 px-4 py-4"
        >
          <Navegacao itens={itens} aoNavegar={fecharMenu} />
          <PerfilSessao me={me} />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
