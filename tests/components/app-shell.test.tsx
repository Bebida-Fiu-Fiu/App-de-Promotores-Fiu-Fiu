// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const { pathname } = vi.hoisted(() => ({ pathname: { current: '/agenda' } }));

vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));
vi.mock('@/lib/actions', () => ({ logout: vi.fn() }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { AppShell } from '@/components/layout/app-shell';

import { render } from './render';

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  pathname.current = '/agenda';
});

function mount(ui: React.ReactNode) {
  const rendered = render(ui);
  cleanup = rendered.unmount;
  return rendered.container;
}

function navs(container: HTMLElement) {
  return [...container.querySelectorAll('nav[aria-label="Navegação principal"]')];
}

describe('AppShell', () => {
  it('promotor: as duas navegações têm os 4 itens e marcam a tela atual', () => {
    const container = mount(
      <AppShell role="promotor" userName="Ana" themePreference="system">
        <p>conteúdo</p>
      </AppShell>
    );

    expect(navs(container)).toHaveLength(2);
    for (const nav of navs(container)) {
      const links = [...nav.querySelectorAll('a')];
      expect(links.map((link) => link.textContent)).toEqual(['Início', 'Agenda', 'Nova visita', 'Pendentes']);
      expect(links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)).toEqual([
        'Agenda',
      ]);
    }
    expect(container.querySelector('main#conteudo')?.textContent).toBe('conteúdo');
  });

  it('comercial: só Comercial e Agenda', () => {
    pathname.current = '/comercial/novo';
    const container = mount(<AppShell role="comercial" userName="Carlos" themePreference="dark" />);

    const links = [...navs(container)[0].querySelectorAll('a')];
    expect(links.map((link) => link.textContent)).toEqual(['Comercial', 'Agenda']);
    expect(links[0].getAttribute('aria-current')).toBe('page');
  });

  it('nome longo é truncado e o nome completo fica no title', () => {
    const longName = 'Maria Aparecida dos Santos Oliveira Ferreira de Albuquerque e Silva Pereira Lima';
    const container = mount(<AppShell role="promotor" userName={longName} themePreference="system" />);

    const nameElements = [...container.querySelectorAll(`[title="${longName}"]`)];
    expect(nameElements.length).toBeGreaterThan(0);
    for (const element of nameElements) expect(element.className).toContain('truncate');
  });

  it('sem nome não mostra "null" nem texto vazio', () => {
    const container = mount(<AppShell role="promotor" userName={null} themePreference="system" />);

    expect(container.textContent).not.toContain('null');
    expect(container.querySelector('[data-user-name]')).toBeNull();
  });

  it('primeiro link é "Pular para o conteúdo"', () => {
    const container = mount(<AppShell role="promotor" userName="Ana" themePreference="system" />);

    const first = container.querySelector('a')!;
    expect(first.textContent).toBe('Pular para o conteúdo');
    expect(first.getAttribute('href')).toBe('#conteudo');
  });
});
