// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ThemeToggle } from '@/components/ui/theme-toggle';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  document.documentElement.removeAttribute('data-theme');
  document.cookie = 'ff_theme=; Max-Age=0; Path=/';
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function option(name: string) {
  const radio = [...container.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (element) => element.textContent === name
  );
  if (!radio) throw new Error(`opção "${name}" não encontrada`);
  return radio;
}

describe('ThemeToggle', () => {
  it('mostra Sistema, Claro e Escuro com a preferência atual marcada', () => {
    act(() => root.render(<ThemeToggle initial="light" />));

    expect(container.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Tema');
    expect(option('Claro').getAttribute('aria-checked')).toBe('true');
    expect(option('Sistema').getAttribute('aria-checked')).toBe('false');
    expect(option('Escuro').getAttribute('aria-checked')).toBe('false');
  });

  it('escolher Escuro aplica o tema na hora e grava o cookie', () => {
    act(() => root.render(<ThemeToggle initial="system" />));

    act(() => option('Escuro').click());

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.cookie).toContain('ff_theme=dark');
    expect(option('Escuro').getAttribute('aria-checked')).toBe('true');
  });

  it('voltar para Sistema tira o tema forçado do <html>', () => {
    document.documentElement.dataset.theme = 'dark';
    act(() => root.render(<ThemeToggle initial="dark" />));

    act(() => option('Sistema').click());

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.cookie).toContain('ff_theme=system');
  });
});
