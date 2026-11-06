import { afterEach, describe, expect, it, vi } from 'vitest';
import { iniciarRotinaReservas } from './reservas';

afterEach(() => vi.useRealTimers());

const logMudo = () => ({ info: vi.fn(), error: vi.fn() });

describe('iniciarRotinaReservas (RN12)', () => {
  it('roda ao iniciar e a cada intervalo, até ser parada', async () => {
    vi.useFakeTimers();
    const processarJanelas = vi.fn().mockResolvedValue({ expiradas: 1, mesasAlteradas: 1 });
    const log = logMudo();

    const parar = iniciarRotinaReservas({ processarJanelas }, { intervaloMs: 1000, log });
    await vi.advanceTimersByTimeAsync(2500);
    parar();
    await vi.advanceTimersByTimeAsync(5000);

    expect(processarJanelas).toHaveBeenCalledTimes(3);
    expect(log.info).toHaveBeenCalledWith(
      '[reservas] 1 reserva(s) expirada(s), 1 mesa(s) atualizada(s)',
    );
  });

  it('uma falha é registrada e não derruba a rotina; execuções não se sobrepõem', async () => {
    vi.useFakeTimers();
    let terminar: () => void = () => {};
    const processarJanelas = vi
      .fn()
      .mockRejectedValueOnce(new Error('banco fora'))
      .mockImplementationOnce(
        () => new Promise((ok) => (terminar = () => ok({ expiradas: 0, mesasAlteradas: 0 }))),
      )
      .mockResolvedValue({ expiradas: 0, mesasAlteradas: 0 });
    const log = logMudo();

    const parar = iniciarRotinaReservas({ processarJanelas }, { intervaloMs: 1000, log });
    await vi.advanceTimersByTimeAsync(3500); // 1ª falha; 2ª fica pendurada; 3ª e 4ª são puladas
    expect(log.error).toHaveBeenCalledTimes(1);
    expect(processarJanelas).toHaveBeenCalledTimes(2);

    terminar();
    await vi.advanceTimersByTimeAsync(1000);
    expect(processarJanelas).toHaveBeenCalledTimes(3);
    parar();
  });
});
