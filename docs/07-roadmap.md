# MesaOn — Roadmap de Implementação

Cada fase termina com testes passando, lint limpo e um commit (ou PR) citando os UCs.

## Sprints

| Sprint | Tema | Fases | Critério de pronto | Status |
|---|---|---|---|---|
| 1 | Análise e modelagem | — | Requisitos, casos de uso, diagramas UML, arquitetura e este repositório documentado (Etapa 1) | Concluída |
| 2 | Núcleo do pedido | 0 a 5 | Cliente faz o pedido pela mesa e o item aparece no painel da Cozinha/Bar em tempo real | Concluída |
| 3 | Atendimento e entrega | 6 a 9 | Ciclo completo da mesa, do QR Code à limpeza, com testes e README | Concluída |

### Sprint 1 — Análise e modelagem (concluída)

- [x] Levantar e priorizar requisitos (RF01–RF31, RNF01–RNF15)
- [x] Definir regras de negócio e estados (RN01–RN12)
- [x] Diagrama de casos de uso (UC01–UC20)
- [x] Especificar UC01, UC04, UC08, UC09 e UC13
- [x] Diagramas de sequência (SD01–SD03) e de estados
- [x] Arquitetura, modelo de dados, API e eventos (docs 03 a 06)
- [x] Repositório documentado e este roadmap

---

# Sprint 2 — Núcleo do pedido

## Fase 0 — Fundação do monorepo

**Entrega:** repositório que sobe com `docker compose up -d db && npm run dev`.

> Siga docs/03-arquitetura.md. Crie o monorepo com npm workspaces (`apps/api`, `apps/web`, `packages/shared`), TypeScript estrito, ESLint + Prettier, Vitest, docker-compose com PostgreSQL 16 e `.env.example`. Na API, configure Express + Socket.IO com um `GET /api/health`. No web, configure Vite + React + Tailwind + React Router com uma página por perfil (placeholders). Crie os scripts da raiz (instalação, banco, dev, testes, cobertura e lint).

## Fase 1 — Modelo de dados e seed

**Entrega:** migração inicial e dados de exemplo.

> Implemente o schema Prisma de docs/04-modelo-de-dados.md, gere a migração inicial e o seed descrito na seção 5. Exporte os enums para `packages/shared/src/enums.ts` sem duplicá-los.

## Fase 2 — Autenticação e perfis (UC20, UC19)

> Implemente `POST /api/auth/login` e `GET /api/auth/me` com bcrypt e JWT, o middleware `exigirPerfil`, o middleware de erros de domínio e o CRUD `/admin/usuarios`. No web, crie a tela de login e o redirecionamento por perfil. Escreva testes do service de auth.

## Fase 3 — Cardápio e mesas (UC17, UC18, UC02)

> Implemente o CRUD de categorias, produtos (com ingredientes e adicionais) e mesas, incluindo a geração do QR Code (`qrcode`) e a regeneração de token, conforme docs/05-api.md. No web, crie as telas de administração e a impressão dos QR Codes das mesas.

## Fase 4 — Acesso da mesa e pedido (UC01, UC03, UC04) ⭐

> Implemente `POST /mesas/{token}/acesso` (RN02, RN03), `GET /mesas/{token}/cardapio` e `POST /mesas/{token}/pedidos` seguindo o diagrama docs/diagramas/02-sequencia-realizar-pedido.png e a especificação do UC04 em docs/02-casos-de-uso.md (fluxos principal, alternativos e de exceção). Congele o preço no ItemPedido (RNF10). No web, crie as telas do cliente: cardápio por categoria, detalhe do item com personalização (UC03) e carrinho, mobile-first. Testes: comanda em fechamento, item indisponível, cálculo do preço com adicionais.

## Fase 5 — Tempo real e painel de preparo (UC05, UC09)

> Implemente o SocketGateway e as salas de docs/06-eventos-tempo-real.md, `GET /preparo/itens` e `PATCH /itens/{id}/status` com `assertTransicaoItem` (RN06), seguindo docs/diagramas/03-sequencia-atualizar-status-preparo.png. No web, crie o painel de preparo com abas Cozinha/Bar e colunas Recebido/Em preparo/Pronto, alerta sonoro em novos pedidos e destaque de atraso (RF15). No cliente, mostre o status dos itens em tempo real (UC05) e o cancelamento enquanto RECEBIDO (RN05).

