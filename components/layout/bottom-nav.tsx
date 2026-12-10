'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { NavIcon } from '@/components/layout/nav-icon';
import { cn } from '@/components/ui/cn';
import { getActiveNavKey, type NavItem } from '@/lib/navigation';

/** Altura da barra inferior, sem a área segura; o conteúdo reserva esse espaço (AppShell). */
export const BOTTOM_NAV_HEIGHT_CLASS = 'h-16';

/** Barra de navegação fixa no rodapé do celular e tablet (< 1024 px). */
export function BottomNav({ items }: { items: NavItem[] }) {
  const activeKey = getActiveNavKey(usePathname() ?? '', items);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className={cn('mx-auto flex max-w-xl items-stretch', BOTTOM_NAV_HEIGHT_CLASS)}>
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key} className="flex flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.75rem] font-bold transition-colors duration-150',
                  active ? 'text-primary' : 'text-fg-muted hover:text-fg'
                )}
              >
                <span
                  className={cn(
                    'flex items-center justify-center rounded-full',
                    item.emphasis ? 'h-9 w-12 bg-primary text-on-primary' : 'h-8 w-12',
                    !item.emphasis && active && 'bg-primary-soft'
                  )}
                >
                  <NavIcon icon={item.icon} size={item.emphasis ? 24 : 22} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
