'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { LogoutButton } from '@/components/layout/logout-button';
import { NavIcon } from '@/components/layout/nav-icon';
import { UserName } from '@/components/layout/user-name';
import { cn } from '@/components/ui/cn';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { getActiveNavKey, type NavItem } from '@/lib/navigation';
import type { ThemePreference } from '@/lib/theme';

type SideNavProps = {
  items: NavItem[];
  homeHref: string;
  userName: string | null;
  themePreference: ThemePreference;
};

/** Barra lateral fixa do computador (≥ 1024 px). */
export function SideNav({ items, homeHref, userName, themePreference }: SideNavProps) {
  const activeKey = getActiveNavKey(usePathname() ?? '', items);

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface lg:flex">
      <Link href={homeHref} className="mx-6 mt-6 mb-8 block w-fit rounded-2xl bg-logo-bg p-4 text-logo-fg" aria-label="Início">
        {/* Respiro do manual: ~ a largura do "u" do logo em volta dele. */}
        <Logo className="block h-auto w-28" />
      </Link>

      <nav aria-label="Navegação principal" className="flex flex-1 flex-col gap-1 px-3">
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-extrabold uppercase tracking-wide transition-colors duration-150',
                active ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
              )}
            >
              <NavIcon icon={item.icon} size={20} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-3 border-t border-border p-4">
        <UserName name={userName} className="px-1 text-sm font-semibold text-fg" />
        <ThemeToggle initial={themePreference} />
        <LogoutButton fullWidth />
      </div>
    </aside>
  );
}
