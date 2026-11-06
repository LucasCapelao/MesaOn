import type { ReservasService } from '../modules/reservas/reservas.service';

/**
 * Rotina do RN12: roda ao iniciar e a cada `intervaloMs`. Uma execução lenta não se sobrepõe
 * à seguinte. Devolve a função que para a rotina.
 */
interface Log {
  info(mensagem: string): void;
  error(mensagem: string, erro: unknown): void;
}

export function iniciarRotinaReservas(
  service: Pick<ReservasService, 'processarJanelas'>,
  { intervaloMs = 60_000, log = console as Log }: { intervaloMs?: number; log?: Log } = {},
) {
  let rodando = false;

  async function executar() {
    if (rodando) return;
    rodando = true;
    try {
      const { expiradas, mesasAlteradas } = await service.processarJanelas();
      if (expiradas || mesasAlteradas) {
        log.info(
          `[reservas] ${expiradas} reserva(s) expirada(s), ${mesasAlteradas} mesa(s) atualizada(s)`,
        );
      }
    } catch (erro) {
      log.error('[reservas] falha na rotina de reservas (RN12)', erro);
    } finally {
      rodando = false;
    }
  }

  void executar();
  const timer = setInterval(() => void executar(), intervaloMs);
  timer.unref();
  return () => clearInterval(timer);
}
