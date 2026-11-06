import { atualizarMesaSchema, mesaSchema, type MesaDTO } from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { CampoTexto } from '../../../components/Campo';
import { ErroApi } from '../../../lib/api';
import { errosPorCampo, mensagemDeErro } from '../../../lib/erros';
import { useSalvarMesa } from './consultas';

interface Props {
  mesa?: MesaDTO;
  proximoNumero: number;
  aoConcluir(): void;
}

const paraNumero = (texto: string) => (texto.trim() === '' ? undefined : Number(texto));

export function FormularioMesa({ mesa, proximoNumero, aoConcluir }: Props) {
  const [numero, setNumero] = useState(String(mesa?.numero ?? proximoNumero));
  const [capacidade, setCapacidade] = useState(String(mesa?.capacidade ?? 4));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const salvar = useSalvarMesa();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);
    const entrada = { numero: paraNumero(numero), capacidade: paraNumero(capacidade) };
    const validacao = mesa ? atualizarMesaSchema.safeParse(entrada) : mesaSchema.safeParse(entrada);
    if (!validacao.success) return setErros(errosPorCampo(validacao.error));
    setErros({});
    try {
      await salvar.mutateAsync({ id: mesa?.id, dados: validacao.data });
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
        {mesa ? `Editar mesa ${mesa.numero}` : 'Nova mesa'}
      </h2>
      {erroGeral && <Alerta>{erroGeral}</Alerta>}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          rotulo="Número"
          type="number"
          min={1}
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          erro={erros.numero}
        />
        <CampoTexto
          rotulo="Capacidade (lugares)"
          type="number"
          min={1}
          value={capacidade}
          onChange={(e) => setCapacidade(e.target.value)}
          erro={erros.capacidade}
        />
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
