'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu } from 'lucide-react';

import { LogoutButton } from '@/components/layout/logout-button';
import { UserName } from '@/components/layout/user-name';
import { Dialog } from '@/components/ui/dialog';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import type { ThemePreference } from '@/lib/theme';

type TopBarProps = {
  homeHref: string;
  userName: string | null;
  themePreference: ThemePreference;
};

/** Barra superior do celular e tablet (< 1024 px): logo, nome e menu com tema e sair. */
export function TopBar({ homeHref, userName, themePreference }: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
        <Link href={homeHref} className="block shrink-0 rounded-xl bg-logo-bg p-2 text-logo-fg" aria-label="Início">
          {/* Respiro do manual: ~ a largura do "u" do logo em volta dele. */}
          <Logo className="block h-auto w-14" />
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          <UserName name={userName} className="text-sm font-semibold text-fg-muted" />
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menu"
            aria-haspopup="dialog"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-strong text-fg hover:bg-surface-muted"
          >
            <Menu aria-hidden size={20} />
          </button>
        </div>
      </div>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
        <div className="flex flex-col gap-5">
          <UserName name={userName} className="text-base font-semibold" />
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-fg-muted">Aparência</p>
            <ThemeToggle initial={themePreference} />
          </div>
          <LogoutButton fullWidth />
        </div>
      </Dialog>
    </header>
  );
}
