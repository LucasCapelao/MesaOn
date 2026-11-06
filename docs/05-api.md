# MesaOn — API REST

Base: `/api` · JSON · Erros: `{ "erro": { "codigo": "STRING", "mensagem": "texto" } }` (erros de validação trazem também `campos: { campo: mensagem }`)

Legenda de acesso: **Mesa** = rota pública validada pelo `token` da mesa · demais = JWT com o perfil indicado.

## Autenticação (UC20)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | `/auth/login` | público | `{ email, senha }` → `{ token, usuario }` |
| GET | `/auth/me` | qualquer funcionário | Usuário logado |

## Cliente — mesa (UC01–UC08)

| Método | Rota | Acesso | Descrição | UC / Regras |
|---|---|---|---|---|
| POST | `/mesas/{token}/acesso` | Mesa | Abre ou retoma a comanda. Corpo opcional `{ nomeReserva }` (aceita o nome completo ou só o primeiro nome, sem diferenciar maiúsculas e acentos). → `{ mesa: { numero, status }, comanda: { id, status, abertaEm } }`. Acessos simultâneos entram na mesma comanda. | UC01 · RN02, RN03 |
| GET | `/mesas/{token}/cardapio` | Mesa | `{ mesaNumero, categorias[] }`: categorias não vazias, em ordem, com produtos (inclusive indisponíveis, sinalizados), ingredientes e adicionais. Mesa inativa → 404; aguardando limpeza → 409 (RN03) | UC02 |
| POST | `/mesas/{token}/pedidos` | Mesa | `{ itens: [{ produtoId, quantidade, removidos[], adicionaisIds[], observacao }] }` → 201 com o pedido (`itens[]` com `nomeProduto`, `setorPreparo`, `precoUnitCentavos` congelado, `removidos`, `adicionais: [{ nome, precoCentavos }]`, `status: RECEBIDO`). `removidos` são **nomes** de ingredientes removíveis. | UC03, UC04 · RN04, RN07, RNF10 |
| GET | `/mesas/{token}/pedidos` | Mesa | Pedidos da comanda atual (mais antigo primeiro) com status dos itens; `[]` se não houver comanda aberta | UC05 |
| DELETE | `/mesas/{token}/itens/{itemId}` | Mesa | Cancela item (só RECEBIDO) → 204. Item de outra mesa → 404 `ITEM_NAO_ENCONTRADO` (RNF08). Publica `item:status`. | UC05 · RN05 |
| POST | `/mesas/{token}/chamados` | Mesa | Chama o garçom → 201 com o chamado; com um chamado comum já aberto → 200 com o mesmo (não duplica). Mesa vai para Aguardando atendimento. | UC06 · RN08 |
| GET | `/mesas/{token}/conta` | Mesa | `ContaDTO`: `{ comandaId, mesaNumero, statusComanda, itens[] (sem cancelados, com `totalCentavos` e status), subtotalCentavos, taxaServicoPercentual, taxaServicoCentavos, totalCentavos, itensPendentes }`. Taxa = `TAXA_SERVICO_PERCENTUAL` do subtotal, arredondada ao centavo. Sem comanda aberta → 404 `CONTA_NAO_ENCONTRADA`. | UC07 · RN11 |
| POST | `/mesas/{token}/fechamento` | Mesa | Solicita fechamento → 200 com a `ContaDTO`. Comanda → FECHAMENTO_SOLICITADO, chamado FECHAMENTO, mesa → Aguardando atendimento; publica `chamado:novo` (com `totalCentavos`) e `mesa:status`. Pedir de novo devolve a conta sem duplicar o chamado. Aceita itens ainda não entregues (UC08-E1: o app avisa antes). Sem nenhum item → 422 `CONTA_VAZIA`. | UC08 · RN04, RN08 |

## Preparo (UC09)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/preparo/itens?setor=COZINHA\|BAR` | COZINHA, BAR, ADMIN | `{ limiteAtrasoMinutos, itens: ItemPreparoDTO[] }`: itens RECEBIDO/EM_PREPARO/PRONTO do setor, por ordem de chegada (e ordem no pedido). Qualquer um dos três perfis consulta os dois setores (UC09-A1). |
| PATCH | `/itens/{id}/status` | COZINHA, BAR | `{ status: "EM_PREPARO" \| "PRONTO" }` · RN06 · só itens do próprio setor (senão 403). Se outro terminal alterou antes → 409 `TRANSICAO_INVALIDA` (UC09-E1). Publica `item:status` e, em PRONTO, `notificacao:item-pronto`. |

