# MesaOn — Casos de Uso

## 1. Lista de casos de uso e rastreabilidade

| UC | Nome | Ator principal | Requisitos |
|---|---|---|---|
| UC01 | Acessar mesa via QR Code | Cliente | RF01 · RN01, RN02, RN03 |
| UC02 | Consultar cardápio | Cliente | RF02 |
| UC03 | Personalizar item *(estende UC04)* | Cliente | RF03, RF04 |
| UC04 | Realizar pedido | Cliente | RF05, RF06 · RN04, RN07 |
| UC05 | Acompanhar pedido | Cliente | RF07, RF08 · RN05 |
| UC06 | Chamar garçom | Cliente | RF09 · RN08 |
| UC07 | Consultar conta | Cliente | RF10 · RN11 |
| UC08 | Solicitar fechamento de conta *(inclui UC07)* | Cliente | RF11 · RN04, RN08 |
| UC09 | Gerenciar fila de preparo | Preparador (Cozinha/Bar) | RF12–RF15 · RN06, RN07 |
| UC10 | Receber notificações | Garçom | RF16 |
| UC11 | Atender chamado | Garçom | RF17, RF18 · RN08 |
| UC12 | Confirmar entrega | Garçom | RF19 · RN06 |
| UC13 | Encerrar conta | Garçom | RF20 · RN09, RN10 |
| UC14 | Liberar mesa | Garçom | RF21 · RN10 |
| UC15 | Visualizar mapa de mesas | Recepcionista, Garçom | RF22, RF23 |
| UC16 | Reservar mesa | Recepcionista | RF24, RF25 · RN12 |
| UC17 | Manter cardápio | Administrador | RF26–RF28 |
| UC18 | Manter mesas e QR Codes | Administrador | RF29 · RN01 |
| UC19 | Manter usuários | Administrador | RF30 |
| UC20 | Autenticar-se | Funcionário | RF31 |

**Relacionamentos:** UC03 `«extend»` UC04 (ponto de extensão: *personalização do item*) · UC08 `«include»` UC07 · Garçom, Recepcionista, Preparador e Administrador especializam o ator abstrato **Funcionário**, que se associa a UC20.

---

## 2. Especificações

### UC01 — Acessar mesa via QR Code

| Campo | Descrição |
|---|---|
| **Ator principal** | Cliente |
| **Objetivo** | Abrir (ou retomar) a comanda da mesa para consultar o cardápio e fazer pedidos. |
| **Pré-condições** | A mesa está cadastrada e possui QR Code impresso (UC18). |
| **Pós-condições** | Existe uma comanda **Aberta** vinculada à mesa; a mesa está **Ocupada**; o cliente vê o cardápio. |
| **Requisitos** | RF01 · RN01, RN02, RN03 |

**Fluxo principal**
1. O cliente lê o QR Code da mesa com a câmera do celular.
2. O navegador abre `/mesa/{token}`.
3. O sistema valida o token e identifica a mesa.
4. O sistema verifica que a mesa está **Livre**.
5. O sistema abre uma nova comanda e altera a mesa para **Ocupada**, notificando a recepção em tempo real.
6. O sistema exibe o número da mesa e o cardápio (UC02).

**Fluxos alternativos**
- **A1 — Mesa já ocupada (passo 4):** já existe comanda aberta; o sistema vincula o acesso a ela (outro cliente da mesma mesa) e segue para o passo 6.
- **A2 — Mesa reservada (passo 4):** o sistema solicita o nome da reserva; se confere, segue para o passo 5. Se não confere, informa que a mesa está reservada e orienta procurar a recepção.

**Fluxos de exceção**
- **E1 — Token inválido (passo 3):** o sistema exibe "QR Code inválido. Chame um atendente." e encerra o caso de uso.
- **E2 — Mesa aguardando limpeza (passo 4):** o sistema informa que a mesa está sendo preparada e encerra o caso de uso (RN03).

---

### UC04 — Realizar pedido

