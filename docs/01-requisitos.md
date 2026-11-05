# MesaOn — Especificação de Requisitos

> Cardápio digital de mesa com painel de preparo (cozinha/bar), app do garçom e mapa de mesas para a recepção.
> Disciplina: Laboratório de Engenharia de Software — Etapa 1.

## 1. Visão geral

O cliente lê o **QR Code exclusivo da mesa** com o próprio celular, consulta o cardápio, personaliza itens e faz o pedido sem chamar o garçom. Os itens são roteados automaticamente para o painel da **Cozinha** ou do **Bar**, que atualizam o status de preparo em tempo real. O **Garçom** usa o celular para receber notificações (prato pronto, chamado, fechamento de conta), entregar pedidos, encerrar a conta (lendo o QR Code da mesa) e liberar a mesa após a limpeza. A **Recepção** acompanha o mapa de mesas e faz reservas simples. O **Administrador** mantém cardápio, mesas e usuários.

**Fora do escopo desta versão:** pagamento integrado (a cobrança é manual, feita pelo garçom), relatórios gerenciais, fila de espera.

## 2. Atores

| Ator | Descrição |
|---|---|
| Cliente | Pessoa sentada à mesa. Não faz login: é identificado pelo token do QR Code da mesa. |
| Funcionário (abstrato) | Generalização dos perfis internos. Todo funcionário se autentica. |
| Preparador (Cozinha / Bar) | Visualiza a fila de preparo do seu setor e atualiza o status dos itens. |
| Garçom | Usa o celular para receber notificações, atender chamados, entregar itens, encerrar contas e liberar mesas. |
| Recepcionista | Visualiza o mapa de mesas e registra reservas. |
| Administrador | Mantém cardápio, mesas/QR Codes e usuários. |

## 3. Requisitos funcionais

Prioridade: **E** = Essencial · **I** = Importante · **D** = Desejável

### 3.1 Cliente (mesa)

| ID | Requisito | Prioridade |
|---|---|---|
| RF01 | O sistema deve permitir ao cliente acessar a comanda da mesa lendo o QR Code exclusivo da mesa, sem necessidade de cadastro ou login. | E |
| RF02 | O sistema deve exibir o cardápio organizado por categorias, com nome, descrição, foto, preço e indicação de disponibilidade de cada item. | E |
| RF03 | O sistema deve permitir remover ingredientes e incluir adicionais em um item, recalculando o preço quando o adicional for pago. | E |
| RF04 | O sistema deve permitir incluir uma observação livre em cada item do pedido. | I |
| RF05 | O sistema deve manter um carrinho em que o cliente inclui, altera a quantidade e remove itens antes de enviar o pedido. | E |
| RF06 | O sistema deve registrar o pedido vinculado à comanda aberta da mesa. | E |
| RF07 | O sistema deve exibir, em tempo real, o status de cada item pedido (Recebido, Em preparo, Pronto, Entregue, Cancelado). | E |
| RF08 | O sistema deve permitir ao cliente cancelar um item enquanto ele estiver com status Recebido. | I |
| RF09 | O sistema deve permitir ao cliente chamar o garçom. | E |
| RF10 | O sistema deve exibir a conta da mesa com os itens consumidos, subtotal, taxa de serviço e total. | E |
| RF11 | O sistema deve permitir ao cliente solicitar o fechamento da conta, notificando o garçom. | E |

### 3.2 Preparo (Cozinha / Bar)

| ID | Requisito | Prioridade |
|---|---|---|
| RF12 | O sistema deve exibir um painel de preparo separado em abas **Cozinha** e **Bar**, com os itens roteados conforme o setor de preparo cadastrado para cada produto. | E |
| RF13 | O sistema deve exibir, em cada item da fila, o número da mesa, horário do pedido, tempo decorrido, quantidade, personalizações e observação. | E |
| RF14 | O sistema deve permitir ao preparador avançar o status do item: Recebido → Em preparo → Pronto. | E |
| RF15 | O sistema deve destacar visualmente os itens com tempo de espera acima de um limite configurável. | D |

### 3.3 Garçom

| ID | Requisito | Prioridade |
|---|---|---|
| RF16 | O sistema deve notificar o garçom, em tempo real e com alerta sonoro/vibração, quando um item ficar pronto, quando uma mesa chamar e quando o fechamento de conta for solicitado. | E |
| RF17 | O sistema deve exibir a lista de chamados pendentes, ordenada pelo tempo de espera. | E |
| RF18 | O sistema deve permitir ao garçom registrar o atendimento de um chamado. | E |
| RF19 | O sistema deve permitir ao garçom confirmar a entrega de itens prontos. | E |
| RF20 | O sistema deve permitir ao garçom encerrar a conta lendo o QR Code da mesa e informando a forma de pagamento recebida (registro informativo). | E |
| RF21 | O sistema deve permitir ao garçom registrar a limpeza da mesa, tornando-a disponível. | E |

### 3.4 Recepção

| ID | Requisito | Prioridade |
|---|---|---|
| RF22 | O sistema deve exibir o mapa de mesas em tempo real, com número, capacidade e status de cada mesa. | E |
| RF23 | O sistema deve permitir filtrar as mesas por status e por capacidade. | I |
| RF24 | O sistema deve permitir registrar uma reserva simples (nome, telefone, data/hora, nº de pessoas e mesa). | D |
| RF25 | O sistema deve permitir cancelar uma reserva. | D |

