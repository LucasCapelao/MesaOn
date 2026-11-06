// Dados de exemplo (docs/04-modelo-de-dados.md, seção 5). Apenas para desenvolvimento.
// Idempotente: usuários e mesas são criados por upsert; o cardápio só é criado se estiver vazio.
import bcrypt from 'bcryptjs';
import { Perfil, SetorPreparo } from '@mesaon/shared';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

const SENHA_PADRAO = '123456';

const usuarios = [
  { nome: 'Ana Administradora', email: 'admin@mesaon.local', perfil: Perfil.ADMIN },
  { nome: 'Gabriel Garçom', email: 'garcom@mesaon.local', perfil: Perfil.GARCOM },
  { nome: 'Carla Cozinha', email: 'cozinha@mesaon.local', perfil: Perfil.COZINHA },
  { nome: 'Bruno Bar', email: 'bar@mesaon.local', perfil: Perfil.BAR },
  { nome: 'Rita Recepção', email: 'recepcao@mesaon.local', perfil: Perfil.RECEPCAO },
];

// 10 mesas: 1–4 com 2 lugares, 5–8 com 4 lugares, 9–10 com 6 lugares.
const mesas = Array.from({ length: 10 }, (_, i) => {
  const numero = i + 1;
  return { numero, capacidade: numero <= 4 ? 2 : numero <= 8 ? 4 : 6 };
});

interface ProdutoSeed {
  nome: string;
  descricao: string;
  precoCentavos: number;
  ingredientes?: string[];
  adicionais?: { nome: string; precoCentavos: number }[];
}

const cardapio: { nome: string; setor: SetorPreparo; produtos: ProdutoSeed[] }[] = [
  {
    nome: 'Entradas',
    setor: SetorPreparo.COZINHA,
    produtos: [
      {
        nome: 'Bruschetta',
        descricao: 'Pão italiano tostado com tomate, manjericão e azeite.',
        precoCentavos: 2490,
        ingredientes: ['Tomate', 'Manjericão', 'Alho'],
        adicionais: [{ nome: 'Parmesão ralado', precoCentavos: 400 }],
      },
      {
        nome: 'Batata frita',
        descricao: 'Porção de batatas crocantes.',
        precoCentavos: 2990,
        adicionais: [
          { nome: 'Cheddar', precoCentavos: 600 },
          { nome: 'Bacon', precoCentavos: 700 },
        ],
      },
      {
        nome: 'Bolinho de bacalhau',
        descricao: '8 unidades.',
        precoCentavos: 3490,
      },
    ],
  },
  {
    nome: 'Pratos',
    setor: SetorPreparo.COZINHA,
    produtos: [
      {
        nome: 'Hambúrguer artesanal',
        descricao: 'Blend da casa 180 g no pão brioche.',
        precoCentavos: 4290,
        ingredientes: ['Alface', 'Tomate', 'Cebola roxa', 'Picles'],
        adicionais: [
          { nome: 'Bacon', precoCentavos: 700 },
          { nome: 'Queijo extra', precoCentavos: 500 },
          { nome: 'Ovo', precoCentavos: 400 },
        ],
      },
      {
        nome: 'Filé à parmegiana',
        descricao: 'Acompanha arroz e fritas.',
        precoCentavos: 6890,
      },
      {
        nome: 'Risoto de cogumelos',
        descricao: 'Arroz arbóreo com mix de cogumelos frescos.',
        precoCentavos: 5890,
        ingredientes: ['Salsinha', 'Parmesão'],
      },
      {
        nome: 'Picanha na chapa',
        descricao: '400 g, serve duas pessoas.',
        precoCentavos: 8990,
        ingredientes: ['Farofa', 'Vinagrete'],
      },
    ],
  },
  {
    nome: 'Sobremesas',
    setor: SetorPreparo.COZINHA,
    produtos: [
      {
        nome: 'Petit gâteau',
        descricao: 'Bolo de chocolate com recheio cremoso e sorvete de creme.',
        precoCentavos: 2890,
        adicionais: [{ nome: 'Bola extra de sorvete', precoCentavos: 600 }],
      },
      { nome: 'Pudim de leite', descricao: 'Receita da casa.', precoCentavos: 1690 },
      {
        nome: 'Brownie com sorvete',
        descricao: 'Brownie de chocolate meio amargo.',
        precoCentavos: 2490,
      },
    ],
  },
  {
    nome: 'Bebidas',
    setor: SetorPreparo.BAR,
    produtos: [
      { nome: 'Refrigerante lata', descricao: '350 ml.', precoCentavos: 790 },
      {
        nome: 'Suco natural',
        descricao: 'Laranja, limão ou abacaxi. 500 ml.',
        precoCentavos: 1190,
        ingredientes: ['Açúcar', 'Gelo'],
      },
      {
        nome: 'Caipirinha',
        descricao: 'Limão, cachaça, açúcar e gelo.',
        precoCentavos: 2290,
        ingredientes: ['Açúcar'],
        adicionais: [{ nome: 'Dose extra', precoCentavos: 900 }],
      },
      { nome: 'Cerveja long neck', descricao: '355 ml.', precoCentavos: 1490 },
    ],
  },
];

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed é apenas para desenvolvimento.');
  }

  const senhaHash = await bcrypt.hash(SENHA_PADRAO, 10);
  for (const usuario of usuarios) {
    await prisma.usuario.upsert({
      where: { email: usuario.email },
      update: {},
      create: { ...usuario, senhaHash },
    });
  }

  for (const mesa of mesas) {
    await prisma.mesa.upsert({ where: { numero: mesa.numero }, update: {}, create: mesa });
  }

  if ((await prisma.categoria.count()) === 0) {
    for (const [ordem, categoria] of cardapio.entries()) {
      await prisma.categoria.create({
        data: {
          nome: categoria.nome,
          ordem,
          produtos: {
            create: categoria.produtos.map((produto) => ({
              nome: produto.nome,
              descricao: produto.descricao,
              precoCentavos: produto.precoCentavos,
              setorPreparo: categoria.setor,
              ingredientes: { create: (produto.ingredientes ?? []).map((nome) => ({ nome })) },
              adicionais: { create: produto.adicionais ?? [] },
            })),
          },
        },
      });
    }
  }

  const [nUsuarios, nMesas, nCategorias, nProdutos] = await Promise.all([
    prisma.usuario.count(),
    prisma.mesa.count(),
    prisma.categoria.count(),
    prisma.produto.count(),
  ]);
  console.log(
    `Seed concluído: ${nUsuarios} usuários, ${nMesas} mesas, ${nCategorias} categorias, ${nProdutos} produtos.`,
  );
  console.log(`Login: <perfil>@mesaon.local / senha ${SENHA_PADRAO}`);
}

main()
  .catch((erro: unknown) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
