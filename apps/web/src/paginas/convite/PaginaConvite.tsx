import { TAMANHO_MINIMO_SENHA, validarSenha, type CodigoErro } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErroApi, obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useToken } from '../../api/sessao';
import { useMe } from '../../api/useAutenticacao';
import { useAceitarConvite } from '../../api/useEspaco';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { Carregando } from '../../componentes/Carregando';
import { LayoutPublico } from '../../componentes/LayoutPublico';

const CLASSES_LINK = 'font-medium text-marca underline-offset-2 hover:underline';

const TITULO_POR_CODIGO: Partial<Record<CodigoErro, string>> = {
  NAO_ENCONTRADO: 'Convite não encontrado.',
  CONFLITO: 'Não foi possível aceitar este convite.',
  SEM_PERMISSAO: 'Este convite não é para você.',
};

function ErroDoAceite({ erro }: { erro: unknown }) {
  const titulo =
    (erro instanceof ErroApi && TITULO_POR_CODIGO[erro.codigo]) || 'Não foi possível aceitar.';
  return (
    <Aviso tom="perigo" titulo={titulo}>
      {obterMensagemDeErro(erro)}
    </Aviso>
  );
}

interface ErrosCadastro {
  nome?: string;
  senha?: string;
}

function AceiteComCadastro({ token }: { token: string }) {
  const aceitar = useAceitarConvite();
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosCadastro>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const novosErros: ErrosCadastro = {};
    if (!nome.trim()) {
      novosErros.nome = 'Informe seu nome.';
    }
    if (!validarSenha(senha)) {
      novosErros.senha = `A senha precisa ter ao menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
    }
    setErros(novosErros);
    if (Object.keys(novosErros).length === 0) {
      // Guardar o token troca esta tela pela de quem tem sessão; a promessa navega mesmo assim.
      aceitar
        .mutateAsync({ token, corpo: { nome: nome.trim(), senha } })
        .then(() => navigate('/', { replace: true }))
        .catch(() => undefined);
    }
  }

  const errosDaApi = obterErrosDeCampo(aceitar.error);

  return (
    <>
      <form noValidate onSubmit={enviar} className="space-y-4">
        {aceitar.isError && <ErroDoAceite erro={aceitar.error} />}
        <p className="text-sm text-slate-600">
          Crie sua conta para entrar no espaço. O e-mail é o do convite.
        </p>
        <Campo
          rotulo="Nome"
          name="nome"
          autoComplete="name"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          erro={erros.nome ?? errosDaApi.nome}
        />
        <Campo
          rotulo="Senha"
          type="password"
          name="senha"
          autoComplete="new-password"
          dica={`Ao menos ${TAMANHO_MINIMO_SENHA} caracteres.`}
          value={senha}
          onChange={(evento) => setSenha(evento.target.value)}
          erro={erros.senha ?? errosDaApi.senha}
        />
        <Botao type="submit" carregando={aceitar.isPending} className="w-full">
          Criar conta e aceitar
        </Botao>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Já tem conta?{' '}
        <Link to="/login" state={{ de: `/convite/${token}` }} className={CLASSES_LINK}>
          Entre para aceitar
        </Link>
      </p>
    </>
  );
}

function AceiteComSessao({ token }: { token: string }) {
  const aceitar = useAceitarConvite();
  const navigate = useNavigate();
  const { data: me, isPending } = useMe();

  if (isPending) {
    return <Carregando rotulo="Conferindo sua sessão…" />;
  }

  return (
    <div className="space-y-4">
      {aceitar.isError && <ErroDoAceite erro={aceitar.error} />}
      {me && (
        <p className="text-sm text-slate-700">
          Você vai aceitar como <strong>{me.usuario.nome}</strong> ({me.usuario.email}). O convite
          só vale para o e-mail convidado.
        </p>
      )}
      <Aviso tom="atencao" titulo="O seu espaço atual será apagado">
        Ao aceitar, você sai do seu espaço e ele é apagado com os dados dele. Isso só é possível se
        você for o único membro e não tiver conexão ativa.
      </Aviso>
      <Botao
        className="w-full"
        carregando={aceitar.isPending}
        onClick={() =>
          aceitar
            .mutateAsync({ token, corpo: {} })
            .then(() => navigate('/', { replace: true }))
            .catch(() => undefined)
        }
      >
        Aceitar convite
      </Botao>
    </div>
  );
}

export function PaginaConvite() {
  const { token = '' } = useParams();
  const sessao = useToken();

  return (
    <LayoutPublico
      titulo="Convite para um espaço"
      descricao="Você foi convidado para ser segundo titular e ver tudo junto com o titular."
    >
      {sessao ? <AceiteComSessao token={token} /> : <AceiteComCadastro token={token} />}
    </LayoutPublico>
  );
}
