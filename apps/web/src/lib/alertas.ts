// Alertas de novo pedido (UC09) e de notificações do garçom (RF16), com Web Audio — sem arquivo de áudio.
// Navegadores só tocam som depois de um gesto do usuário, por isso o painel tem "Ativar som".

let contexto: AudioContext | undefined;

export async function prepararAudio() {
  contexto ??= new AudioContext();
  if (contexto.state === 'suspended') await contexto.resume();
}

/** Dois bipes curtos. */
export function tocarAlerta() {
  if (!contexto || contexto.state !== 'running') return;
  const inicio = contexto.currentTime;
  [0, 0.25].forEach((atraso) => {
    const oscilador = contexto!.createOscillator();
    const volume = contexto!.createGain();
    oscilador.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, inicio + atraso);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + atraso + 0.18);
    oscilador.connect(volume).connect(contexto!.destination);
    oscilador.start(inicio + atraso);
    oscilador.stop(inicio + atraso + 0.2);
  });
}

/** Vibração curta no celular, quando o navegador suporta (RF16). */
export function vibrar() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // sem suporte a vibração
  }
}
