import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useLogin } from '../../api/useAutenticacao';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { LayoutPublico } from '../../componentes/LayoutPublico';
import { validarEmail } from '../../componentes/validacao';

// A comparação fica literal para o build do modo completo descartar o import e a carga dos usuários.
const EntrarComo = import.meta.env.VITE_MODO === 'demo' ? lazy(() => import('./EntrarComo')) : null;

interface ErrosLogin {
  email?: string;
  senha?: string;
}

function validar(email: string, senha: string): ErrosLogin {
  const erros: ErrosLogin = {};
  if (!email.trim()) {
    erros.email = 'Informe o e-mail.';
  } else if (!validarEmail(email)) {
    erros.email = 'Informe um e-mail válido.';
  }
  if (!senha) {
    erros.senha = 'Informe a senha.';
  }
  return erros;
}

export function PaginaLogin() {
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosLogin>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const novosErros = validar(email, senha);
    setErros(novosErros);
    if (Object.keys(novosErros).length === 0) {
      login.mutate({ email: email.trim(), senha });
    }
  }

  const errosDaApi = obterErrosDeCampo(login.error);

  return (
    <LayoutPublico titulo="Entrar" descricao="Use o e-mail e a senha da sua conta.">
      {EntrarComo && (
        <Suspense fallback={null}>
          <EntrarComo />
        </Suspense>
      )}
      <form noValidate onSubmit={enviar} className="space-y-4">
        {login.isError && (
          <Aviso tom="perigo" titulo="Não foi possível entrar.">
            {obterMensagemDeErro(login.error)}
          </Aviso>
        )}
        <Campo
          rotulo="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(evento) => setEmail(evento.target.value)}
          erro={erros.email ?? errosDaApi.email}
        />
        <Campo
          rotulo="Senha"
          type="password"
          name="senha"
          autoComplete="current-password"
          value={senha}
          onChange={(evento) => setSenha(evento.target.value)}
          erro={erros.senha ?? errosDaApi.senha}
        />
        <Botao type="submit" carregando={login.isPending} className="w-full">
          {login.isPending ? 'Entrando…' : 'Entrar'}
        </Botao>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Ainda não tem conta?{' '}
        <Link to="/cadastro" className="font-medium text-marca underline-offset-2 hover:underline">
          Criar conta
        </Link>
      </p>
    </LayoutPublico>
  );
}
