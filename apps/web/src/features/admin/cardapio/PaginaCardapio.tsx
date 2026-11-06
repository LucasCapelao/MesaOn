import { ROTULO_SETOR, type CategoriaDTO, type ProdutoDTO } from '@mesaon/shared';
import { useState } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { BotaoConfirmar } from '../../../components/BotaoConfirmar';
import { Carregando } from '../../../components/Carregando';
import { mensagemDeErro } from '../../../lib/erros';
import { formatarCentavos } from '../../../lib/moeda';
import {
  useAlterarDisponibilidade,
  useCategorias,
  useExcluirCategoria,
  useExcluirProduto,
  useProdutos,
} from './consultas';
import { FormularioCategoria } from './FormularioCategoria';
import { FormularioProduto } from './FormularioProduto';

type EdicaoCategoria = CategoriaDTO | 'nova' | null;
type EdicaoProduto = ProdutoDTO | 'novo' | null;

// UC17 — Manter cardápio (RF26–RF28)
export function PaginaCardapio() {
  const { data: categorias, isPending, error } = useCategorias();
  const [idSelecionada, setIdSelecionada] = useState<string>();
  const [edicaoCategoria, setEdicaoCategoria] = useState<EdicaoCategoria>(null);
  const [edicaoProduto, setEdicaoProduto] = useState<EdicaoProduto>(null);
  const excluirCategoria = useExcluirCategoria();

  // Sem seleção explícita (ou se a selecionada sumiu), mostra a primeira categoria.
  const selecionada = categorias?.find((c) => c.id === idSelecionada) ?? categorias?.[0];

  if (isPending) return <Carregando />;
  if (error) return <Alerta>{mensagemDeErro(error)}</Alerta>;

  function selecionar(id: string) {
    setIdSelecionada(id);
    setEdicaoProduto(null);
    setEdicaoCategoria(null);
  }

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <aside className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Categorias</h2>
        <nav aria-label="Categorias" className="flex flex-col gap-1">
          {categorias.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => selecionar(c.id)}
              aria-current={c.id === selecionada?.id ? 'true' : undefined}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                c.id === selecionada?.id
                  ? 'bg-amber-100 font-semibold text-amber-900'
                  : 'text-stone-700 hover:bg-stone-200/60'
              }`}
            >
              {c.nome}
              <span className="text-xs text-stone-500">{c.totalProdutos}</span>
            </button>
          ))}
        </nav>
        {edicaoCategoria === 'nova' ? (
          <FormularioCategoria
            proximaOrdem={categorias.length}
            aoConcluir={(salva) => {
              setEdicaoCategoria(null);
              if (salva) selecionar(salva.id);
            }}
          />
        ) : (
          <Botao variante="secundario" onClick={() => setEdicaoCategoria('nova')}>
            + Nova categoria
          </Botao>
        )}
      </aside>

      <section className="flex min-w-0 flex-col gap-4">
        {!selecionada ? (
          <p className="text-stone-600">Cadastre uma categoria para começar o cardápio.</p>
        ) : edicaoCategoria !== null && edicaoCategoria !== 'nova' ? (
          <FormularioCategoria
            categoria={edicaoCategoria}
            proximaOrdem={categorias.length}
            aoConcluir={() => setEdicaoCategoria(null)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-stone-900">{selecionada.nome}</h2>
              <div className="flex gap-2">
                <Botao variante="secundario" onClick={() => setEdicaoCategoria(selecionada)}>
                  Editar categoria
                </Botao>
                <BotaoConfirmar
                  pergunta={`Excluir ${selecionada.nome}?`}
                  textoConfirmar="Excluir"
                  desabilitado={excluirCategoria.isPending}
                  aoConfirmar={() => excluirCategoria.mutate(selecionada.id)}
                >
                  Excluir categoria
                </BotaoConfirmar>
              </div>
            </div>
            {excluirCategoria.error && <Alerta>{mensagemDeErro(excluirCategoria.error)}</Alerta>}

            {edicaoProduto !== null ? (
              <FormularioProduto
                key={edicaoProduto === 'novo' ? 'novo' : edicaoProduto.id}
                produto={edicaoProduto === 'novo' ? undefined : edicaoProduto}
                categorias={categorias}
                categoriaInicial={selecionada.id}
                aoConcluir={() => setEdicaoProduto(null)}
              />
            ) : (
              <ListaProdutos
                categoria={selecionada}
                aoEditar={setEdicaoProduto}
                aoCriar={() => setEdicaoProduto('novo')}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}

function ListaProdutos({
  categoria,
  aoEditar,
  aoCriar,
}: {
  categoria: CategoriaDTO;
  aoEditar(produto: ProdutoDTO): void;
  aoCriar(): void;
}) {
  const { data: produtos, isPending, error } = useProdutos(categoria.id);
  const alterarDisponibilidade = useAlterarDisponibilidade();
  const excluir = useExcluirProduto();
  const erroAcao = alterarDisponibilidade.error ?? excluir.error;

  if (isPending) return <Carregando />;
  if (error) return <Alerta>{mensagemDeErro(error)}</Alerta>;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Botao onClick={aoCriar}>+ Novo produto</Botao>
      </div>
      {erroAcao && <Alerta>{mensagemDeErro(erroAcao)}</Alerta>}
      {produtos.length === 0 && (
        <p className="text-sm text-stone-600">Nenhum produto nesta categoria.</p>
      )}
      <ul className="flex flex-col gap-2">
        {produtos.map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200"
          >
            {p.fotoUrl ? (
              <img src={p.fotoUrl} alt="" className="size-14 rounded-lg object-cover" />
            ) : (
              <div className="size-14 rounded-lg bg-stone-100" aria-hidden />
            )}
            <div className="min-w-40 flex-1">
              <p className={`font-medium ${p.disponivel ? 'text-stone-900' : 'text-stone-400'}`}>
                {p.nome}
                {!p.disponivel && (
                  <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-500">
                    Indisponível
                  </span>
                )}
              </p>
              <p className="text-sm text-stone-600">
                {formatarCentavos(p.precoCentavos)} · {ROTULO_SETOR[p.setorPreparo]}
                {p.ingredientes.length > 0 && ` · ${p.ingredientes.length} ingredientes`}
                {p.adicionais.length > 0 && ` · ${p.adicionais.length} adicionais`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Botao
                variante="secundario"
                disabled={alterarDisponibilidade.isPending}
                onClick={() =>
                  alterarDisponibilidade.mutate({ id: p.id, disponivel: !p.disponivel })
                }
              >
                {p.disponivel ? 'Marcar indisponível' : 'Marcar disponível'}
              </Botao>
              <Botao variante="secundario" onClick={() => aoEditar(p)}>
                Editar
              </Botao>
              <BotaoConfirmar
                pergunta={`Excluir ${p.nome}?`}
                textoConfirmar="Excluir"
                desabilitado={excluir.isPending}
                aoConfirmar={() => excluir.mutate(p.id)}
              >
                Excluir
              </BotaoConfirmar>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
