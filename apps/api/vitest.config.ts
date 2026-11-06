import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // RNF13: regras de negócio ficam nos services; a meta é 60% de cobertura neles.
    coverage: {
      include: ['src/modules/**/*.service.ts'],
      thresholds: { lines: 60, statements: 60, functions: 60, branches: 60 },
    },
  },
});
