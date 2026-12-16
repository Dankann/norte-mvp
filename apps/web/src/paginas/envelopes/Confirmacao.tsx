import { useEffect, useId, useRef, type ReactNode } from 'react';
import { obterMensagemDeErro } from '../../api/cliente';
import { Botao } from '../../componentes/Botao';

export interface ConfirmacaoProps {
  titulo: string;
  /** O efeito da ação, explicado antes de confirmar. */
  children: ReactNode;
  rotuloConfirmar: string;
  carregando?: boolean;
  /** Erro da última tentativa, mostrado com a mensagem da API. */
  erro?: unknown;
  /** Desabilita o botão de confirmar até a pessoa cumprir uma condição, como digitar uma palavra. */
  confirmarDesabilitado?: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

/** Pedido de confirmação em linha para ações destrutivas. Recebe o foco ao abrir. */
export function Confirmacao({
  titulo,
  children,
  rotuloConfirmar,
  carregando = false,
  erro,
  confirmarDesabilitado = false,
  aoConfirmar,
  aoCancelar,
}: ConfirmacaoProps) {
  const idTitulo = useId();
  const regiao = useRef<HTMLDivElement>(null);

  useEffect(() => {
    regiao.current?.focus();
  }, []);

  return (
    <div
      ref={regiao}
      tabIndex={-1}
      role="group"
      aria-labelledby={idTitulo}
      className="rounded-cartao border border-l-4 border-slate-200 border-l-saida bg-cartao p-4"
    >
      <p id={idTitulo} className="font-semibold text-slate-900">
        {titulo}
      </p>
      <div className="mt-1 space-y-2 text-sm text-slate-700">{children}</div>
      {erro !== undefined && erro !== null && (
        <p role="alert" className="mt-3 text-sm text-saida-texto">
          {obterMensagemDeErro(erro)}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao
          variante="perigo"
          carregando={carregando}
          disabled={confirmarDesabilitado}
          onClick={aoConfirmar}
        >
          {rotuloConfirmar}
        </Botao>
        <Botao variante="secundaria" onClick={aoCancelar} disabled={carregando}>
          Cancelar
        </Botao>
      </div>
    </div>
  );
}
