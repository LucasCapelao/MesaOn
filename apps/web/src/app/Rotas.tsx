import { Navigate, Route, Routes } from 'react-router';
import { PaginaAdmin } from '../features/admin/PaginaAdmin';
import { PaginaLogin } from '../features/auth/PaginaLogin';
import { PaginaMesa } from '../features/cliente/PaginaMesa';
import { PaginaGarcom } from '../features/garcom/PaginaGarcom';
import { PaginaPreparo } from '../features/preparo/PaginaPreparo';
import { PaginaRecepcao } from '../features/recepcao/PaginaRecepcao';
import { PaginaNaoEncontrada } from '../components/PaginaNaoEncontrada';

export function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<PaginaLogin />} />
      <Route path="/mesa/:token" element={<PaginaMesa />} />
      <Route path="/preparo" element={<PaginaPreparo />} />
      <Route path="/garcom" element={<PaginaGarcom />} />
      <Route path="/recepcao" element={<PaginaRecepcao />} />
      <Route path="/admin" element={<PaginaAdmin />} />
      <Route path="*" element={<PaginaNaoEncontrada />} />
    </Routes>
  );
}
