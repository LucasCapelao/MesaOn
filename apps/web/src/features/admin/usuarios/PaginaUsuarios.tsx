import { ROTULO_PERFIL, type UsuarioDTO } from '@mesaon/shared';
import { useState } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { Carregando } from '../../../components/Carregando';
import { mensagemDeErro } from '../../../lib/erros';
import { useAuth } from '../../auth/useAuth';
import { useAlterarAtivo, useUsuarios } from './consultas';
import { FormularioUsuario } from './FormularioUsuario';

// UC19 — Manter usuários
export function PaginaUsuarios() {
  const { usuario: logado } = useAuth();
  const { data: usuarios, isPending, error } = useUsuarios();
  const alterarAtivo = useAlterarAtivo();
  const [emEdicao, setEmEdicao] = useState<UsuarioDTO | 'novo' | null>(null);

  if (isPending) return <Carregando />;
  if (error) return <Alerta>{mensagemDeErro(error)}</Alerta>;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-stone-600">{usuarios.length} usuários cadastrados</p>
        {emEdicao === null && <Botao onClick={() => setEmEdicao('novo')}>Novo usuário</Botao>}
      </div>

      {emEdicao !== null && (
        <FormularioUsuario
          key={emEdicao === 'novo' ? 'novo' : emEdicao.id}
          usuario={emEdicao === 'novo' ? undefined : emEdicao}
          aoConcluir={() => setEmEdicao(null)}
        />
      )}

      {alterarAtivo.error && <Alerta>{mensagemDeErro(alterarAtivo.error)}</Alerta>}

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-stone-200">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">E-mail</th>
              <th className="px-4 py-3 font-medium">Perfil</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {usuarios.map((u) => {
              const ehProprio = u.id === logado?.id;
              return (
                <tr key={u.id} className={u.ativo ? 'text-stone-800' : 'text-stone-400'}>
                  <td className="px-4 py-3 font-medium">
                    {u.nome}
                    {ehProprio && (
                      <span className="ml-2 text-xs font-normal text-stone-500">(você)</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">{ROTULO_PERFIL[u.perfil]}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        u.ativo ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {u.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Botao variante="secundario" onClick={() => setEmEdicao(u)}>
                        Editar
                      </Botao>
                      {!ehProprio && (
                        <Botao
                          variante={u.ativo ? 'perigo' : 'secundario'}
                          disabled={alterarAtivo.isPending}
                          onClick={() => alterarAtivo.mutate({ id: u.id, ativo: !u.ativo })}
                        >
                          {u.ativo ? 'Desativar' : 'Reativar'}
                        </Botao>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