| Campo | Descrição |
|---|---|
| **Ator principal** | Cliente |
| **Atores secundários** | Preparador (recebe o pedido no painel) |
| **Objetivo** | Enviar um ou mais itens do cardápio para preparo. |
| **Pré-condições** | Comanda da mesa **Aberta** (UC01). |
| **Pós-condições** | Pedido registrado com itens no status **Recebido**; itens exibidos na fila do setor correspondente (Cozinha/Bar). |
| **Pontos de extensão** | *Personalização do item* (passo 3) → UC03 |
| **Requisitos** | RF05, RF06 · RN04, RN07 |

**Fluxo principal**
1. O cliente seleciona um item no cardápio.
2. O sistema exibe os detalhes do item (foto, descrição, preço, ingredientes).
3. O cliente informa a quantidade e adiciona o item ao carrinho. **[Ponto de extensão: personalização do item]**
4. O sistema atualiza o carrinho e o subtotal.
5. O cliente repete os passos 1–4 enquanto desejar.
6. O cliente abre o carrinho e confirma o pedido.
7. O sistema valida se a comanda aceita pedidos e se todos os itens estão disponíveis.
8. O sistema registra o pedido com os preços vigentes e os itens no status **Recebido**.
9. O sistema envia cada item para a fila da Cozinha ou do Bar, conforme o setor de preparo (RN07).
10. O sistema exibe o pedido confirmado com o status de cada item (UC05).

**Fluxos alternativos**
- **A1 — Alterar carrinho (passo 6):** o cliente altera a quantidade ou remove um item; o sistema recalcula o subtotal e volta ao passo 6.

**Fluxos de exceção**
- **E1 — Fechamento já solicitado (passo 7):** o sistema informa que a conta está em fechamento e não registra o pedido (RN04).
- **E2 — Item indisponível (passo 7):** o sistema indica o item indisponível, remove-o do carrinho e volta ao passo 6.
- **E3 — Falha de conexão (passo 8):** o sistema mantém o carrinho, exibe "Não foi possível enviar. Tentar novamente" e volta ao passo 6.

> **UC03 — Personalizar item (extensão):** no ponto de extensão, se o cliente tocar em "Personalizar", o sistema lista os ingredientes removíveis e os adicionais com preço; o cliente marca as opções e digita uma observação opcional; o sistema recalcula o preço do item e retorna ao passo 3.

---

### UC08 — Solicitar fechamento de conta

| Campo | Descrição |
|---|---|
| **Ator principal** | Cliente |
| **Atores secundários** | Garçom (notificado) |
| **Objetivo** | Pedir a conta para pagar ao garçom. |
| **Pré-condições** | Comanda **Aberta** com pelo menos um item. |
| **Pós-condições** | Comanda em **Fechamento solicitado**; chamado do tipo FECHAMENTO aberto; mesa em **Aguardando atendimento**; garçom notificado. |
| **Requisitos** | RF11 · RN04, RN08 |

**Fluxo principal**
1. O cliente toca em "Fechar conta".
2. O sistema exibe a conta da mesa (**inclui UC07**): itens, subtotal, taxa de serviço e total.
3. O cliente confirma a solicitação.
4. O sistema altera a comanda para **Fechamento solicitado**, abre um chamado do tipo FECHAMENTO e altera a mesa para **Aguardando atendimento**.
5. O sistema notifica os garçons em tempo real (UC10) e atualiza o mapa de mesas.
6. O sistema exibe ao cliente "Garçom a caminho" e o total a pagar.

**Fluxos alternativos**
- **A1 — Desistência (passo 3):** o cliente cancela; o sistema volta ao cardápio sem alterações.

**Fluxos de exceção**
- **E1 — Itens ainda em preparo (passo 2):** o sistema avisa que há itens não entregues e pede confirmação. Se o cliente confirmar, segue o passo 4 (o garçom tratará os itens antes de encerrar).

---

### UC09 — Gerenciar fila de preparo

| Campo | Descrição |
|---|---|
| **Ator principal** | Preparador (Cozinha ou Bar) |
| **Atores secundários** | Cliente e Garçom (recebem atualização) |
| **Objetivo** | Visualizar os itens a preparar e informar o andamento. |
| **Pré-condições** | Preparador autenticado (UC20) com perfil Cozinha ou Bar. |
| **Pós-condições** | Status dos itens atualizado e propagado em tempo real. |
| **Requisitos** | RF12–RF15 · RN06, RN07 |

