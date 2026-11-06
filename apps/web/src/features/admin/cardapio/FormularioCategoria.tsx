import { atualizarCategoriaSchema, categoriaSchema, type CategoriaDTO } from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { CampoTexto } from '../../../components/Campo';
import { ErroApi } from '../../../lib/api';
import { errosPorCampo, mensagemDeErro } from '../../../lib/erros';
import { useSalvarCategoria } from './consultas';

interface Props {
  categoria?: CategoriaDTO;
  proximaOrdem: number;
  aoConcluir(salva?: CategoriaDTO): void;
}

export function FormularioCategoria({ categoria, proximaOrdem, aoConcluir }: Props) {
  const [nome, setNome] = useState(categoria?.nome ?? '');
  const [ordem, setOrdem] = useState(String(categoria?.ordem ?? proximaOrdem));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const salvar = useSalvarCategoria();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);
    const schema = categoria ? atualizarCategoriaSchema : categoriaSchema;
    const validacao = schema.safeParse({ nome, ordem: ordem === '' ? undefined : Number(ordem) });
    if (!validacao.success) return setErros(errosPorCampo(validacao.error));
    setErros({});
    try {
      aoConcluir(await salvar.mutateAsync({ id: categoria?.id, dados: validacao.data }));
    } catch (erro) {
      if (erro instanceof ErroApi && Object.keys(erro.campos).length > 0) setErros(erro.campos);
      else setErroGeral(mensagemDeErro(erro));
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200"
    >
      <h3 className="font-semibold text-stone-900">
        {categoria ? 'Editar categoria' : 'Nova categoria'}
      </h3>
      {erroGeral && <Alerta>{erroGeral}</Alerta>}
      <CampoTexto
        rotulo="Nome"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        erro={erros.nome}
      />
      <CampoTexto
        rotulo="Ordem de exibição"
        type="number"
        min={0}
        value={ordem}
        onChange={(e) => setOrdem(e.target.value)}
        erro={erros.ordem}
        dica="Menor aparece primeiro no cardápio."
      />
      <div className="flex justify-end gap-2">
        <Botao variante="secundario" onClick={() => aoConcluir()}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar'}
        </Botao>
      </div>
    </form>
  );
}