### 3.5 Administração e acesso

| ID | Requisito | Prioridade |
|---|---|---|
| RF26 | O sistema deve permitir manter (incluir, consultar, alterar, excluir) categorias e itens do cardápio, incluindo o setor de preparo (Cozinha ou Bar). | E |
| RF27 | O sistema deve permitir manter os ingredientes removíveis e os adicionais (com preço) de cada item. | E |
| RF28 | O sistema deve permitir marcar um item como indisponível sem excluí-lo. | I |
| RF29 | O sistema deve permitir manter mesas (número e capacidade) e gerar/imprimir o QR Code de cada mesa. | E |
| RF30 | O sistema deve permitir manter usuários e seus perfis (Administrador, Garçom, Preparador-Cozinha, Preparador-Bar, Recepcionista). | E |
| RF31 | O sistema deve autenticar funcionários por e-mail e senha e restringir as funcionalidades de acordo com o perfil. | E |

## 4. Requisitos não funcionais

| ID | Categoria | Requisito |
|---|---|---|
| RNF01 | Desempenho | Eventos em tempo real (novo pedido, mudança de status, chamados) devem chegar às telas conectadas em até **2 segundos**. |
| RNF02 | Desempenho | As requisições da API devem responder em até **500 ms** (p95) com até 50 mesas simultâneas. |
| RNF03 | Usabilidade | O cliente deve conseguir fazer um pedido sem treinamento, em no máximo **3 telas** (cardápio → item → carrinho). |
| RNF04 | Responsividade | Telas do cliente e do garçom devem ser *mobile-first* (a partir de 360 px). Painel de preparo e recepção devem ser otimizados para tablet/monitor (a partir de 1024 px). |
| RNF05 | Portabilidade | A aplicação deve rodar em navegador (Chrome, Safari e Firefox atuais), sem instalação, como PWA. |
| RNF06 | Segurança | Senhas devem ser armazenadas com hash **bcrypt**; a autenticação de funcionários deve usar **JWT** com expiração. |
| RNF07 | Segurança | A autorização deve ser baseada em perfis (RBAC); cada rota da API valida o perfil exigido. |
| RNF08 | Segurança | O token do QR Code deve ser aleatório e não sequencial (UUID v4), e o cliente só pode acessar a comanda da própria mesa. |
| RNF09 | Confiabilidade | Os clientes WebSocket devem reconectar automaticamente e ressincronizar o estado após queda de conexão. |
| RNF10 | Integridade | Valores monetários devem ser armazenados em centavos (inteiro) e o preço do item deve ser congelado no momento do pedido. |
| RNF11 | Privacidade (LGPD) | Dados pessoais devem se limitar ao necessário (nome e telefone da reserva) e não devem ser exibidos fora do perfil Recepção/Admin. |
| RNF12 | Manutenibilidade | Código em **TypeScript**, arquitetura em camadas (rotas → controllers → services → repositórios), lint e formatação automáticos. |
| RNF13 | Testabilidade | As regras de negócio (services) devem ter testes unitários com cobertura mínima de 60%. |
| RNF14 | Implantação | O ambiente completo (API, web e banco) deve subir com **Docker Compose**. |
| RNF15 | Versionamento | O código deve ser versionado no **GitHub**, com commits no padrão Conventional Commits. |

## 5. Regras de negócio

| ID | Regra |
|---|---|
| RN01 | Cada mesa possui um QR Code único, que aponta para `/mesa/{token}`. O token só muda se o administrador regenerar o QR Code. |
| RN02 | O primeiro acesso via QR Code em uma mesa **Livre** (ou **Reservada**, pelo cliente da reserva) abre automaticamente uma comanda, e a mesa passa a **Ocupada**. |
| RN03 | Mesa em **Aguardando limpeza** não aceita acesso de clientes. |
| RN04 | Após a solicitação de fechamento, a comanda não aceita novos pedidos. |
| RN05 | Um item só pode ser cancelado enquanto estiver com status **Recebido**. |
| RN06 | O status do item segue a ordem Recebido → Em preparo → Pronto → Entregue; não é permitido pular ou voltar etapas. |
| RN07 | Cada item é roteado para a fila da **Cozinha** ou do **Bar** de acordo com o setor de preparo do produto. |
| RN08 | Enquanto houver chamado aberto (chamar garçom ou fechamento), a mesa fica em **Aguardando atendimento**. Atendido um chamado comum, ela volta para **Ocupada**. |
| RN09 | A conta só pode ser encerrada se todos os itens estiverem **Entregues** ou **Cancelados**. |
| RN10 | Ao encerrar a conta, a mesa passa para **Aguardando limpeza**; ao registrar a limpeza, volta para **Livre**. |
| RN11 | A taxa de serviço é de 10% sobre o subtotal (percentual configurável). |
| RN12 | Uma reserva coloca a mesa em **Reservada** 30 minutos antes do horário; se o cliente não comparecer em até 15 minutos após o horário, a reserva expira e a mesa volta para **Livre**. |

## 6. Estados

**Mesa:** Livre · Reservada · Ocupada · Aguardando atendimento · Aguardando limpeza
**Item do pedido:** Recebido · Em preparo · Pronto · Entregue · Cancelado
**Comanda:** Aberta · Fechamento solicitado · Encerrada
**Chamado:** Aberto · Atendido (tipo: CHAMADO ou FECHAMENTO)