**Fluxo principal**
1. O preparador abre o painel de preparo.
2. O sistema exibe a aba do setor do usuário (Cozinha ou Bar), com os itens em colunas **Recebido**, **Em preparo** e **Pronto**, ordenados por horário.
3. Ao chegar um novo pedido, o sistema insere o item na coluna Recebido com alerta sonoro.
4. O preparador toca em "Iniciar preparo" em um item.
5. O sistema valida a transição, altera o item para **Em preparo** e atualiza a tela do cliente.
6. Ao terminar, o preparador toca em "Pronto".
7. O sistema altera o item para **Pronto**, atualiza a tela do cliente e notifica os garçons (UC10).

**Fluxos alternativos**
- **A1 — Alternar aba (passo 2):** o preparador alterna entre as abas Cozinha e Bar para consulta.
- **A2 — Item atrasado (passo 2):** se o tempo decorrido ultrapassa o limite configurado, o sistema destaca o item em vermelho (RF15).

**Fluxos de exceção**
- **E1 — Transição inválida (passos 5/7):** o item foi cancelado ou já alterado em outro terminal; o sistema exibe aviso e recarrega a fila.

---

### UC13 — Encerrar conta

| Campo | Descrição |
|---|---|
| **Ator principal** | Garçom |
| **Objetivo** | Registrar no sistema que a conta foi paga e encerrar a comanda. |
| **Pré-condições** | Garçom autenticado (UC20); comanda em **Fechamento solicitado** (ou Aberta); cobrança feita manualmente na mesa. |
| **Pós-condições** | Comanda **Encerrada**; chamado de fechamento atendido; mesa em **Aguardando limpeza**; sessão do cliente finalizada. |
| **Requisitos** | RF20 · RN09, RN10 |

**Fluxo principal**
1. O garçom recebe a notificação de fechamento (UC10) e vai até a mesa.
2. O garçom cobra a conta manualmente (fora do sistema).
3. O garçom toca em "Encerrar conta" no app e lê o QR Code da mesa.
4. O sistema identifica a mesa e exibe o resumo da conta.
5. O garçom informa a forma de pagamento recebida (dinheiro, cartão ou Pix) e confirma.
6. O sistema verifica que todos os itens estão Entregues ou Cancelados (RN09).
7. O sistema encerra a comanda, marca o chamado como atendido e altera a mesa para **Aguardando limpeza**.
8. O sistema finaliza a sessão no celular do cliente e atualiza o mapa de mesas.

**Fluxos alternativos**
- **A1 — Selecionar mesa pela lista (passo 3):** se a leitura do QR Code falhar, o garçom seleciona a mesa na lista de chamados.

**Fluxos de exceção**
- **E1 — Itens pendentes (passo 6):** o sistema lista os itens não entregues; o garçom confirma a entrega (UC12) ou cancela o item e volta ao passo 5.
- **E2 — QR Code de outra mesa (passo 4):** o sistema alerta que a mesa lida não corresponde ao chamado selecionado e pede confirmação.

---

### UC14 — Liberar mesa

| Campo | Descrição |
|---|---|
| **Ator principal** | Garçom |
| **Objetivo** | Informar que a mesa foi limpa e está disponível. |
| **Pré-condições** | Mesa em **Aguardando limpeza**. |
| **Pós-condições** | Mesa **Livre** (ou **Reservada**, se houver reserva próxima — RN12) e visível como disponível para a recepção. |
| **Requisitos** | RF21 · RN10, RN12 |

**Fluxo principal**
1. O garçom abre a lista de mesas aguardando limpeza.
2. O garçom seleciona a mesa e toca em "Mesa limpa".
3. O sistema altera a mesa para **Livre**.
4. O sistema atualiza o mapa de mesas da recepção em tempo real.

**Fluxos alternativos**
- **A1 — Reserva próxima (passo 3):** se houver reserva para os próximos 30 minutos, o sistema altera a mesa para **Reservada**.
