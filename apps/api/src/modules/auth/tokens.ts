import { Perfil } from '@mesaon/shared';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { NaoAutorizado } from '../../errors';

export interface PayloadToken {
  sub: string;
  perfil: Perfil;
}

export interface ServicoTokens {
  gerar(payload: PayloadToken): Promise<string>;
  verificar(token: string): Promise<PayloadToken>;
}

const payloadSchema = z.object({ sub: z.string().min(1), perfil: z.enum(Perfil) });
const ALGORITMO = 'HS256';

/** JWT de funcionário: `{ sub, perfil }`, assinado com HS256 (docs/03-arquitetura.md, seção 4). */
export function criarServicoTokens(segredo: string, expiraEm: string): ServicoTokens {
  const chave = new TextEncoder().encode(segredo);

  return {
    gerar: ({ sub, perfil }) =>
      new SignJWT({ perfil })
        .setProtectedHeader({ alg: ALGORITMO })
        .setSubject(sub)
        .setIssuedAt()
        .setExpirationTime(expiraEm)
        .sign(chave),

    async verificar(token) {
      try {
        const { payload } = await jwtVerify(token, chave, { algorithms: [ALGORITMO] });
        return payloadSchema.parse(payload);
      } catch {
        throw NaoAutorizado.naoAutenticado('Sessão inválida ou expirada. Faça login novamente.');
      }
    },
  };
}
