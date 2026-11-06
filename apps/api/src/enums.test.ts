import * as enumsShared from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import * as enumsPrisma from './generated/prisma/enums';

// Garante que packages/shared/src/enums.ts está em sincronia com o schema Prisma.
describe('enums compartilhados', () => {
  it.each(Object.entries(enumsPrisma))('%s é igual ao do schema Prisma', (nome, valores) => {
    expect(enumsShared).toHaveProperty(nome);
    expect(enumsShared[nome as keyof typeof enumsShared]).toEqual(valores);
  });
});
