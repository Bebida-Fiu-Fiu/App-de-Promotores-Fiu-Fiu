/**
 * Preferência de tema (FIUFIU-72): guardada no cookie `ff_theme`, lida no servidor
 * pelo RootLayout para a página já chegar no tema certo (sem piscar).
 * "system" segue o aparelho (prefers-color-scheme).
 */
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_COOKIE = 'ff_theme';

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export function parseThemePreference(value: string | undefined | null): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

/** Valor do atributo `data-theme` do `<html>`; `undefined` deixa o aparelho decidir. */
export function themeAttribute(preference: ThemePreference): 'light' | 'dark' | undefined {
  return preference === 'system' ? undefined : preference;
}

export function serializeThemeCookie(preference: ThemePreference) {
  return `${THEME_COOKIE}=${preference}; Path=/; Max-Age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`;
}