---

# Sprint 3 — Atendimento e entrega

## Fase 6 — Garçom: notificações, chamados e entregas (UC06, UC10, UC11, UC12)

> Implemente chamados (`POST /mesas/{token}/chamados`, `PATCH /chamados/{id}/atender`), a entrega de itens e o `GET /garcom/painel`, com as transições de mesa da RN08. No web, crie o app do garçom (mobile) com abas Chamados, Prontos e Mesas, som e vibração em notificações (RF16).

## Fase 7 — Conta e encerramento (UC07, UC08, UC13, UC14)

> Implemente conta, solicitação de fechamento, encerramento por leitura de QR Code (`html5-qrcode`) e liberação da mesa, seguindo docs/diagramas/04-sequencia-fechamento-conta.png e o diagrama de estados docs/diagramas/05-diagrama-estados.png. Garanta RN09 e RN10. O app do cliente deve encerrar a sessão ao receber `comanda:encerrada`.

## Fase 8 — Recepção e reservas (UC15, UC16)

> Implemente o mapa de mesas em tempo real com filtros (RF22, RF23) e as reservas simples com o job de expiração (RN12). No web, crie a tela da recepção otimizada para tablet.

## Fase 9 — Qualidade e entrega

> Revise a cobertura dos services (meta 60%), rode o lint, configure o PWA (manifest e ícones), escreva o README com instruções de execução e confira cada RF de docs/01-requisitos.md, listando o que está implementado.

---

## Checklist de rastreabilidade

Situação ao fim da Fase 9: os 31 RF estão implementados. Commits na `main`; testes em `apps/api/src/**` (API, Vitest + Supertest, sem banco), `apps/web/src/**` (telas, Testing Library) e `packages/shared/src/**`. Além dos testes automatizados, cada fase foi verificada contra o banco real e no navegador (roteiros fora do repositório).

| RF | UC | Implementado em | Testes |
|---|---|---|---|
| RF01 | UC01 | `ea1c0f2` | `acesso.service.test`, `pedidos.routes.test`, `FluxoCliente.test` (acesso à mesa), `Rotas.test` |
| RF02 | UC02 | `b575998` (API), `ea1c0f2` (tela) | `cardapio.service.test`, `cardapio.routes.test`, `FluxoCliente.test` (cardápio) |
| RF03 | UC03 | `ea1c0f2` | `pedidos.service.test`, `precos.test`, `carrinho.test`, `FluxoCliente.test` (pedido) |
| RF04 | UC03 | `ea1c0f2` | `pedidos.service.test` (observação), `FluxoCliente.test` (pedido) |
| RF05 | UC04 | `ea1c0f2` | `carrinho.test`, `FluxoCliente.test` (pedido) |
| RF06 | UC04 | `ea1c0f2` | `pedidos.service.test`, `pedidos.routes.test` |
| RF07 | UC05 | `a85d80f` | `TempoRealCliente.test`, `socketGateway.test` |
| RF08 | UC05 | `a85d80f` | `preparo.service.test` (cancelarItemDoCliente), `TempoRealCliente.test` |
| RF09 | UC06 | `71285c3` | `chamados.service.test`, `chamados.routes.test`, `ChamarGarcom.test` |
| RF10 | UC07 | `3972048` | `contas.service.test`, `contas.routes.test`, `precos.test`, `PaginaConta.test` |
| RF11 | UC08 | `3972048` | `contas.service.test`, `contas.routes.test`, `PaginaConta.test` |
| RF12 | UC09 | `a85d80f` | `preparo.service.test`, `preparo.routes.test`, `PaginaPreparo.test` |
| RF13 | UC09 | `a85d80f` | `preparo.service.test`, `PaginaPreparo.test` |
| RF14 | UC09 | `a85d80f` | `preparo.service.test`, `transicoes.test` (pedidos), `PaginaPreparo.test` |
| RF15 | UC09 | `a85d80f` | `PaginaPreparo.test` |
| RF16 | UC10 | `71285c3` | `socketGateway.test`, `PaginaGarcom.test` |
| RF17 | UC10 | `71285c3` | `chamados.service.test`, `PaginaGarcom.test` |
| RF18 | UC11 | `71285c3` | `chamados.service.test`, `chamados.routes.test`, `PaginaGarcom.test` |
| RF19 | UC12 | `71285c3` | `chamados.service.test`, `chamados.routes.test`, `PaginaGarcom.test` |
| RF20 | UC13 | `3972048` | `contas.service.test`, `contas.routes.test`, `qrCodeMesa.test`, `PaginaEncerrarConta.test` |
| RF21 | UC14 | `3972048` | `contas.service.test`, `contas.routes.test`, `PaginaGarcom.test` |
| RF22 | UC15 | `71285c3` (API), `38998d3` (tela) | `chamados.routes.test`, `PaginaRecepcao.test` |
| RF23 | UC15 | `71285c3` (API), `38998d3` (tela) | `chamados.routes.test`, `PaginaRecepcao.test` |
| RF24 | UC16 | `38998d3` | `reservas.service.test`, `reservas.routes.test`, `regras.test`, `fuso.test`, `PaginaRecepcao.test` |
| RF25 | UC16 | `38998d3` | `reservas.service.test`, `reservas.routes.test`, `PaginaRecepcao.test` |
| RF26 | UC17 | `b575998` | `cardapio.service.test`, `cardapio.routes.test`, `PaginaCardapio.test` |
| RF27 | UC17 | `b575998` | `cardapio.service.test`, `PaginaCardapio.test` |
| RF28 | UC17 | `b575998` | `cardapio.service.test`, `cardapio.routes.test` |
| RF29 | UC18 | `b575998` | `mesas.service.test`, `mesas.routes.test`, `PaginaMesas.test` |
| RF30 | UC19 | `fe55bfd` | `usuarios.service.test`, `usuarios.routes.test` |
| RF31 | UC20 | `fe55bfd` | `auth.service.test`, `auth.routes.test`, `PaginaLogin.test`, `Rotas.test` |

