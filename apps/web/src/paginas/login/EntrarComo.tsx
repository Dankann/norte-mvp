import { USUARIOS } from '@norte/fixtures';
import { obterMensagemDeErro } from '../../api/cliente';
import { useLogin } from '../../api/useAutenticacao';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';

/**
 * Modo demonstração: um botão por usuário da carga. O login passa pelos handlers do MSW, que
 * devolvem o token `demo.<usuarioId>`.
 */
export default function EntrarComo() {
  const login = useLogin();
  const emAndamento = login.isPending ? login.variables.email : null;

  return (
    <section aria-labelledby="titulo-entrar-como" className="mb-6 space-y-3">
      <h2 id="titulo-entrar-como" className="text-sm font-semibold text-slate-900">
        Demonstração: entrar como
      </h2>
      {login.isError && (
        <Aviso tom="perigo" titulo="Não foi possível entrar.">
          {obterMensagemDeErro(login.error)}
        </Aviso>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {USUARIOS.map((usuario) => (
          <Botao
            key={usuario.id}
            variante="secundaria"
            carregando={emAndamento === usuario.email}
            disabled={login.isPending}
            onClick={() => login.mutate({ email: usuario.email, senha: usuario.senhaDemonstracao })}
          >
            Entrar como {usuario.nome}
          </Botao>
        ))}
      </div>
      <p className="text-center text-xs text-slate-500">ou use e-mail e senha</p>
    </section>
  );
}
