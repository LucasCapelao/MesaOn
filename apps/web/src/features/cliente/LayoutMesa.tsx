import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState, type FormEvent } from 'react';
import { Outlet, useParams } from 'react-router';
import { ErroApi } from '../../lib/api';
import type { SocketMesaOn } from '../../lib/socket';
import { useEvento } from '../tempoReal/contexto';
import { SocketProvider } from '../tempoReal/SocketProvider';
import { mensagemDeErro } from '../../lib/erros';
import { CarrinhoProvider } from './carrinho/CarrinhoProvider';
import { ChamadoContext } from './chamado';
import { chavesMesa, useAcessoMesa } from './consultas';
import { MesaContext } from './contextoMesa';
import { contaFoiEncerrada, esquecerContaEncerrada, marcarContaEncerrada } from './sessaoMesa';
import { BotaoMesa, TelaAviso } from './TelaAviso';

// UC01 — Acessar mesa via QR Code (RF01, RN02, RN03) e fim da sessão ao encerrar a conta (UC13)
export function LayoutMesa() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const [nomeReserva, setNomeReserva] = useState<string>();
  const [chamadoAbertoId, definirChamadoAberto] = useState<string | null>(null);
  const [encerrada, setEncerrada] = useState(() => contaFoiEncerrada(token));
  const acesso = useAcessoMesa(token, nomeReserva, !encerrada);
  const comandaId = acesso.data?.comanda.id;

  const encerrarSessao = useCallback(() => {
    marcarContaEncerrada(token);
    setEncerrada(true);
    definirChamadoAberto(null);
    queryClient.removeQueries({ queryKey: chavesMesa.mesa(token) });
  }, [token, queryClient]);

  // A cada (re)conexão, pede para entrar na sala da mesa; o servidor valida o token (RNF08) e
  // avisa se a comanda foi encerrada enquanto o celular estava desconectado.
  const entrarNaSala = useCallback(
    async (socket: SocketMesaOn) => {
      const resposta = await socket.emitWithAck('entrar:mesa', { token, comandaId });
      if (!resposta.ok && resposta.comandaEncerrada) encerrarSessao();
    },
    [token, comandaId, encerrarSessao],
  );

  if (encerrada) {
    return (
      <TelaAviso titulo="Conta encerrada">
        <p>Obrigado pela visita! O pagamento foi registrado.</p>
        <BotaoMesa
          onClick={() => {
            esquecerContaEncerrada(token);
            setEncerrada(false);
          }}
        >
          Começar novo atendimento
        </BotaoMesa>
      </TelaAviso>
    );
  }

  if (acesso.isPending) {
    return (
      <TelaAviso titulo="Abrindo sua mesa">
        <p role="status">Só um instante…</p>
      </TelaAviso>
    );
  }

  if (acesso.error) {
    const codigo = acesso.error instanceof ErroApi ? acesso.error.codigo : undefined;

    if (codigo === 'MESA_NAO_ENCONTRADA') {
      return (
        <TelaAviso titulo="QR Code inválido">
          <p>Chame um atendente para conferir o QR Code da sua mesa.</p>
        </TelaAviso>
      );
    }
    if (codigo === 'MESA_RESERVADA') {
      return (
        <FormularioReserva
          mensagem={acesso.error.message}
          aoEnviar={setNomeReserva}
          enviando={acesso.isFetching}
        />
      );
    }
    return (
      <TelaAviso
        titulo={
          codigo === 'MESA_EM_LIMPEZA' ? 'Mesa em preparação' : 'Não foi possível abrir a mesa'
        }
      >
        <p>{mensagemDeErro(acesso.error)}</p>
        <BotaoMesa onClick={() => acesso.refetch()} disabled={acesso.isFetching}>
          Tentar de novo
        </BotaoMesa>
      </TelaAviso>
    );
  }

  const dados = {
    token,
    mesaNumero: acesso.data.mesa.numero,
    comandaStatus: acesso.data.comanda.status,
  };

  return (
    <MesaContext.Provider value={dados}>
      <ChamadoContext.Provider value={{ chamadoAbertoId, definirChamadoAberto }}>
        <SocketProvider aoConectar={(socket) => void entrarNaSala(socket)}>
          <SincronizarMesa
            token={token}
            aoAtenderChamado={(id) => {
              if (id === chamadoAbertoId) definirChamadoAberto(null);
            }}
            aoEncerrarComanda={(id) => {
              if (id === comandaId) encerrarSessao();
            }}
          />
          <CarrinhoProvider token={token}>
            <Outlet />
          </CarrinhoProvider>
        </SocketProvider>
      </ChamadoContext.Provider>
    </MesaContext.Provider>
  );
}

/**
 * Eventos da sala da mesa: `item:status` recarrega pedidos e conta (UC05, RF07),
 * `chamado:atendido` encerra o aviso de "garçom chamado" (UC06, RN08) e `comanda:encerrada`
 * termina a sessão (UC13).
 */
function SincronizarMesa({
  token,
  aoAtenderChamado,
  aoEncerrarComanda,
}: {
  token: string;
  aoAtenderChamado(chamadoId: string): void;
  aoEncerrarComanda(comandaId: string): void;
}) {
  const queryClient = useQueryClient();
  useEvento('item:status', () => {
    void queryClient.invalidateQueries({ queryKey: chavesMesa.pedidos(token) });
    void queryClient.invalidateQueries({ queryKey: chavesMesa.conta(token) });
  });
  useEvento('chamado:atendido', ({ chamadoId }) => aoAtenderChamado(chamadoId));
  useEvento('comanda:encerrada', ({ comandaId }) => aoEncerrarComanda(comandaId));
  return null;
}

// UC01-A2 — mesa reservada: confere o nome da reserva.
function FormularioReserva({
  mensagem,
  aoEnviar,
  enviando,
}: {
  mensagem: string;
  aoEnviar(nome: string): void;
  enviando: boolean;
}) {
  const [nome, setNome] = useState('');

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (nome.trim()) aoEnviar(nome.trim());
  }

  return (
    <TelaAviso titulo="Mesa reservada">
      <p role="alert">{mensagem}</p>
      <form onSubmit={enviar} className="flex flex-col gap-3">
        <label htmlFor="nome-reserva" className="text-sm font-medium text-tinta">
          Nome da reserva
        </label>
        <input
          id="nome-reserva"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="name"
          className="rounded-xl border border-stone-300 px-4 py-3 text-base text-tinta"
        />
        <BotaoMesa type="submit" disabled={enviando || !nome.trim()}>
          Confirmar
        </BotaoMesa>
      </form>
    </TelaAviso>
  );
}
