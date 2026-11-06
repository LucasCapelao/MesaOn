// ARQUIVO GERADO por apps/api/prisma/gerar-enums.ts a partir de apps/api/prisma/schema.prisma.
// Não edite à mão: altere o schema e rode `npm run db:generate`.

export const FormaPagamento = {
  DINHEIRO: 'DINHEIRO',
  CARTAO_CREDITO: 'CARTAO_CREDITO',
  CARTAO_DEBITO: 'CARTAO_DEBITO',
  PIX: 'PIX',
} as const;
export type FormaPagamento = (typeof FormaPagamento)[keyof typeof FormaPagamento];

export const Perfil = {
  ADMIN: 'ADMIN',
  GARCOM: 'GARCOM',
  COZINHA: 'COZINHA',
  BAR: 'BAR',
  RECEPCAO: 'RECEPCAO',
} as const;
export type Perfil = (typeof Perfil)[keyof typeof Perfil];

export const SetorPreparo = {
  COZINHA: 'COZINHA',
  BAR: 'BAR',
} as const;
export type SetorPreparo = (typeof SetorPreparo)[keyof typeof SetorPreparo];

export const StatusChamado = {
  ABERTO: 'ABERTO',
  ATENDIDO: 'ATENDIDO',
} as const;
export type StatusChamado = (typeof StatusChamado)[keyof typeof StatusChamado];

export const StatusComanda = {
  ABERTA: 'ABERTA',
  FECHAMENTO_SOLICITADO: 'FECHAMENTO_SOLICITADO',
  ENCERRADA: 'ENCERRADA',
} as const;
export type StatusComanda = (typeof StatusComanda)[keyof typeof StatusComanda];

export const StatusItem = {
  RECEBIDO: 'RECEBIDO',
  EM_PREPARO: 'EM_PREPARO',
  PRONTO: 'PRONTO',
  ENTREGUE: 'ENTREGUE',
  CANCELADO: 'CANCELADO',
} as const;
export type StatusItem = (typeof StatusItem)[keyof typeof StatusItem];

export const StatusMesa = {
  LIVRE: 'LIVRE',
  RESERVADA: 'RESERVADA',
  OCUPADA: 'OCUPADA',
  AGUARDANDO_ATENDIMENTO: 'AGUARDANDO_ATENDIMENTO',
  AGUARDANDO_LIMPEZA: 'AGUARDANDO_LIMPEZA',
} as const;
export type StatusMesa = (typeof StatusMesa)[keyof typeof StatusMesa];

export const StatusReserva = {
  ATIVA: 'ATIVA',
  CONCLUIDA: 'CONCLUIDA',
  CANCELADA: 'CANCELADA',
  EXPIRADA: 'EXPIRADA',
} as const;
export type StatusReserva = (typeof StatusReserva)[keyof typeof StatusReserva];

export const TipoChamado = {
  CHAMADO: 'CHAMADO',
  FECHAMENTO: 'FECHAMENTO',
} as const;
export type TipoChamado = (typeof TipoChamado)[keyof typeof TipoChamado];
