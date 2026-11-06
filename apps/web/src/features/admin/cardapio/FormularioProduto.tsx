import {
  ROTULO_SETOR,
  SetorPreparo,
  atualizarProdutoSchema,
  produtoSchema,
  type CategoriaDTO,
  type ProdutoDTO,
} from '@mesaon/shared';
import { useState, type FormEvent } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { CampoAreaTexto, CampoMarcacao, CampoSelecao, CampoTexto } from '../../../components/Campo';
import { ErroApi } from '../../../lib/api';
import { errosPorCampo, mensagemDeErro } from '../../../lib/erros';
import { centavosParaCampo, lerCentavos } from '../../../lib/moeda';
import { useSalvarProduto } from './consultas';

/** Linha editável: `chave` identifica a linha na tela; `id` só existe para itens já salvos. */
interface LinhaIngrediente {
  chave: string;
  id?: string;
  nome: string;
  removivel: boolean;
}

interface LinhaAdicional {
  chave: string;
  id?: string;
  nome: string;
  preco: string;
}

interface Props {
  produto?: ProdutoDTO;
  categorias: CategoriaDTO[];
  categoriaInicial: string;
  aoConcluir(): void;
}

const novaChave = () => crypto.randomUUID();

// UC17 — formulário de produto (RF26, RF27)
export function FormularioProduto({ produto, categorias, categoriaInicial, aoConcluir }: Props) {
  const [nome, setNome] = useState(produto?.nome ?? '');
  const [descricao, setDescricao] = useState(produto?.descricao ?? '');
  const [fotoUrl, setFotoUrl] = useState(produto?.fotoUrl ?? '');
  const [preco, setPreco] = useState(produto ? centavosParaCampo(produto.precoCentavos) : '');
  const [setor, setSetor] = useState<string>(produto?.setorPreparo ?? SetorPreparo.COZINHA);
  const [categoriaId, setCategoriaId] = useState(produto?.categoriaId ?? categoriaInicial);
  const [disponivel, setDisponivel] = useState(produto?.disponivel ?? true);
  const [ingredientes, setIngredientes] = useState<LinhaIngrediente[]>(
    (produto?.ingredientes ?? []).map((i) => ({ ...i, chave: i.id })),
  );
  const [adicionais, setAdicionais] = useState<LinhaAdicional[]>(
    (produto?.adicionais ?? []).map((a) => ({
      chave: a.id,
      id: a.id,
      nome: a.nome,
      preco: centavosParaCampo(a.precoCentavos),
    })),
  );
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const salvar = useSalvarProduto();

  function alterarIngrediente(chave: string, mudanca: Partial<LinhaIngrediente>) {
    setIngredientes((linhas) => linhas.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));
  }

  function alterarAdicional(chave: string, mudanca: Partial<LinhaAdicional>) {
    setAdicionais((linhas) => linhas.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErroGeral(undefined);

    // Preços digitados em reais → centavos. Erros de formato são mostrados no próprio campo.
    const errosPreco: Record<string, string> = {};
    const precoCentavos = lerCentavos(preco);
    if (precoCentavos === null) errosPreco.precoCentavos = 'Informe o preço, por exemplo 24,90.';
    const adicionaisConvertidos = adicionais.map((a, indice) => {
      const valor = lerCentavos(a.preco);
      if (valor === null) errosPreco[`adicionais.${indice}.precoCentavos`] = 'Preço inválido.';
      return { id: a.id, nome: a.nome, precoCentavos: valor ?? 0 };
    });

    const entrada = {
      nome,
      descricao: descricao.trim() || null,
      fotoUrl: fotoUrl.trim() || null,
      precoCentavos: precoCentavos ?? 0,
      setorPreparo: setor,
      categoriaId,
      disponivel,
      ingredientes: ingredientes.map(({ id, nome: n, removivel }) => ({ id, nome: n, removivel })),
      adicionais: adicionaisConvertidos,
    };

    const validacao = produto
      ? atualizarProdutoSchema.safeParse(entrada)
      : produtoSchema.safeParse(entrada);
    const errosSchema = validacao.success ? {} : errosPorCampo(validacao.error);
    const todosErros = { ...errosSchema, ...errosPreco };
    if (!validacao.success || Object.keys(errosPreco).length > 0) return setErros(todosErros);
    setErros({});

    try {
      await salvar.mutateAsync({ id: produto?.id, dados: validacao.data });
      aoConcluir();
    } catch (erro) {
      if (erro instanceof ErroApi && Object.keys(erro.campos).length > 0) setErros(erro.campos);
      else setErroGeral(mensagemDeErro(erro));
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-5 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-6"
    >
      <h3 className="text-lg font-semibold text-stone-900">
        {produto ? `Editar ${produto.nome}` : 'Novo produto'}
      </h3>
      {erroGeral && <Alerta>{erroGeral}</Alerta>}

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          rotulo="Nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          erro={erros.nome}
        />
        <CampoTexto
          rotulo="Preço (R$)"
          inputMode="decimal"
          placeholder="0,00"
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
          erro={erros.precoCentavos}
        />
        <CampoSelecao
          rotulo="Categoria"
          value={categoriaId}
          onChange={(e) => setCategoriaId(e.target.value)}
          erro={erros.categoriaId}
        >
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </CampoSelecao>
        <CampoSelecao
          rotulo="Setor de preparo"
          value={setor}
          onChange={(e) => setSetor(e.target.value)}
          erro={erros.setorPreparo}
          dica="Define se o item vai para o painel da Cozinha ou do Bar (RN07)."
        >
          {Object.values(SetorPreparo).map((s) => (
            <option key={s} value={s}>
              {ROTULO_SETOR[s]}
            </option>
          ))}
        </CampoSelecao>
        <div className="sm:col-span-2">
          <CampoAreaTexto
            rotulo="Descrição"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            erro={erros.descricao}
          />
        </div>
        <div className="sm:col-span-2">
          <CampoTexto
            rotulo="URL da foto"
            type="url"
            placeholder="https://…"
            value={fotoUrl}
            onChange={(e) => setFotoUrl(e.target.value)}
            erro={erros.fotoUrl}
          />
        </div>
        <CampoMarcacao
          rotulo="Disponível para pedidos"
          checked={disponivel}
          onChange={(e) => setDisponivel(e.target.checked)}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-stone-800">Ingredientes</legend>
        {ingredientes.length === 0 && (
          <p className="text-sm text-stone-500">Nenhum ingrediente cadastrado.</p>
        )}
        {ingredientes.map((linha, indice) => (
          <div key={linha.chave} className="flex flex-wrap items-start gap-3">
            <div className="min-w-40 flex-1">
              <CampoTexto
                rotulo={`Ingrediente ${indice + 1}`}
                value={linha.nome}
                onChange={(e) => alterarIngrediente(linha.chave, { nome: e.target.value })}
                erro={erros[`ingredientes.${indice}.nome`]}
              />
            </div>
            <div className="flex items-center gap-3 pt-8">
              <CampoMarcacao
                rotulo="Removível"
                checked={linha.removivel}
                onChange={(e) => alterarIngrediente(linha.chave, { removivel: e.target.checked })}
              />
              <Botao
                variante="perigo"
                aria-label={`Remover ingrediente ${indice + 1}`}
                onClick={() => setIngredientes((l) => l.filter((x) => x.chave !== linha.chave))}
              >
                Remover
              </Botao>
            </div>
          </div>
        ))}
        <div>
          <Botao
            variante="secundario"
            onClick={() =>
              setIngredientes((l) => [...l, { chave: novaChave(), nome: '', removivel: true }])
            }
          >
            + Ingrediente
          </Botao>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-stone-800">Adicionais pagos</legend>
        {adicionais.length === 0 && (
          <p className="text-sm text-stone-500">Nenhum adicional cadastrado.</p>
        )}
        {adicionais.map((linha, indice) => (
          <div key={linha.chave} className="flex flex-wrap items-start gap-3">
            <div className="min-w-40 flex-1">
              <CampoTexto
                rotulo={`Adicional ${indice + 1}`}
                value={linha.nome}
                onChange={(e) => alterarAdicional(linha.chave, { nome: e.target.value })}
                erro={erros[`adicionais.${indice}.nome`]}
              />
            </div>
            <div className="w-32">
              <CampoTexto
                rotulo="Preço (R$)"
                inputMode="decimal"
                placeholder="0,00"
                value={linha.preco}
                onChange={(e) => alterarAdicional(linha.chave, { preco: e.target.value })}
                erro={erros[`adicionais.${indice}.precoCentavos`]}
              />
            </div>
            <div className="pt-7">
              <Botao
                variante="perigo"
                aria-label={`Remover adicional ${indice + 1}`}
                onClick={() => setAdicionais((l) => l.filter((x) => x.chave !== linha.chave))}
              >
                Remover
              </Botao>
            </div>
          </div>
        ))}
        <div>
          <Botao
            variante="secundario"
            onClick={() =>
              setAdicionais((l) => [...l, { chave: novaChave(), nome: '', preco: '' }])
            }
          >
            + Adicional
          </Botao>
        </div>
      </fieldset>

      <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
        <Botao variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar produto'}
        </Botao>
      </div>
    </form>
  );
}
