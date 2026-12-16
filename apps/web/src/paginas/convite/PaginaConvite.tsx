import { Link } from 'react-router';
import { EstadoVazio } from '../../componentes/EstadoVazio';
import { LayoutPublico } from '../../componentes/LayoutPublico';

export function PaginaConvite() {
  return (
    <LayoutPublico titulo="Convite para um espaço">
      <EstadoVazio
        titulo="Aceite de convite em construção"
        descricao="Em breve você poderá aceitar o convite por aqui."
        acao={
          <Link
            to="/login"
            className="text-sm font-medium text-marca underline-offset-2 hover:underline"
          >
            Ir para o login
          </Link>
        }
      />
    </LayoutPublico>
  );
}