## Garçom (UC10–UC14)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/garcom/painel` | GARCOM | `{ chamados[] (abertos, mais antigo primeiro; cada um com `comandaId`), itensProntos[], mesasAguardandoLimpeza[] }` |
| PATCH | `/chamados/{id}/atender` | GARCOM | Atende chamado comum (UC11). Se não restar chamado aberto na comanda, a mesa volta para Ocupada (RN08). Chamado de FECHAMENTO → 422 (é atendido no UC13). |
| PATCH | `/itens/{id}/entregar` | GARCOM | PRONTO → ENTREGUE (UC12), registra `entreguePorId` e publica `item:status` |
| GET | `/garcom/mesas/{token}/conta` | GARCOM | `ContaDTO` após ler o QR Code (UC13 passo 4). Mesa inexistente/inativa → 404 `MESA_NAO_ENCONTRADA`; sem conta aberta → 404 `CONTA_NAO_ENCONTRADA`. |
| GET | `/garcom/comandas/{id}/conta` | GARCOM | `ContaDTO` pela comanda do chamado, quando o QR Code não lê (UC13-A1). Comanda já encerrada → 409 `CONTA_JA_ENCERRADA`. |
| POST | `/comandas/encerrar` | GARCOM | `{ tokenMesa \| comandaId, formaPagamento }` (exatamente um dos dois; `comandaId` é o fallback do UC13-A1). Com comanda e mesa travadas: exige todos os itens Entregues/Cancelados (senão 422 `ITENS_PENDENTES` com `campos: { "itens.{id}": "2× Suco: Pronto" }`), congela `totalCentavos`, grava forma de pagamento e garçom, atende os chamados abertos da comanda, mesa → Aguardando limpeza. → `{ comandaId, mesaNumero, formaPagamento, totalCentavos, encerradaEm }`. Publica `chamado:atendido`, `mesa:status` e `comanda:encerrada`. Já encerrada (ex.: dois garçons ao mesmo tempo) → 409 `CONTA_JA_ENCERRADA`. (UC13) · RN09, RN10 |
| PATCH | `/itens/{id}/cancelar` | GARCOM | Cancela item ainda RECEBIDO para poder encerrar a conta (UC13-E1) → `ItemPreparoDTO`. Fora de Recebido → 409 `TRANSICAO_INVALIDA` (RN05). Publica `item:status`. |
| PATCH | `/mesas/{id}/liberar` | GARCOM | AGUARDANDO_LIMPEZA → LIVRE, ou RESERVADA se houver reserva ativa de 30 min antes a 15 min depois do horário (UC14-A1, RN12) → `MesaResumoDTO`. Outro status (ou outro garçom liberou antes) → 409 `TRANSICAO_INVALIDA`. Publica `mesa:status`. · RN10, RN12 |

## Recepção (UC15, UC16)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/mesas?status=&capacidadeMin=` | RECEPCAO, GARCOM, ADMIN | Mapa de mesas ativas: `[{ id, numero, capacidade, status }]` (sem token) |
| GET | `/reservas?data=AAAA-MM-DD` | RECEPCAO, ADMIN | Reservas do dia no fuso `FUSO_HORARIO` (padrão America/Sao_Paulo; sem `data`, hoje), de todos os status, por horário → `ReservaDTO[]` |
| POST | `/reservas` | RECEPCAO | `{ mesaId, nomeCliente, telefone, dataHora (ISO com fuso), pessoas }` → 201. Telefone guardado só com dígitos (10–11). Horário passado → 422 `HORARIO_INVALIDO`; mesa inexistente/inativa → 422 `MESA_NAO_ENCONTRADA`; pessoas acima da capacidade → 422 `CAPACIDADE_INSUFICIENTE`; outra reserva ativa da mesma mesa a menos de 2 h → 409 `MESA_JA_RESERVADA` (decisão da Fase 8: a especificação não define a duração de uma reserva). Criada em transação com a mesa travada. Se o horário já está na janela do RN12, a mesa Livre passa a Reservada. |
| PATCH | `/reservas/{id}/cancelar` | RECEPCAO | ATIVA → CANCELADA; a mesa Reservada volta a Livre se nenhuma outra reserva a segura. Não ativa → 409 `RESERVA_NAO_ATIVA`; inexistente → 404 `RESERVA_NAO_ENCONTRADA`. |

Rotina do RN12 (`apps/api/src/jobs/reservas.ts`, a cada minuto): mesa Livre com reserva ativa entre 30 min antes e 15 min depois do horário → Reservada; reserva sem o cliente após 15 min → EXPIRADA e a mesa volta a Livre. Publica `mesa:status`.

## Administração (UC17–UC19)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| CRUD | `/admin/categorias` | ADMIN | UC17 · `GET`, `POST`, `PATCH /{id}`, `DELETE /{id}` (só categoria sem produtos). Lista traz `totalProdutos`. |
| CRUD | `/admin/produtos` (com ingredientes e adicionais aninhados) | ADMIN | UC17 · RF26–RF28 · `GET ?categoriaId=`, `GET /{id}`, `POST`, `PATCH /{id}`, `DELETE /{id}` (só produto nunca pedido; senão, marcar indisponível). No `PATCH`, `ingredientes`/`adicionais` substituem a lista: itens com `id` são mantidos (mesmo id), sem `id` são criados, ausentes são removidos. |
| PATCH | `/admin/produtos/{id}/disponibilidade` | ADMIN | `{ disponivel }` |
| CRUD | `/admin/mesas` | ADMIN | UC18 · `GET`, `GET /{id}`, `POST { numero, capacidade }`, `PATCH /{id}` (inclui `ativa`), `DELETE /{id}` = **desativa** (só mesa LIVRE). A resposta traz `urlAcesso`. |
| GET | `/admin/mesas/{id}/qrcode?formato=png\|svg` | ADMIN | QR Code apontando para `${WEB_URL}/mesa/{token}` |
| POST | `/admin/mesas/{id}/qrcode/regenerar` | ADMIN | Gera novo token (RN01) |
| CRUD | `/admin/usuarios` | ADMIN | UC19 · `GET /`, `GET /{id}`, `POST /`, `PATCH /{id}` (parcial; senha opcional), `DELETE /{id}` = **desativa** (exclusão lógica, preserva o histórico). O admin não pode se desativar nem remover o próprio perfil ADMIN. |

