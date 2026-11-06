# MesaOn

Cardápio digital de mesa para restaurantes. O cliente lê o QR Code da mesa com o próprio celular, faz o pedido e acompanha o preparo em tempo real. A cozinha e o bar recebem os itens num painel, o garçom é avisado no celular, a recepção vê o mapa de mesas e cuida das reservas, e o administrador mantém cardápio, mesas e usuários.

Projeto da disciplina de Laboratório de Engenharia de Software.

| Quem | Tela | O que faz |
|---|---|---|
| Cliente | `/mesa/{token}` (pelo QR Code, sem login) | Cardápio, personalização, carrinho, acompanhamento do pedido, chamar garçom, conta e pedido de fechamento |
| Cozinha e Bar | `/preparo` | Fila do setor em colunas Recebido → Em preparo → Pronto, com alerta sonoro e destaque de atraso |
| Garçom | `/garcom` | Chamados, itens prontos para entregar, encerramento da conta lendo o QR Code da mesa e registro de limpeza |
| Recepção | `/recepcao` | Mapa de mesas em tempo real com filtros e reservas do dia |
| Administrador | `/admin` | Cardápio (categorias, produtos, ingredientes, adicionais), mesas e QR Codes, usuários |

## Como rodar

Requisitos: **Docker** (com Docker Compose). Para desenvolver: **Node.js 25** (`.nvmrc`) e npm.

### Tudo no Docker

```bash
cp .env.example .env                                     # opcional: os padrões funcionam
docker compose --profile app up -d --build               # banco, API e web
docker compose exec api npm run db:seed -w @mesaon/api   # dados de exemplo (pode repetir)
```

A API aplica as migrações sozinha ao subir. Abra <http://localhost:5173/login>.

### Desenvolvimento

```bash
npm install
cp .env.example .env
docker compose up -d db     # só o PostgreSQL
npm run db:migrate          # migrações + cliente Prisma + enums compartilhados
npm run db:seed             # dados de exemplo
npm run dev                 # API em :3333 e web em :5173, com recarga automática
```

### Acessos do seed

Todos com a senha `123456`:

| Perfil | E-mail |
|---|---|
| Administrador | `admin@mesaon.local` |
| Garçom | `garcom@mesaon.local` |
| Cozinha | `cozinha@mesaon.local` |
| Bar | `bar@mesaon.local` |
| Recepção | `recepcao@mesaon.local` |

O seed cria 10 mesas e um cardápio com 14 produtos. Para abrir a tela do cliente, entre como administrador, vá em **Mesas** e use o link ou o QR Code de uma mesa (**Imprimir QR Codes** gera a folha para as mesas).

### Testar no celular

O celular precisa estar na mesma rede. Suba o web aceitando conexões da rede e aponte os QR Codes para o IP da máquina:

```bash
# no .env: WEB_URL=http://192.168.0.10:5173  (o IP da sua máquina)
npm run dev -w @mesaon/api
npm run dev -w @mesaon/web -- --host
```

O navegador só libera a câmera em **HTTPS** ou em `localhost`. Por `http://192.168…` o leitor de QR Code do garçom não abre; nesse caso ele escolhe a mesa pela lista de chamados. Para usar a câmera no aparelho, exponha o web por HTTPS (por exemplo, com um túnel).

O app é um **PWA**: no celular ou tablet, "Adicionar à tela inicial" instala o MesaOn como aplicativo.

## Configuração (`.env`)

| Variável | Padrão | Para quê |
|---|---|---|
| `DATABASE_URL` | `postgresql://mesaon:mesaon@localhost:5432/mesaon` | Banco |
| `JWT_SECRET` | `troque-isto` | Assinatura dos tokens (obrigatório trocar em produção) |
| `JWT_EXPIRES_IN` | `8h` | Duração da sessão dos funcionários |
| `WEB_URL` | `http://localhost:5173` | Endereço do web: vai nos QR Codes e no CORS |
| `API_PORT` | `3333` | Porta da API |
| `TAXA_SERVICO_PERCENTUAL` | `10` | Taxa de serviço da conta (RN11) |
| `LIMITE_ATRASO_MINUTOS` | `20` | Tempo de espera que destaca o item no painel de preparo (RF15) |
| `FUSO_HORARIO` | `America/Sao_Paulo` | Fuso do restaurante: dia das reservas e horários (RN12) |

## Testes e qualidade

```bash
npm test                # testes de todos os workspaces (Vitest e Supertest, sem banco)
npm run test:cobertura  # cobertura dos services da API, com mínimo de 60% (RNF13)
npm run lint            # ESLint + Prettier
npm run typecheck       # TypeScript em todos os workspaces
```

Os testes da API usam repositórios em memória; os do web simulam a API e o Socket.IO.

## Estrutura

```
apps/api         Express + Socket.IO + Prisma (rotas → controllers → services → repositórios)
apps/web         React + Vite + TanStack Query + Tailwind (PWA)
packages/shared  Enums, DTOs, schemas Zod, eventos e regras usados pela API e pelo web
docs/            Especificação: requisitos, casos de uso, arquitetura, dados, API, eventos, roadmap
```

## Documentação

- [Requisitos](docs/01-requisitos.md) · [Casos de uso](docs/02-casos-de-uso.md) · [Arquitetura](docs/03-arquitetura.md) · [Modelo de dados](docs/04-modelo-de-dados.md)
- [API REST](docs/05-api.md) · [Eventos em tempo real](docs/06-eventos-tempo-real.md)
- [Roadmap e rastreabilidade dos requisitos](docs/07-roadmap.md#checklist-de-rastreabilidade)
- [Diagramas](docs/diagramas/) (PNG + .drawio)
