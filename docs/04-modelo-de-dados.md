# MesaOn — Modelo de Dados

## 1. Entidades

| Entidade | Descrição |
|---|---|
| **Usuario** | Funcionário com perfil (ADMIN, GARCOM, COZINHA, BAR, RECEPCAO). |
| **Mesa** | Número, capacidade, token do QR Code e status atual. |
| **Categoria** | Agrupa produtos no cardápio (ordem de exibição). |
| **Produto** | Item do cardápio: preço, foto, setor de preparo (COZINHA/BAR), disponibilidade. |
| **Ingrediente** | Ingrediente removível de um produto. |
| **Adicional** | Opcional pago de um produto. |
| **Comanda** | Sessão de consumo de uma mesa (Aberta → Fechamento solicitado → Encerrada). |
| **Pedido** | Envio do carrinho; agrupa itens de uma comanda. |
| **ItemPedido** | Produto pedido com quantidade, preço congelado, personalizações e status. |
| **Chamado** | Chamada do garçom (tipo CHAMADO ou FECHAMENTO). |
| **Reserva** | Reserva simples de uma mesa. |

## 2. Relacionamentos

- Mesa 1—N Comanda (no máximo uma comanda não encerrada por mesa)
- Comanda 1—N Pedido 1—N ItemPedido N—1 Produto
- Categoria 1—N Produto 1—N Ingrediente / 1—N Adicional
- Comanda 1—N Chamado; Mesa 1—N Reserva
- Usuario 1—N Chamado (atendidoPor), 1—N ItemPedido (entreguePor), 1—N Comanda (encerradaPor)

## 3. Schema Prisma de referência

> **Implementação (Fase 1):** o schema real está em `apps/api/prisma/schema.prisma` e usa o **Prisma 7**. Diferenças em relação ao bloco abaixo:
>
> - generator `prisma-client` (com `output = "../src/generated/prisma"`) no lugar de `prisma-client-js`; a URL do banco fica em `apps/api/prisma.config.ts`, e o client usa o adapter `@prisma/adapter-pg`;
> - enums escritos com um valor por linha (o formato em linha única abaixo é só resumo);
> - a regra "no máximo uma comanda não encerrada por mesa" é garantida no banco por um índice único parcial (`@@unique([mesaId], where: raw("status <> 'ENCERRADA'"))`, preview feature `partialIndexes`);
> - os enums são exportados para `packages/shared/src/enums.ts` por `npm run db:generate` (arquivo gerado, não editar à mão);
> - `Chamado`: índice único parcial `(comandaId, tipo) WHERE status = 'ABERTO'` (Fase 6) — no máximo um chamado aberto de cada tipo por comanda;
> - `ItemPedido.ordem Int @default(0)` (Fase 5): posição do item no pedido, para listar na ordem do carrinho — o `id` é UUID aleatório e não ordena.

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum Perfil        { ADMIN GARCOM COZINHA BAR RECEPCAO }
enum StatusMesa    { LIVRE RESERVADA OCUPADA AGUARDANDO_ATENDIMENTO AGUARDANDO_LIMPEZA }
enum StatusComanda { ABERTA FECHAMENTO_SOLICITADO ENCERRADA }
enum StatusItem    { RECEBIDO EM_PREPARO PRONTO ENTREGUE CANCELADO }
enum SetorPreparo  { COZINHA BAR }
enum TipoChamado   { CHAMADO FECHAMENTO }
enum StatusChamado { ABERTO ATENDIDO }
enum FormaPagamento { DINHEIRO CARTAO_CREDITO CARTAO_DEBITO PIX }
enum StatusReserva { ATIVA CONCLUIDA CANCELADA EXPIRADA }

model Usuario {
  id        String   @id @default(uuid())
  nome      String
  email     String   @unique
  senhaHash String
  perfil    Perfil
  ativo     Boolean  @default(true)
  criadoEm  DateTime @default(now())
  chamadosAtendidos Chamado[]   @relation("AtendidoPor")
  itensEntregues    ItemPedido[] @relation("EntreguePor")
  comandasEncerradas Comanda[]  @relation("EncerradaPor")
}

model Mesa {
  id         String     @id @default(uuid())
  numero     Int        @unique
  capacidade Int
  token      String     @unique @default(uuid())   // vai no QR Code (RN01, RNF08)
  status     StatusMesa @default(LIVRE)
  ativa      Boolean    @default(true)
  comandas   Comanda[]
  reservas   Reserva[]
}

