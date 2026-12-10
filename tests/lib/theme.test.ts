import { describe, expect, it } from 'vitest';

import { THEME_COOKIE, parseThemePreference, serializeThemeCookie, themeAttribute } from '@/lib/theme';

describe('preferência de tema (cookie ff_theme)', () => {
  it('aceita as três preferências', () => {
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
  });

  it('valor ausente, vazio ou desconhecido segue o aparelho', () => {
    for (const value of [undefined, null, '', 'azul', 'DARK', ' dark']) {
      expect(parseThemePreference(value)).toBe('system');
    }
  });

  it('"system" não força tema no <html>; claro e escuro forçam', () => {
    expect(themeAttribute('system')).toBeUndefined();
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
  });

  it('grava o cookie por um ano em todo o app', () => {
    expect(THEME_COOKIE).toBe('ff_theme');
    expect(serializeThemeCookie('light')).toBe('ff_theme=light; Path=/; Max-Age=31536000; SameSite=Lax');
  });
});
