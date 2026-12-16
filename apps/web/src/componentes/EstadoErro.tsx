import { obterMensagemDeErro } from '../api/cliente';
import { Aviso } from './Aviso';
import { Botao } from './Botao';

export interface EstadoErroProps {
  erro: unknown;
  titulo?: string;
  aoTentarDeNovo?: () => void;
}

/** Mostra a `mensagem` da API e, quando dá para repetir, o botão de tentar de novo. */
export function EstadoErro({
  erro,
  titulo = 'Não foi possível carregar.',
  aoTentarDeNovo,
}: EstadoErroProps) {
  return (
    <Aviso
      tom="perigo"
      titulo={titulo}
      acao={
        aoTentarDeNovo && (
          <Botao variante="secundaria" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Botao>
        )
      }
    >
      {obterMensagemDeErro(erro)}
    </Aviso>
  );
}
