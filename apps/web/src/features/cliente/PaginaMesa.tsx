import { useParams } from 'react-router';
import { Placeholder } from '../../components/Placeholder';

export function PaginaMesa() {
  const { token } = useParams();
  return (
    <Placeholder titulo="Cardápio" perfil="Cliente">
      <p className="break-all text-xs text-stone-400">Mesa: {token}</p>
    </Placeholder>
  );
}
