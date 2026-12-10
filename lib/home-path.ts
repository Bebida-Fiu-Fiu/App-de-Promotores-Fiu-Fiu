import type { UserRole } from '@/types/auth';

/** Home de cada perfil. Módulo puro (sem cookies), usado também por componentes de cliente. */
export function getHomePath(role: UserRole | null | undefined) {
  return role === 'comercial' ? '/comercial' : '/promotor';
}
