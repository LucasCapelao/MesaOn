import { loginSchema } from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Alerta } from '../../components/Alerta';
import { Botao } from '../../components/Botao';
import { CampoTexto } from '../../components/Campo';
import { ErroApi } from '../../lib/api';
import { errosPorCampo, mensagemDeErro } from '../../lib/erros';
import { destinoAposLogin } from './destinos';
import { useAuth } from './useAuth';

// UC20 — Autenticar-se
export function PaginaLogin() {
  const { usuario, entrar } = useAuth();
  const location = useLocation();
  const caminhoPedido: unknown = (location.state as { de?: unknown } | null)?.de;

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={destinoAposLogin(usuario.perfil, caminhoPedido)} replace />;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);

    const validacao = loginSchema.safeParse({ email, senha });
    if (!validacao.success) {
      setErros(errosPorCampo(validacao.error));
      return;
    }
    setErros({});

    setEnviando(true);
    try {
      await entrar(validacao.data);
    } catch (erro) {
      if (erro instanceof ErroApi && Object.keys(erro.campos).length > 0) setErros(erro.campos);
      else setErroGeral(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-700">MesaOn</p>
        <h1 className="mt-1 text-2xl font-bold text-stone-900">Entrar</h1>
        <p className="mt-1 text-sm text-stone-600">Acesso para funcionários do restaurante.</p>

        <form onSubmit={enviar} noValidate className="mt-6 flex flex-col gap-4">
          {erroGeral && <Alerta>{erroGeral}</Alerta>}
          <CampoTexto
            rotulo="E-mail"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            erro={erros.email}
          />
          <CampoTexto
            rotulo="Senha"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            erro={erros.senha}
          />
          <Botao type="submit" disabled={enviando} className="mt-2 py-2.5">
            {enviando ? 'Entrando…' : 'Entrar'}
          </Botao>
        </form>
      </div>
    </main>
  );
}
