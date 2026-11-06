import { criarReservaSchema, type MesaResumoDTO, type ReservaDTO } from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Alerta } from '../../components/Alerta';
import { Botao } from '../../components/Botao';
import { CampoSelecao, CampoTexto } from '../../components/Campo';
import { ErroApi } from '../../lib/api';
import { paraIso } from '../../lib/datas';
import { errosPorCampo, mensagemDeErro } from '../../lib/erros';
import { useCriarReserva } from './consultas';

interface Props {
  mesas: MesaResumoDTO[];
  mesaInicial?: string;
  dataInicial: string;
  aoCancelar(): void;
  aoCriar(reserva: ReservaDTO): void;
}

// UC16 — Reservar mesa (RF24): nome, telefone, data/hora, pessoas e mesa
export function FormularioReserva({ mesas, mesaInicial, dataInicial, aoCancelar, aoCriar }: Props) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [data, setData] = useState(dataInicial);
  const [hora, setHora] = useState('');
  const [pessoas, setPessoas] = useState('2');
  const [mesaId, setMesaId] = useState(mesaInicial ?? '');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const criar = useCriarReserva();
  const quantidade = Number(pessoas) || 0;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);
    const validacao = criarReservaSchema.safeParse({
      mesaId,
      nomeCliente: nome,
      telefone,
      dataHora: paraIso(data, hora) ?? '',
      pessoas: pessoas.trim() === '' ? undefined : Number(pessoas),
    });
    if (!validacao.success) return setErros(errosPorCampo(validacao.error));
    setErros({});
    try {
      aoCriar(await criar.mutateAsync(validacao.data));
    } catch (erro) {
      if (erro instanceof ErroApi && Object.keys(erro.campos).length > 0) setErros(erro.campos);
      else setErroGeral(mensagemDeErro(erro));
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-labelledby="titulo-nova-reserva"
      className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-amber-300"
    >
      <h3 id="titulo-nova-reserva" className="font-semibold text-stone-900">
        Nova reserva
      </h3>
      {erroGeral && <Alerta>{erroGeral}</Alerta>}
      <CampoTexto
        rotulo="Nome do cliente"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        autoComplete="off"
        // Em pé, o formulário fica abaixo do mapa: o foco o traz para a tela.
        autoFocus
        erro={erros.nomeCliente}
      />
      <CampoTexto
        rotulo="Telefone"
        type="tel"
        inputMode="tel"
        placeholder="(11) 98765-4321"
        value={telefone}
        onChange={(e) => setTelefone(e.target.value)}
        erro={erros.telefone}
      />
      <div className="grid grid-cols-2 gap-3">
        <CampoTexto
          rotulo="Data"
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
        <CampoTexto
          rotulo="Hora"
          type="time"
          value={hora}
          onChange={(e) => setHora(e.target.value)}
          erro={erros.dataHora}
        />
      </div>
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <CampoTexto
          rotulo="Pessoas"
          type="number"
          min={1}
          value={pessoas}
          onChange={(e) => setPessoas(e.target.value)}
          erro={erros.pessoas}
        />
        <CampoSelecao
          rotulo="Mesa"
          value={mesaId}
          onChange={(e) => setMesaId(e.target.value)}
          erro={erros.mesaId}
        >
          <option value="">Escolha a mesa</option>
          {mesas.map((mesa) => (
            <option key={mesa.id} value={mesa.id} disabled={mesa.capacidade < quantidade}>
              Mesa {mesa.numero} ({mesa.capacidade} lugares)
            </option>
          ))}
        </CampoSelecao>
      </div>
      <div className="flex justify-end gap-2">
        <Botao variante="secundario" onClick={aoCancelar}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={criar.isPending}>
          {criar.isPending ? 'Reservando…' : 'Reservar'}
        </Botao>
      </div>
    </form>
  );
}
