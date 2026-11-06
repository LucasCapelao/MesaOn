import { Link } from 'react-router';
import { Placeholder } from './Placeholder';

export function PaginaNaoEncontrada() {
  return (
    <Placeholder titulo="Página não encontrada" perfil="Erro">
      <Link to="/login" className="text-amber-700 underline">
        Voltar para o login
      </Link>
    </Placeholder>
  );
}
