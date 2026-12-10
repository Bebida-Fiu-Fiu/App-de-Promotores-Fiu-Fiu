import { describe, expect, it } from 'vitest';

import { getActiveNavKey, getNavItems } from '@/lib/navigation';

describe('getNavItems', () => {
  it('promotor: Início, Agenda, Nova visita (destaque) e Pendentes', () => {
    const items = getNavItems('promotor');

    expect(items.map((item) => [item.key, item.href, item.label])).toEqual([
      ['inicio', '/promotor', 'Início'],
      ['agenda', '/agenda', 'Agenda'],
      ['nova-visita', '/visitas/nova', 'Nova visita'],
      ['pendentes', '/visitas/pendentes', 'Pendentes'],
    ]);
    expect(items.filter((item) => item.emphasis).map((item) => item.key)).toEqual(['nova-visita']);
  });

  it('comercial: Comercial e Agenda', () => {
    expect(getNavItems('comercial').map((item) => [item.key, item.href])).toEqual([
      ['comercial', '/comercial'],
      ['agenda', '/agenda'],
    ]);
  });
});

describe('getActiveNavKey', () => {
  const promotor = getNavItems('promotor');
  const comercial = getNavItems('comercial');

  it.each([
    ['/promotor', 'inicio'],
    ['/agenda', 'agenda'],
    ['/agenda?q=centro', 'agenda'],
    ['/visitas/nova', 'nova-visita'],
    ['/visitas/pendentes', 'pendentes'],
    ['/visitas/123', 'inicio'],
    ['/visitas/123/editar', 'inicio'],
  ])('promotor em %s → %s', (pathname, key) => {
    expect(getActiveNavKey(pathname, promotor)).toBe(key);
  });

  it('comercial em /comercial/novo e /comercial/5/editar → comercial', () => {
    expect(getActiveNavKey('/comercial/novo', comercial)).toBe('comercial');
    expect(getActiveNavKey('/comercial/5/editar', comercial)).toBe('comercial');
  });

  it('fora da navegação → nenhum', () => {
    expect(getActiveNavKey('/login', promotor)).toBeNull();
    expect(getActiveNavKey('/agendamento', promotor)).toBeNull();
  });
});
