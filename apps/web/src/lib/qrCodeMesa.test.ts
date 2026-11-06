import { describe, expect, it } from 'vitest';
import { extrairTokenMesa } from './qrCodeMesa';

const token = '7b0a3c1e-9f2d-4c55-8a10-2f6c1d9e4b77';

describe('extrairTokenMesa (UC13 passo 3)', () => {
  it.each([
    [`http://localhost:5173/mesa/${token}`, token],
    [`https://mesaon.app/mesa/${token}/`, token],
    [`https://mesaon.app/mesa/${token}?origem=qr`, token],
    [`  ${token}  `, token],
  ])('%s → token', (texto, esperado) => {
    expect(extrairTokenMesa(texto)).toBe(esperado);
  });

  it.each(['https://exemplo.com/cardapio', 'Wi-Fi: senha 123', '', 'abc'])(
    'recusa "%s"',
    (texto) => {
      expect(extrairTokenMesa(texto)).toBeNull();
    },
  );
});
