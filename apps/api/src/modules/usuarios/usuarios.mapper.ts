import type { UsuarioDTO } from '@mesaon/shared';
import type { Usuario } from './usuarios.repository';

/** Converte a entidade em DTO, sem expor o hash da senha. */
export function paraUsuarioDTO(usuario: Usuario): UsuarioDTO {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
    ativo: usuario.ativo,
    criadoEm: usuario.criadoEm.toISOString(),
  };
}
