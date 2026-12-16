import type { FormatoExportacao } from '@norte/domain';
import { obterMensagemDeErro } from '../../api/cliente';
import { useExportar } from '../../api/usePrivacidade';
import { Aviso } from '../../componentes/Aviso';
import { Botao } from '../../componentes/Botao';
import { Cartao } from '../../componentes/Cartao';

const ROTULO_FORMATO: Readonly<Record<FormatoExportacao, string>> = {
  json: 'JSON',
  csv: 'CSV',
};

export function SecaoExportacao() {
  const exportar = useExportar();
  const emAndamento = exportar.isPending ? exportar.variables : undefined;

  return (
    <Cartao titulo="Exportar dados">
      <p className="text-sm text-slate-600">
        O JSON traz contas, transações, envelopes e consentimentos do espaço. O CSV traz as
        transações, uma por linha, com instituição, conta e categoria. A exportação fica registrada
        na trilha de auditoria.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(['json', 'csv'] as const).map((formato) => (
          <Botao
            key={formato}
            variante="secundaria"
            carregando={emAndamento === formato}
            disabled={exportar.isPending}
            onClick={() => exportar.mutate(formato)}
          >
            Exportar em {ROTULO_FORMATO[formato]}
          </Botao>
        ))}
      </div>
      {exportar.isSuccess && (
        <div className="mt-4">
          <Aviso tom="sucesso" titulo="Arquivo baixado.">
            A exportação em {ROTULO_FORMATO[exportar.variables]} foi gerada.
          </Aviso>
        </div>
      )}
      {exportar.isError && (
        <div className="mt-4">
          <Aviso tom="perigo" titulo="Não foi possível exportar.">
            {obterMensagemDeErro(exportar.error)}
          </Aviso>
        </div>
      )}
    </Cartao>
  );
}
