import { decidirExclusaoConta, type MeResposta } from '@norte/domain';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useEspaco } from '../../api/useEspaco';
import { useExcluirConta } from '../../api/usePrivacidade';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { Cartao } from '../../componentes/Cartao';
import { Confirmacao } from '../../componentes/Confirmacao';

const PALAVRA_DE_CONFIRMACAO = 'EXCLUIR';

/** O efeito da R15 para quem está na sessão, decidido pela mesma função que a API usa. */
function EfeitosDaExclusao({
  me,
  quantidadeMembros,
}: {
  me: MeResposta;
  quantidadeMembros?: number;
}) {
  if (quantidadeMembros === undefined) {
    return (
      <p>
        Se você é o único membro, o espaço e todos os dados dele saem junto. Se há outro membro, as
        conexões que você consentiu são apagadas por inteiro e o espaço continua com ele.
      </p>
    );
  }
  const decisao = decidirExclusaoConta({
    papelSistema: me.usuario.papelSistema,
    papelEspaco: me.espaco?.papel ?? null,
    quantidadeMembros,
  });
  if ('recusa' in decisao) {
    return <p>{decisao.recusa.mensagem}</p>;
  }
  if (decisao.modo === 'APAGAR_ESPACO') {
    return (
      <p>
        Você é o único membro: saem o espaço e todos os dados dele, com conexões, contas,
        transações, faturas, assinaturas, envelopes, alertas, convites e a trilha de auditoria.
      </p>
    );
  }
  return (
    <>
      <p>
        As conexões que você consentiu são apagadas por inteiro, com as contas, transações, faturas
        e assinaturas delas. O espaço continua com o outro membro, e a trilha de auditoria registra
        a exclusão sem o seu nome.
      </p>
      {decisao.promoverOutroMembro && <p>O segundo titular passa a ser o titular do espaço.</p>}
    </>
  );
}

export function SecaoExcluirConta({ me }: { me: MeResposta }) {
  const excluir = useExcluirConta();
  const espaco = useEspaco();
  const navigate = useNavigate();
  const [confirmando, setConfirmando] = useState(false);
  const [palavra, setPalavra] = useState('');

  function cancelar() {
    setConfirmando(false);
    setPalavra('');
  }

  return (
    <Cartao titulo="Excluir minha conta">
      <p className="text-sm text-slate-600">
        A exclusão é definitiva e não pode ser desfeita. Exporte seus dados antes, se quiser
        guardá-los.
      </p>
      {!confirmando ? (
        <Botao
          variante="perigo"
          className="mt-4"
          onClick={() => {
            excluir.reset();
            setConfirmando(true);
          }}
        >
          Excluir minha conta
        </Botao>
      ) : (
        <div className="mt-4">
          <Confirmacao
            titulo="Excluir sua conta para sempre?"
            rotuloConfirmar="Excluir conta definitivamente"
            carregando={excluir.isPending}
            erro={excluir.error}
            confirmarDesabilitado={palavra.trim() !== PALAVRA_DE_CONFIRMACAO}
            aoConfirmar={() =>
              excluir
                .mutateAsync()
                .then(() => navigate('/login', { replace: true }))
                .catch(() => undefined)
            }
            aoCancelar={cancelar}
          >
            <EfeitosDaExclusao me={me} quantidadeMembros={espaco.data?.membros.length} />
            <p>Depois disso a sessão termina e você volta para a tela de login.</p>
            <Campo
              rotulo={`Digite ${PALAVRA_DE_CONFIRMACAO} para confirmar`}
              autoComplete="off"
              value={palavra}
              onChange={(evento) => setPalavra(evento.target.value)}
              className="pt-2"
            />
          </Confirmacao>
        </div>
      )}
    </Cartao>
  );
}
