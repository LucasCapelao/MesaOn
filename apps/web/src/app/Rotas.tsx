import type { Perfil } from '@mesaon/shared';
import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { LayoutFuncionario } from '../components/LayoutFuncionario';
import { PaginaNaoEncontrada } from '../components/PaginaNaoEncontrada';
import { PaginaCardapio } from '../features/admin/cardapio/PaginaCardapio';
import { LayoutAdmin } from '../features/admin/LayoutAdmin';
import { PaginaImprimirQrCodes } from '../features/admin/mesas/PaginaImprimirQrCodes';
import { PaginaMesas } from '../features/admin/mesas/PaginaMesas';
import { PaginaUsuarios } from '../features/admin/usuarios/PaginaUsuarios';
import { PERFIS_POR_AREA } from '../features/auth/destinos';
import { PaginaLogin } from '../features/auth/PaginaLogin';
import { RotaProtegida } from '../features/auth/RotaProtegida';
import { LayoutMesa } from '../features/cliente/LayoutMesa';
import { PaginaCardapioCliente } from '../features/cliente/PaginaCardapioCliente';
import { PaginaCarrinho } from '../features/cliente/PaginaCarrinho';
import { PaginaConta } from '../features/cliente/PaginaConta';
import { PaginaItem } from '../features/cliente/PaginaItem';
import { PaginaPedidos } from '../features/cliente/PaginaPedidos';
import { PaginaEncerrarConta } from '../features/garcom/PaginaEncerrarConta';
import { PaginaGarcom } from '../features/garcom/PaginaGarcom';
import { PaginaPreparo } from '../features/preparo/PaginaPreparo';
import { PaginaRecepcao } from '../features/recepcao/PaginaRecepcao';

/** Área de funcionário: exige perfil e mostra o cabeçalho com o usuário logado. */
function area(perfis: readonly Perfil[], rotas: ReactNode) {
  return (
    <Route element={<RotaProtegida perfis={perfis} />}>
      <Route element={<LayoutFuncionario />}>{rotas}</Route>
    </Route>
  );
}

export function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<PaginaLogin />} />

      {/* Cliente: sem login, identificado pelo token da mesa (RF01) */}
      <Route path="/mesa/:token" element={<LayoutMesa />}>
        <Route index element={<PaginaCardapioCliente />} />
        <Route path="item/:produtoId" element={<PaginaItem />} />
        <Route path="carrinho" element={<PaginaCarrinho />} />
        <Route path="pedidos" element={<PaginaPedidos />} />
        <Route path="conta" element={<PaginaConta />} />
      </Route>

      {area(PERFIS_POR_AREA.preparo, <Route path="/preparo" element={<PaginaPreparo />} />)}
      {area(
        PERFIS_POR_AREA.garcom,
        <>
          <Route path="/garcom" element={<PaginaGarcom />} />
          <Route path="/garcom/encerrar" element={<PaginaEncerrarConta />} />
        </>,
      )}
      {area(PERFIS_POR_AREA.recepcao, <Route path="/recepcao" element={<PaginaRecepcao />} />)}
      {area(
        PERFIS_POR_AREA.admin,
        <Route path="/admin" element={<LayoutAdmin />}>
          <Route index element={<Navigate to="cardapio" replace />} />
          <Route path="cardapio" element={<PaginaCardapio />} />
          <Route path="mesas" element={<PaginaMesas />} />
          <Route path="mesas/imprimir" element={<PaginaImprimirQrCodes />} />
          <Route path="usuarios" element={<PaginaUsuarios />} />
        </Route>,
      )}

      <Route path="*" element={<PaginaNaoEncontrada />} />
    </Routes>
  );
}
