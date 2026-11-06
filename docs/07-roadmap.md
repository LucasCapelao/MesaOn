# MesaOn — Roadmap de Implementação

Cada fase termina com testes passando, lint limpo e um commit (ou PR) citando os UCs.

## Sprints

| Sprint | Tema | Fases | Critério de pronto | Status |
|---|---|---|---|---|
| 1 | Análise e modelagem | — | Requisitos, casos de uso, diagramas UML, arquitetura e este repositório documentado (Etapa 1) | Concluída |
| 2 | Núcleo do pedido | 0 a 5 | Cliente faz o pedido pela mesa e o item aparece no painel da Cozinha/Bar em tempo real | Concluída |
| 3 | Atendimento e entrega | 6 a 9 | Ciclo completo da mesa, do QR Code à limpeza, com testes e README | Em andamento (Fases 6, 7 e 8 concluídas) |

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

Use para a próxima etapa da disciplina: para cada RF, registre o commit/PR que o implementou e o teste que o cobre.

| RF | UC | Implementado em | Teste |
|---|---|---|---|
| RF01 | UC01 | | |
| RF06 | UC04 | | |
| RF14 | UC09 | | |
| RF20 | UC13 | | |
| … | … | | |
