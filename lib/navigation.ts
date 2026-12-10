import { getHomePath } from '@/lib/home-path';
import type { UserRole } from '@/types/auth';

/** Itens da navegação principal (barra inferior no celular, lateral no computador). FIUFIU-72. */
export type NavItem = {
  key: 'inicio' | 'agenda' | 'nova-visita' | 'pendentes' | 'comercial';
  href: string;
  label: string;
  icon: 'home' | 'calendar' | 'plus' | 'cloud-upload' | 'briefcase';
  emphasis?: boolean;
};

export function getNavItems(role: UserRole): NavItem[] {
  if (role === 'comercial') {
    return [
      { key: 'comercial', href: getHomePath(role), label: 'Comercial', icon: 'briefcase' },
      { key: 'agenda', href: '/agenda', label: 'Agenda', icon: 'calendar' },
    ];
  }

  return [
    { key: 'inicio', href: getHomePath(role), label: 'Início', icon: 'home' },
    { key: 'agenda', href: '/agenda', label: 'Agenda', icon: 'calendar' },
    { key: 'nova-visita', href: '/visitas/nova', label: 'Nova visita', icon: 'plus', emphasis: true },
    { key: 'pendentes', href: '/visitas/pendentes', label: 'Pendentes', icon: 'cloud-upload' },
  ];
}

// Telas que pertencem a um item sem começar pelo href dele (detalhe/edição de visita é do Início).
const EXTRA_PREFIXES: Partial<Record<NavItem['key'], string[]>> = {
  inicio: ['/visitas'],
};

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Item ativo para o caminho atual: o de prefixo mais longo; `null` fora da navegação. */
export function getActiveNavKey(pathname: string, items: NavItem[]): NavItem['key'] | null {
  const path = pathname.split(/[?#]/)[0];
  let best: { key: NavItem['key']; length: number } | null = null;

  for (const item of items) {
    for (const prefix of [item.href, ...(EXTRA_PREFIXES[item.key] ?? [])]) {
      if (matchesPrefix(path, prefix) && (!best || prefix.length > best.length)) {
        best = { key: item.key, length: prefix.length };
      }
    }
  }

  return best?.key ?? null;
}
