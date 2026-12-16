import { useState, type FormEvent } from 'react';
import { ErroApi, obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useConvidar } from '../../api/useEspaco';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { validarEmail } from '../../componentes/validacao';

export function FormularioConvite() {
  const convidar = useConvidar();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState<string>();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const novoErro = !email.trim()
      ? 'Informe o e-mail.'
      : !validarEmail(email)
        ? 'Informe um e-mail válido.'
        : undefined;
    setErro(novoErro);
    if (!novoErro) {
      convidar.mutate({ email: email.trim() }, { onSuccess: () => setEmail('') });
    }
  }

  const limitePlano = convidar.error instanceof ErroApi && convidar.error.codigo === 'LIMITE_PLANO';

  return (
    <form noValidate onSubmit={enviar} className="space-y-4">
      {convidar.isError &&
        (limitePlano ? (
          <Aviso tom="atencao" titulo="Recurso do Norte+">
            {obterMensagemDeErro(convidar.error)}
          </Aviso>
        ) : (
          <Aviso tom="perigo" titulo="Não foi possível convidar.">
            {obterMensagemDeErro(convidar.error)}
          </Aviso>
        ))}
      <Campo
        rotulo="E-mail do segundo titular"
        type="email"
        name="email"
        autoComplete="off"
        value={email}
        onChange={(evento) => setEmail(evento.target.value)}
        erro={erro ?? obterErrosDeCampo(convidar.error).email}
      />
      <Botao type="submit" carregando={convidar.isPending}>
        Convidar
      </Botao>
    </form>
  );
}
