import type { ComprometidoResposta, ItemComprometido } from '@norte/domain';
import { useState, type FormEvent } from 'react';
import { useComprometido } from '../../api/useComprometido';
import { useContas } from '../../api/useContas';
import { Botao } from '../../componentes/Botao';
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina';
import { Campo } from '../../componentes/Campo';
import { Cartao } from '../../componentes/Cartao';
import { ConteudoDaConsulta } from '../../componentes/ConteudoDaConsulta';
import { formatarData } from '../../componentes/formatarDatas';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';

const DIAS_PADRAO = 30;
const DIAS_MINIMO = 1;
const DIAS_MAXIMO = 90;

const SECOES: readonly {
  chave: 'faturas' | 'parcelas' | 'recorrencias';
  titulo: string;
  vazio: string;
}[] = [
  { chave: 'faturas', titulo: 'Faturas', vazio: 'Nenhuma fatura vence nesta janela.' },
  { chave: 'parcelas', titulo: 'Parcelas futuras', vazio: 'Nenhuma parcela cai nesta janela.' },
  { chave: 'recorrencias', titulo: 'Assinaturas', vazio: 'Nenhuma assinatura cai nesta janela.' },
];

function lerDias(texto: string): number | null {
  if (!/^\d+$/.test(texto.trim())) {
    return null;
  }
  const dias = Number(texto);
  return dias >= DIAS_MINIMO && dias <= DIAS_MAXIMO ? dias : null;
}

function ListaItens({
  itens,
  apelidos,
  vazio,
}: {
  itens: readonly ItemComprometido[];
  apelidos: ReadonlyMap<string, string> | undefined;
  vazio: string;
}) {
  if (itens.length === 0) {
    return <p className="text-sm text-slate-600">{vazio}</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {itens.map((item, indice) => (
        <li
          key={`${item.contaId}-${item.data}-${indice}`}
          className="flex items-start justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="font-medium break-words text-slate-900">{item.descricao}</p>
            <p className="text-slate-600">
              {formatarData(item.data)} ·{' '}
              {apelidos ? (apelidos.get(item.contaId) ?? 'Conta não encontrada') : 'Conta…'}
            </p>
          </div>
          <ValorDinheiro centavos={item.valorCentavos} className="font-medium" />
        </li>
      ))}
    </ul>
  );
}

function ConteudoComprometido({
  dados,
  apelidos,
}: {
  dados: ComprometidoResposta;
  apelidos: ReadonlyMap<string, string> | undefined;
}) {
  return (
    <div className="space-y-4">
      <Cartao titulo={`Total comprometido nos próximos ${dados.dias} dias`}>
        <ValorDinheiro centavos={dados.totalCentavos} destaque />
        <p className="mt-1 text-sm text-slate-600">
          Faturas, parcelas futuras e assinaturas com data de hoje até daqui a {dados.dias}{' '}
          {dados.dias === 1 ? 'dia' : 'dias'}.
        </p>
      </Cartao>
      {SECOES.map((secao) => (
        <Cartao
          key={secao.chave}
          titulo={secao.titulo}
          acoes={
            <span className="text-sm text-slate-600">
              {dados[secao.chave].length} {dados[secao.chave].length === 1 ? 'item' : 'itens'}
            </span>
          }
        >
          <ListaItens itens={dados[secao.chave]} apelidos={apelidos} vazio={secao.vazio} />
        </Cartao>
      ))}
    </div>
  );
}

export function PaginaComprometido() {
  const [dias, setDias] = useState(DIAS_PADRAO);
  const [texto, setTexto] = useState(String(DIAS_PADRAO));
  const [erro, setErro] = useState<string | undefined>();
  const comprometido = useComprometido(dias);
  const contas = useContas();
  const apelidos = contas.data
    ? new Map(contas.data.map((conta) => [conta.id, conta.apelido]))
    : contas.isError
      ? new Map<string, string>()
      : undefined;

  function aoAplicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const lidos = lerDias(texto);
    if (lidos === null) {
      setErro(`Informe um número inteiro de ${DIAS_MINIMO} a ${DIAS_MAXIMO}.`);
      return;
    }
    setErro(undefined);
    setDias(lidos);
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Comprometido"
        descricao="Faturas, parcelas e assinaturas que já estão comprometidas nos próximos dias."
      />
      <form noValidate onSubmit={aoAplicar} className="mb-6 flex flex-wrap items-start gap-3">
        <Campo
          rotulo="Janela em dias"
          type="number"
          inputMode="numeric"
          min={DIAS_MINIMO}
          max={DIAS_MAXIMO}
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          dica={`De ${DIAS_MINIMO} a ${DIAS_MAXIMO} dias. O painel usa ${DIAS_PADRAO}.`}
          erro={erro}
          className="w-full sm:w-56"
        />
        <Botao type="submit" variante="secundaria" className="sm:mt-6">
          Ver janela
        </Botao>
      </form>
      <ConteudoDaConsulta consulta={comprometido} rotuloCarregando="Carregando o comprometido…">
        {(dados) => <ConteudoComprometido dados={dados} apelidos={apelidos} />}
      </ConteudoDaConsulta>
    </>
  );
}
