import QRCode from 'qrcode';
import type { FormatoQrCode } from '@mesaon/shared';

export interface ImagemQrCode {
  tipo: 'image/png' | 'image/svg+xml';
  conteudo: Buffer | string;
}

/** QR Code da URL de acesso da mesa (RF29, RN01). */
export async function gerarQrCode(url: string, formato: FormatoQrCode): Promise<ImagemQrCode> {
  const opcoes = { errorCorrectionLevel: 'M', margin: 2 } as const;
  if (formato === 'svg') {
    return {
      tipo: 'image/svg+xml',
      conteudo: await QRCode.toString(url, { ...opcoes, type: 'svg' }),
    };
  }
  return { tipo: 'image/png', conteudo: await QRCode.toBuffer(url, { ...opcoes, width: 512 }) };
}
