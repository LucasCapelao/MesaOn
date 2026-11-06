# MesaOn — Arquitetura

## 1. Visão geral

```
┌───────────────────────────── apps/web (React PWA) ─────────────────────────────┐
│  /mesa/:token     /preparo        /garcom          /recepcao        /admin      │
│  (Cliente)        (Cozinha/Bar)   (Garçom, mobile) (Recepcionista)  (Admin)     │
└───────────────┬───────────────────────────────────────────────┬───────────────┘
        HTTPS REST (JSON)                                 WebSocket (Socket.IO)
┌───────────────▼───────────────────────────────────────────────▼───────────────┐
│ apps/api (Node.js + Express + Socket.IO)                                         │
│  routes → controllers → services → repositories (Prisma)      SocketGateway      │
└───────────────────────────────────────┬─────────────────────────────────────────┘
                                         │
                                 PostgreSQL 16
```

- Uma única aplicação web com rotas por perfil. O cliente não faz login; funcionários entram por `/login`.
- A API expõe REST para comandos e consultas e Socket.IO para notificações em tempo real.
- Após qualquer mudança de estado, o **service** chama o `SocketGateway`, que emite o evento para as salas certas.

## 2. Estrutura de pastas

```
mesaon/
├─ docker-compose.yml
├─ package.json               # workspaces + scripts
├─ .env.example
├─ docs/                      # especificação + diagramas
├─ packages/
│  └─ shared/
│     └─ src/
│        ├─ enums.ts          # StatusMesa, StatusItem, StatusComanda, Perfil, SetorPreparo, TipoChamado
│        ├─ eventos.ts        # nomes e payloads dos eventos Socket.IO
│        ├─ schemas/          # schemas Zod (DTOs de entrada)
│        └─ index.ts
├─ apps/
│  ├─ api/
│  │  ├─ prisma/
│  │  │  ├─ schema.prisma
│  │  │  └─ seed.ts
│  │  └─ src/
│  │     ├─ server.ts         # Express + Socket.IO
│  │     ├─ config/           # env, logger
│  │     ├─ middlewares/      # auth (JWT), exigirPerfil, tokenMesa, erros
│  │     ├─ errors/           # erros de domínio
│  │     ├─ realtime/         # SocketGateway, salas, autenticação de socket
│  │     ├─ modules/
│  │     │  ├─ auth/          # UC20
│  │     │  ├─ cardapio/      # UC02, UC17
│  │     │  ├─ mesas/         # UC01, UC14, UC15, UC18
│  │     │  ├─ pedidos/       # UC03, UC04, UC05, UC09, UC12
│  │     │  ├─ contas/        # UC07, UC08, UC13, UC14
│  │     │  ├─ chamados/      # UC06, UC10, UC11
│  │     │  ├─ reservas/      # UC16
│  │     │  └─ usuarios/      # UC19
│  │     │     # cada módulo: *.routes.ts, *.controller.ts, *.service.ts, *.repository.ts, *.test.ts
│  │     └─ jobs/             # expiração de reservas (RN12)
│  └─ web/
│     └─ src/
│        ├─ app/              # rotas, layout, providers (Query, Socket, Auth)
│        ├─ lib/              # api client, socket client, formatação de moeda
│        ├─ features/
│        │  ├─ cliente/       # cardápio, item, carrinho, pedidos, conta
│        │  ├─ preparo/       # painel com abas Cozinha/Bar (colunas por status)
│        │  ├─ garcom/        # notificações, chamados, entregas, leitor de QR, mesas a limpar
│        │  ├─ recepcao/      # mapa de mesas, reservas
│        │  ├─ admin/         # CRUD cardápio, mesas (QR), usuários
│        │  └─ auth/
│        └─ components/       # UI compartilhada
```

## 3. Decisões técnicas

| Decisão | Motivo |
|---|---|
| Socket.IO em vez de polling | Atualizações em até 2 s (RNF01), reconexão automática (RNF09), salas por setor/mesa. |
| Prisma | Schema declarativo, migrações versionadas e tipos gerados. |
| Zod em `shared` | Mesma validação no front e na API. |
| Uma SPA com rotas por perfil | Menos código duplicado; PWA instalável no tablet da cozinha e no celular do garçom. |
| Token UUID por mesa | QR Code não adivinhável (RNF08); regenerável pelo admin. |
| Leitura de QR no app do garçom | Biblioteca `html5-qrcode` usando a câmera do navegador (carregada sob demanda, num chunk separado). A câmera só abre em contexto seguro (HTTPS ou localhost); sem ela, o garçom escolhe a mesa pela lista de chamados (UC13-A1). |
| Geração de QR no admin | Biblioteca `qrcode` na API (PNG/SVG) apontando para `${WEB_URL}/mesa/{token}`. |

## 4. Fluxo de autenticação

- **Funcionário:** `POST /api/auth/login` → JWT (8 h) com `{ sub, perfil }`. Enviado no header `Authorization: Bearer` e no handshake do socket (`auth.token`).
- **Cliente:** nenhuma credencial; o `token` da mesa na URL identifica a comanda. O socket do cliente entra apenas na sala `mesa:{mesaId}` após a API validar o token.

## 5. Variáveis de ambiente (`.env.example`)

```
DATABASE_URL=postgresql://mesaon:mesaon@localhost:5432/mesaon
JWT_SECRET=troque-isto
JWT_EXPIRES_IN=8h
WEB_URL=http://localhost:5173
API_PORT=3333
TAXA_SERVICO_PERCENTUAL=10
LIMITE_ATRASO_MINUTOS=20
```
