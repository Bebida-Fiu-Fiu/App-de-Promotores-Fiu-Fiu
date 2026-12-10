'use client';

import { useState } from 'react';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { serializeThemeCookie, themeAttribute, type ThemePreference } from '@/lib/theme';

const OPTIONS = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const;

/** Troca o tema na hora (atributo data-theme do <html>) e guarda a escolha no cookie ff_theme. */
export function ThemeToggle({ initial, className }: { initial: ThemePreference; className?: string }) {
  const [preference, setPreference] = useState<ThemePreference>(initial);

  const choose = (next: ThemePreference) => {
    setPreference(next);
    document.cookie = serializeThemeCookie(next);
    const attribute = themeAttribute(next);
    if (attribute) {
      document.documentElement.dataset.theme = attribute;
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  };

  return <SegmentedControl label="Tema" value={preference} options={OPTIONS} onChange={choose} className={className} />;
}
