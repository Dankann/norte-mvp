import { TIPOS_INSTITUICAO, type InstituicaoResposta, type TipoInstituicao } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { obterErrosDeCampo, obterMensagemDeErro } from '../../api/cliente';
import { useAlterarInstituicao } from '../../api/useAdmin';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { CampoSelecao } from '../../componentes/CampoSelecao';
import { OPCOES_TIPO_INSTITUICAO } from './rotulos';

function ehTipo(valor: string): valor is TipoInstituicao {
  return (TIPOS_INSTITUICAO as readonly string[]).includes(valor);
}

export function FormularioEdicaoInstituicao({
  instituicao,
  aoFechar,
}: {
  instituicao: InstituicaoResposta;
  aoFechar: () => void;
}) {
  const alterar = useAlterarInstituicao();
  const [nome, setNome] = useState(instituicao.nome);
  const [tipo, setTipo] = useState<string>(instituicao.tipo);
  const [erroNome, setErroNome] = useState<string>();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErroNome('Informe o nome da instituição.');
      return;
    }
    if (!ehTipo(tipo)) {
      return;
    }
    setErroNome(undefined);
    alterar.mutate({ id: instituicao.id, nome: nomeLimpo, tipo }, { onSuccess: aoFechar });
  }

  const errosDaApi = obterErrosDeCampo(alterar.error);

  return (
    <form noValidate onSubmit={enviar} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo
          rotulo={`Nome da instituição ${instituicao.nome}`}
          autoComplete="off"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          erro={erroNome ?? errosDaApi.nome}
        />
        <CampoSelecao
          rotulo={`Tipo da instituição ${instituicao.nome}`}
          opcoes={OPCOES_TIPO_INSTITUICAO}
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value)}
          erro={errosDaApi.tipo}
        />
      </div>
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
