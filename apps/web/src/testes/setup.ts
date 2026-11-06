import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { salvarToken } from '../lib/sessao';

afterEach(() => {
  cleanup();
  salvarToken(null);
  vi.unstubAllGlobals();
});
