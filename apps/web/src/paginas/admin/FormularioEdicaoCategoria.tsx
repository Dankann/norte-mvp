import type { CategoriaResposta } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useAlterarCategoria } from '../../api/useAdmin';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';

export function FormularioEdicaoCategoria({
  categoria,
  aoFechar,
}: {
  categoria: CategoriaResposta;
  aoFechar: () => void;
}) {
  const alterar = useAlterarCategoria();
  const [nome, setNome] = useState(categoria.nome);
  const [erro, setErro] = useState<string>();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome da categoria.');
      return;
    }
    setErro(undefined);
    alterar.mutate({ id: categoria.id, nome: nomeLimpo }, { onSuccess: aoFechar });
  }

  return (
    <form noValidate onSubmit={enviar} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <Campo
        rotulo={`Nome da categoria ${categoria.nome}`}
        autoComplete="off"
        value={nome}
        onChange={(evento) => setNome(evento.target.value)}
        erro={erro ?? obterErrosDeCampo(alterar.error).nome}
        className="sm:max-w-sm"
      />
      {alterar.isError && (
        <p role="alert" className="text-sm text-saida-texto">
          {obterMensagemDeErro(alterar.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={alterar.isPending}>
          Salvar
        </Botao>
        <Botao variante="secundaria" onClick={aoFechar} disabled={alterar.isPending}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}
