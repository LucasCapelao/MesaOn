# MesaOn — Eventos em Tempo Real (Socket.IO)

## Salas

| Sala | Quem entra | Como |
|---|---|---|
| `mesa:{mesaId}` | Cliente(s) da mesa | Após `POST /mesas/{token}/acesso`, o cliente envia `entrar:mesa { token, comandaId }` com confirmação (`{ ok: true }` ou `{ ok: false, mensagem, comandaEncerrada? }`); o servidor valida o token e o coloca na sala. Se `comandaId` não é mais a comanda aberta da mesa, responde `comandaEncerrada: true` e não o põe na sala: a conta foi encerrada enquanto o celular estava desconectado, e o app encerra a sessão como no `comanda:encerrada`. O cliente repete o pedido a cada reconexão. |
| `setor:COZINHA` / `setor:BAR` | Perfis COZINHA / BAR (ADMIN pode entrar nas duas) | Automático no handshake autenticado. |
| `garcons` | Perfil GARCOM | Automático no handshake. |
| `salao` | RECEPCAO, GARCOM, ADMIN | Automático no handshake (mapa de mesas). |

## Eventos emitidos pelo servidor

Os nomes e tipos dos payloads ficam em `packages/shared/src/eventos.ts`.

| Evento | Salas | Payload | Origem |
|---|---|---|---|
| `pedido:criado` | `setor:{setor}` (apenas os itens daquele setor) | `{ pedidoId, mesaNumero, criadoEm, itens: ItemPreparoDTO[] }` | UC04 |
| `item:status` | `mesa:{mesaId}`, `setor:{setor}`, `garcons` | `{ itemId, status, atualizadoEm }` (os garçons usam para atualizar a lista de prontos quando outro garçom entrega) | UC05, UC09, UC12 |
| `notificacao:item-pronto` | `garcons` | `{ itemId, mesaNumero, nomeProduto, quantidade }` | UC09 → UC10 |
| `chamado:novo` | `garcons` | `{ chamadoId, mesaNumero, tipo, totalCentavos? }` | UC06, UC08 → UC10 |
| `chamado:atendido` | `garcons`, `mesa:{mesaId}` | `{ chamadoId }` | UC11, UC13 |
| `mesa:status` | `salao` | `{ mesaId, numero, status }` | UC01, UC06, UC08, UC11, UC13, UC14, UC16 |
| `comanda:encerrada` | `mesa:{mesaId}` | `{ comandaId }` → o app do cliente encerra a sessão: mostra "Conta encerrada", apaga o carrinho e marca a aba (sessionStorage) para que recarregar a página não abra uma comanda nova | UC13 |

## Regras

1. Eventos são emitidos **depois** que a transação no banco foi confirmada.
2. Ao reconectar, o cliente refaz a consulta REST correspondente (TanStack Query `invalidateQueries`) para ressincronizar o estado (RNF09). Exceção: o `POST /mesas/{token}/acesso` (consulta com `meta.naoRecarregarAoReconectar`) não é refeito, porque abriria uma comanda nova numa mesa já liberada; quem detecta o encerramento é o `entrar:mesa` com `comandaId`.
3. No front, cada evento recebido invalida/atualiza a query correspondente; não mantenha estado paralelo ao cache do TanStack Query.
4. O app do garçom toca um som e chama `navigator.vibrate` ao receber `notificacao:item-pronto` e `chamado:novo` (RF16).
4. Na API, os services publicam pela interface `Notificador` (`apps/api/src/realtime/notificador.ts`), sempre depois do commit. O `SocketGateway` implementa essa interface; até a Fase 5 é usado um notificador nulo, e os testes usam um notificador espião para conferir os eventos.
5. Handshake de funcionário com JWT inválido, expirado ou de usuário desativado é recusado (`connect_error` com `NAO_AUTENTICADO`). Conexão sem token é tratada como cliente de mesa e não entra em nenhuma sala até o `entrar:mesa`.
