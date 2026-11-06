// Gera packages/shared/src/enums.ts a partir dos enums do schema Prisma (fonte única da verdade).
// Executado por `npm run db:generate`, depois do `prisma generate`.
import { writeFileSync } from 'node:fs';
import * as enumsPrisma from '../src/generated/prisma/enums';

const destino = new URL('../../../packages/shared/src/enums.ts', import.meta.url);

const blocos = Object.entries(enumsPrisma).map(([nome, valores]) => {
  const linhas = Object.keys(valores).map((valor) => `  ${valor}: '${valor}',`);
  return [
    `export const ${nome} = {`,
    ...linhas,
    '} as const;',
    `export type ${nome} = (typeof ${nome})[keyof typeof ${nome}];`,
  ].join('\n');
});

const conteudo = [
  '// ARQUIVO GERADO por apps/api/prisma/gerar-enums.ts a partir de apps/api/prisma/schema.prisma.',
  '// Não edite à mão: altere o schema e rode `npm run db:generate`.',
  '',
  blocos.join('\n\n'),
  '',
].join('\n');

writeFileSync(destino, conteudo);
console.log(`Enums gerados em ${destino.pathname}`);