## Códigos de erro de domínio

| HTTP | código | Quando |
|---|---|---|
| 404 | `MESA_NAO_ENCONTRADA` | Token inválido (UC01-E1) |
| 409 | `MESA_EM_LIMPEZA` | Acesso a mesa aguardando limpeza (RN03) |
| 409 | `MESA_RESERVADA` | Mesa reservada: nome não informado ou não confere (UC01-A2) |
| 409 | `PEDIDO_NAO_PERMITIDO` | Sem comanda aberta, ou comanda em fechamento/encerrada (RN04) |
| 422 | `ITEM_INDISPONIVEL` | Produto indisponível ou excluído (UC04-E2). `campos` aponta cada item pela posição: `{ "itens.2.produtoId": "Pudim está indisponível no momento." }` |
| 409 | `TRANSICAO_INVALIDA` | Status fora de ordem (RN06) / cancelamento após preparo (RN05) |
| 422 | `ITENS_PENDENTES` | Encerrar conta com itens não entregues (RN09). `campos` lista cada item pendente: `{ "itens.{id}": "1× Risoto: Em preparo" }` |
| 401 / 403 | `NAO_AUTENTICADO` / `SEM_PERMISSAO` | JWT ausente, inválido, expirado ou de usuário desativado / perfil incorreto |
| 400 | `DADOS_INVALIDOS` | Corpo fora do schema Zod (com `campos`) |
| 400 | `JSON_INVALIDO` | Corpo não é JSON válido |
| 401 | `CREDENCIAIS_INVALIDAS` | Login com e-mail/senha errados ou usuário inativo (UC20) |
| 404 | `ROTA_NAO_ENCONTRADA` / `USUARIO_NAO_ENCONTRADO` | Rota inexistente / usuário inexistente |
| 409 | `EMAIL_EM_USO` | E-mail já cadastrado (UC19) |
| 422 | `OPERACAO_NAO_PERMITIDA` | Admin tentando se desativar ou remover o próprio perfil ADMIN (UC19) |
| 404 / 422 | `CATEGORIA_NAO_ENCONTRADA` | Categoria da URL inexistente (404) / categoria informada no corpo inexistente (422) |
| 409 | `CATEGORIA_COM_PRODUTOS` | Excluir categoria que ainda tem produtos |
| 404 | `PRODUTO_NAO_ENCONTRADO` | Produto inexistente |
| 409 | `PRODUTO_COM_PEDIDOS` | Excluir produto que já foi pedido (use a indisponibilidade, RF28) |
| 422 | `PERSONALIZACAO_INVALIDA` | Ingrediente/adicional com `id` de outro produto (admin) ou personalização inválida no pedido: ingrediente não removível/inexistente, adicional de outro produto |
| 409 | `NUMERO_MESA_EM_USO` | Número de mesa repetido |
| 409 | `MESA_EM_USO` | Desativar mesa que não está LIVRE |
| 409 | `MESA_EM_LIMPEZA` | Também em `GET /mesas/{token}/cardapio` (RN03) |
| 404 | `ITEM_NAO_ENCONTRADO` | Item inexistente ou de outra mesa |
| 409 | `CHAMADO_NAO_PERMITIDO` | Chamar garçom sem comanda aberta |
| 404 | `CHAMADO_NAO_ENCONTRADO` | Chamado inexistente |
| 409 | `CHAMADO_JA_ATENDIDO` | Chamado já atendido (inclusive por outro garçom ao mesmo tempo) |
| 422 | `CHAMADO_DE_FECHAMENTO` | `/atender` em chamado de fechamento (é atendido ao encerrar a conta) |
| 409 | `TRANSICAO_INVALIDA` (mesa) | Mudança de status da mesa fora do diagrama de estados (`assertTransicaoMesa`) |
| 404 | `CONTA_NAO_ENCONTRADA` | Mesa sem comanda aberta (conta, fechamento, encerramento pelo QR Code) ou comanda inexistente |
| 422 | `CONTA_VAZIA` | Pedir a conta sem nenhum item (UC08, pré-condição) |
| 409 | `CONTA_JA_ENCERRADA` | Encerrar ou consultar pela comanda uma conta já encerrada |
| 500 | `ERRO_INTERNO` | Erro inesperado |
