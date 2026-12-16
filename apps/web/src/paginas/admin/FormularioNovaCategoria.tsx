import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useCriarCategoria } from '../../api/useAdmin';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';

export function FormularioNovaCategoria() {
  const criar = useCriarCategoria();
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string>();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome da categoria.');
      return;
    }
    setErro(undefined);
    criar.mutate({ nome: nomeLimpo }, { onSuccess: () => setNome('') });
  }

  return (
    <form noValidate onSubmit={enviar} className="mt-6 space-y-4 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">Nova categoria</h3>
      {criar.isError && (
        <Aviso tom="perigo" titulo="Não foi possível criar a categoria.">
          {obterMensagemDeErro(criar.error)}
        </Aviso>
      )}
      {criar.isSuccess && <Aviso tom="sucesso" titulo="Categoria criada." />}
      <Campo
        rotulo="Nome da categoria"
        name="nome"
        autoComplete="off"
        value={nome}
        onChange={(evento) => setNome(evento.target.value)}
        erro={erro ?? obterErrosDeCampo(criar.error).nome}
        className="sm:max-w-sm"
      />
      <Botao type="submit" carregando={criar.isPending}>
        Criar categoria
      </Botao>
    </form>
  );
}
