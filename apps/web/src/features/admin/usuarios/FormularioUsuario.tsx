import {
  Perfil,
  ROTULO_PERFIL,
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  type UsuarioDTO,
} from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { CampoSelecao, CampoTexto } from '../../../components/Campo';
import { ErroApi } from '../../../lib/api';
import { errosPorCampo, mensagemDeErro } from '../../../lib/erros';
import { useSalvarUsuario } from './consultas';

interface Props {
  usuario?: UsuarioDTO;
  aoConcluir(): void;
}

export function FormularioUsuario({ usuario, aoConcluir }: Props) {
  const [nome, setNome] = useState(usuario?.nome ?? '');
  const [email, setEmail] = useState(usuario?.email ?? '');
  const [senha, setSenha] = useState('');
  const [perfil, setPerfil] = useState<string>(usuario?.perfil ?? Perfil.GARCOM);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const salvar = useSalvarUsuario();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);

    try {
      if (usuario) {
        // Na edição, senha em branco mantém a atual.
        const validacao = atualizarUsuarioSchema.safeParse({
          nome,
          email,
          perfil,
          ...(senha ? { senha } : {}),
        });
        if (!validacao.success) return setErros(errosPorCampo(validacao.error));
        setErros({});
        await salvar.mutateAsync({ id: usuario.id, dados: validacao.data });
      } else {
        const validacao = criarUsuarioSchema.safeParse({ nome, email, senha, perfil });
        if (!validacao.success) return setErros(errosPorCampo(validacao.error));
        setErros({});
        await salvar.mutateAsync({ dados: validacao.data });
      }
      aoConcluir();
    } catch (erro) {
      if (erro instanceof ErroApi && Object.keys(erro.campos).length > 0) setErros(erro.campos);
      else setErroGeral(mensagemDeErro(erro));
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-6"
    >
      <h2 className="text-lg font-semibold text-stone-900">
        {usuario ? `Editar ${usuario.nome}` : 'Novo usuário'}
      </h2>
      {erroGeral && <Alerta>{erroGeral}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          rotulo="Nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          erro={erros.nome}
        />
        <CampoTexto
          rotulo="E-mail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          erro={erros.email}
        />
        <CampoTexto
          rotulo="Senha"
          type="password"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          erro={erros.senha}
          dica={usuario ? 'Deixe em branco para manter a senha atual.' : 'Mínimo de 6 caracteres.'}
        />
        <CampoSelecao
          rotulo="Perfil"
          value={perfil}
          onChange={(e) => setPerfil(e.target.value)}
          erro={erros.perfil}
        >
          {Object.values(Perfil).map((p) => (
            <option key={p} value={p}>
              {ROTULO_PERFIL[p]}
            </option>
          ))}
        </CampoSelecao>
      </div>
      <div className="flex justify-end gap-2">
        <Botao variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar'}
        </Botao>
      </div>
    </form>
  );
}
