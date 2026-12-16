import { TAMANHO_MINIMO_SENHA, validarSenha } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useCadastro } from '../../api/useAutenticacao';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { LayoutPublico } from '../../componentes/LayoutPublico';
import { validarEmail } from '../../componentes/validacao';

interface ErrosCadastro {
  nome?: string;
  email?: string;
  senha?: string;
}

function validar(nome: string, email: string, senha: string): ErrosCadastro {
  const erros: ErrosCadastro = {};
  if (!nome.trim()) {
    erros.nome = 'Informe seu nome.';
  }
  if (!email.trim()) {
    erros.email = 'Informe o e-mail.';
  } else if (!validarEmail(email)) {
    erros.email = 'Informe um e-mail válido.';
  }
  if (!validarSenha(senha)) {
    erros.senha = `A senha precisa ter ao menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  }
  return erros;
}

export function PaginaCadastro() {
  const cadastro = useCadastro();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosCadastro>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const novosErros = validar(nome, email, senha);
    setErros(novosErros);
    if (Object.keys(novosErros).length === 0) {
      cadastro.mutate({ nome: nome.trim(), email: email.trim(), senha });
    }
  }

  const errosDaApi = obterErrosDeCampo(cadastro.error);

  return (
    <LayoutPublico
      titulo="Criar conta"
      descricao="Você começa no plano Free, com um espaço só seu."
    >
      <form noValidate onSubmit={enviar} className="space-y-4">
        {cadastro.isError && (
          <Aviso tom="perigo" titulo="Não foi possível criar a conta.">
            {obterMensagemDeErro(cadastro.error)}
          </Aviso>
        )}
        <Campo
          rotulo="Nome"
          name="nome"
          autoComplete="name"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          erro={erros.nome ?? errosDaApi.nome}
        />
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
          autoComplete="new-password"
          dica={`No mínimo ${TAMANHO_MINIMO_SENHA} caracteres.`}
          value={senha}
          onChange={(evento) => setSenha(evento.target.value)}
          erro={erros.senha ?? errosDaApi.senha}
        />
        <Botao type="submit" carregando={cadastro.isPending} className="w-full">
          {cadastro.isPending ? 'Criando conta…' : 'Criar conta'}
        </Botao>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Já tem conta?{' '}
        <Link to="/login" className="font-medium text-marca underline-offset-2 hover:underline">
          Entrar
        </Link>
      </p>
    </LayoutPublico>
  );
}
