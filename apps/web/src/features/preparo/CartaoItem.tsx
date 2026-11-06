import { StatusItem, type ItemPreparoDTO } from '@mesaon/shared';
import { minutosDesde } from './useAgora';

const ACAO: Partial<Record<StatusItem, { rotulo: string; proximo: 'EM_PREPARO' | 'PRONTO' }>> = {
  RECEBIDO: { rotulo: 'Iniciar preparo', proximo: 'EM_PREPARO' },
  EM_PREPARO: { rotulo: 'Pronto', proximo: 'PRONTO' },
};

interface Props {
  item: ItemPreparoDTO;
  agora: number;
  limiteAtrasoMinutos: number;
  /** false na aba de consulta (outro setor) e para o administrador. */
  podeAlterar: boolean;
  ocupado: boolean;
  aoAvancar(proximo: 'EM_PREPARO' | 'PRONTO'): void;
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// RF13: mesa, horário, tempo decorrido, quantidade, personalizações e observação.
export function CartaoItem({
  item,
  agora,
  limiteAtrasoMinutos,
  podeAlterar,
  ocupado,
  aoAvancar,
}: Props) {
  const minutos = minutosDesde(item.criadoEm, agora);
  const acao = ACAO[item.status];
  // RF15 / UC09-A2: destaca o que ainda não ficou pronto e passou do limite.
  const atrasado = acao !== undefined && minutos > limiteAtrasoMinutos;

  return (
    <article
      aria-label={`Mesa ${item.mesaNumero}: ${item.quantidade}× ${item.nomeProduto}${atrasado ? ', atrasado' : ''}`}
      className={`flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ${
        atrasado ? 'ring-2 ring-red-500' : 'ring-stone-200'
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <p className="text-2xl font-bold text-stone-900">Mesa {item.mesaNumero}</p>
        <p
          className={`text-right text-sm ${atrasado ? 'font-semibold text-red-700' : 'text-stone-500'}`}
        >
          {hora(item.criadoEm)}
          <br />
          {atrasado ? `Atrasado: ${minutos} min` : `há ${minutos} min`}
        </p>
      </header>

      <p className="text-lg font-semibold text-stone-900">
        {item.quantidade}× {item.nomeProduto}
      </p>

      {(item.removidos.length > 0 || item.adicionais.length > 0) && (
        <ul className="flex flex-col gap-0.5 text-sm text-stone-700">
          {item.removidos.map((r) => (
            <li key={`sem-${r}`}>Sem {r.toLocaleLowerCase('pt-BR')}</li>
          ))}
          {item.adicionais.map((a) => (
            <li key={`com-${a}`}>Com {a.toLocaleLowerCase('pt-BR')}</li>
          ))}
        </ul>
      )}

      {item.observacao && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{item.observacao}</p>
      )}

      {acao && podeAlterar && (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => aoAvancar(acao.proximo)}
          className="rounded-lg bg-amber-700 px-4 py-3 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
        >
          {acao.rotulo}
        </button>
      )}
      {item.status === StatusItem.PRONTO && (
        <p className="text-sm font-medium text-emerald-700">Aguardando o garçom</p>
      )}
    </article>
  );
}