### Requisitos não funcionais

| RNF | Situação | Evidência |
|---|---|---|
| RNF01 | Atendido | Medição com 50 clientes simultâneos: 300/300 eventos `item:status` entregues, p95 de 132 ms (limite 2 s) |
| RNF02 | Atendido | Mesma medição: 700 requisições, p95 de 123 ms (limite 500 ms). Foi feita com 50 clientes nas 10 mesas do seed, API em modo de desenvolvimento |
| RNF03 | Atendido | Cardápio → item → carrinho; `FluxoCliente.test` |
| RNF04 | Atendido | Cliente e garçom conferidos em 340–390 px; recepção em tablet deitado e em pé |
| RNF05 | Atendido em parte | PWA (manifest, ícones, service worker) verificado no Chrome; Safari e Firefox não foram testados |
| RNF06 | Atendido | bcrypt e JWT com expiração; `auth.service.test` |
| RNF07 | Atendido | `exigirPerfil` em toda rota de funcionário; testes de 401/403 nos `*.routes.test` dessas rotas |
| RNF08 | Atendido | Token UUID; item de outra mesa → 404 (`preparo.service.test`); `entrar:mesa` valida o token (`socketGateway.test`) |
| RNF09 | Atendido | O `SocketProvider` (comum a todas as telas) refaz as consultas a cada reconexão; o cliente também refaz o `entrar:mesa` (`TempoRealCliente.test`) |
| RNF10 | Atendido | Centavos inteiros e preço congelado no `ItemPedido`; `pedidos.service.test` |
| RNF11 | Atendido | Reservas só para Recepção/Admin (`reservas.routes.test`); eventos de mesa sem dados pessoais |
| RNF12 | Atendido | TypeScript estrito, camadas, `npm run lint` |
| RNF13 | Atendido | `npm run test:cobertura`: services com 97% de linhas, mínimo de 60% configurado |
| RNF14 | Atendido | `docker compose --profile app up -d --build` sobe banco, API e web (verificado com login, PWA e Socket.IO pelo proxy) |
| RNF15 | Atendido | GitHub, Conventional Commits citando UC/RF/RN |
