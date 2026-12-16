import { useState } from 'react';
import { useHref } from 'react-router';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';

type EstadoCopia = 'ocioso' | 'copiado' | 'falhou';

/**
 * Link absoluto para `/convite/:token`. O `useHref` respeita o roteador em uso: no modo
 * demonstração ele devolve `#/convite/...`, e o endereço continua válido em qualquer subcaminho.
 * O rótulo fica sem o e-mail: há um só convite pendente por vez, e um e-mail longo não quebra
 * linha em 360 px.
 */
export function LinkConvite({ token }: { token: string }) {
  const caminho = useHref(`/convite/${encodeURIComponent(token)}`);
  const link = new URL(caminho, window.location.href).toString();
  const [copia, setCopia] = useState<EstadoCopia>('ocioso');

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopia('copiado');
    } catch {
      setCopia('falhou');
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <Campo
        rotulo="Link do convite"
        readOnly
        value={link}
        onFocus={(evento) => evento.target.select()}
        dica="Não enviamos e-mail: copie o link e mande para a pessoa convidada."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="secundaria" onClick={() => void copiar()}>
          Copiar link
        </Botao>
        <p role="status" className="text-sm text-slate-700">
          {copia === 'copiado' && 'Link copiado.'}
          {copia === 'falhou' && 'Não foi possível copiar. Selecione o link e copie à mão.'}
        </p>
      </div>
    </div>
  );
}