model Categoria {
  id       String    @id @default(uuid())
  nome     String
  ordem    Int       @default(0)
  produtos Produto[]
}

model Produto {
  id           String       @id @default(uuid())
  nome         String
  descricao    String?
  fotoUrl      String?
  precoCentavos Int
  setorPreparo SetorPreparo
  disponivel   Boolean      @default(true)   // RF28
  categoriaId  String
  categoria    Categoria    @relation(fields: [categoriaId], references: [id])
  ingredientes Ingrediente[]
  adicionais   Adicional[]
  itens        ItemPedido[]
}

model Ingrediente {
  id        String  @id @default(uuid())
  nome      String
  removivel Boolean @default(true)
  produtoId String
  produto   Produto @relation(fields: [produtoId], references: [id], onDelete: Cascade)
}

model Adicional {
  id            String  @id @default(uuid())
  nome          String
  precoCentavos Int
  produtoId     String
  produto       Produto @relation(fields: [produtoId], references: [id], onDelete: Cascade)
}

model Comanda {
  id               String         @id @default(uuid())
  mesaId           String
  mesa             Mesa           @relation(fields: [mesaId], references: [id])
  status           StatusComanda  @default(ABERTA)
  abertaEm         DateTime       @default(now())
  encerradaEm      DateTime?
  formaPagamento   FormaPagamento?
  totalCentavos    Int?           // congelado no encerramento
  encerradaPorId   String?
  encerradaPor     Usuario?       @relation("EncerradaPor", fields: [encerradaPorId], references: [id])
  pedidos          Pedido[]
  chamados         Chamado[]
  @@index([mesaId, status])
}

model Pedido {
  id        String       @id @default(uuid())
  comandaId String
  comanda   Comanda      @relation(fields: [comandaId], references: [id])
  criadoEm  DateTime     @default(now())
  itens     ItemPedido[]
}

model ItemPedido {
  id                 String     @id @default(uuid())
  pedidoId           String
  pedido             Pedido     @relation(fields: [pedidoId], references: [id])
  produtoId          String
  produto            Produto    @relation(fields: [produtoId], references: [id])
  nomeProduto        String     // cópia no momento do pedido
  setorPreparo       SetorPreparo
  quantidade         Int
  precoUnitCentavos  Int        // preço base + adicionais, congelado (RNF10)
  removidos          String[]   // nomes dos ingredientes removidos
  adicionais         Json       // [{ nome, precoCentavos }]
  observacao         String?
  status             StatusItem @default(RECEBIDO)
  atualizadoEm       DateTime   @updatedAt
  entreguePorId      String?
  entreguePor        Usuario?   @relation("EntreguePor", fields: [entreguePorId], references: [id])
  @@index([setorPreparo, status])
}

model Chamado {
  id            String        @id @default(uuid())
  comandaId     String
  comanda       Comanda       @relation(fields: [comandaId], references: [id])
  tipo          TipoChamado
  status        StatusChamado @default(ABERTO)
  criadoEm      DateTime      @default(now())
  atendidoEm    DateTime?
  atendidoPorId String?
  atendidoPor   Usuario?      @relation("AtendidoPor", fields: [atendidoPorId], references: [id])
}

model Reserva {
  id          String        @id @default(uuid())
  mesaId      String
  mesa        Mesa          @relation(fields: [mesaId], references: [id])
  nomeCliente String
  telefone    String
  dataHora    DateTime
  pessoas     Int
  status      StatusReserva @default(ATIVA)
  criadaEm    DateTime      @default(now())

  @@index([status, dataHora]) // rotina do RN12 e lista do dia
}
```

## 4. Cálculo da conta (UC07)

```
subtotal = Σ (precoUnitCentavos × quantidade) dos itens com status ≠ CANCELADO
taxaServico = round(subtotal × TAXA_SERVICO_PERCENTUAL / 100)
total = subtotal + taxaServico
```

## 5. Seed (dados de exemplo)

- 1 usuário de cada perfil (senha `123456`, apenas em desenvolvimento)
- 10 mesas (2, 4 e 6 lugares)
- 4 categorias (Entradas, Pratos, Sobremesas, Bebidas) com 3–4 produtos cada; bebidas no setor BAR
- Ingredientes removíveis e adicionais em pelo menos 3 produtos
