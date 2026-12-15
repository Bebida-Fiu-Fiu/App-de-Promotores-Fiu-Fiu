/**
 * Contraste dos tokens de tema (FIUFIU-72): lê as variáveis --ff-* de app/globals.css
 * e confere os pares de texto/fundo (≥ 4,5:1) e de elementos de interface (≥ 3:1)
 * nos temas claro e escuro, pela fórmula de contraste da WCAG 2.1.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '../../app/globals.css'), 'utf8');

/** Variáveis --ff-* declaradas no primeiro bloco cujo seletor casa com `selector`. */
function readBlock(selector: RegExp): Record<string, string> {
  const match = selector.exec(css);
  if (!match) return {};
  const body = css.slice(match.index + match[0].length, css.indexOf('}', match.index));
  return Object.fromEntries(
    [...body.matchAll(/--ff-([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((entry) => [entry[1], entry[2]])
  );
}

const themes = {
  light: readBlock(/:root\s*\{/),
  dark: readBlock(/:root\[data-theme=['"]dark['"]\]\s*\{/),
  darkFromSystem: readBlock(/:root:not\(\[data-theme=['"]light['"]\]\)\s*\{/),
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT_PAIRS = [
  ['fg', 'bg'], ['fg', 'surface'], ['fg', 'surface-muted'], ['fg-muted', 'bg'], ['fg-muted', 'surface'],
  ['fg-muted', 'surface-muted'], ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['primary', 'bg'],
  ['primary', 'surface'], ['primary', 'primary-soft'], ['success', 'surface'], ['on-success-soft', 'success-soft'],
  ['warning', 'surface'], ['on-warning-soft', 'warning-soft'], ['danger', 'surface'], ['on-danger-soft', 'danger-soft'], ['surface', 'danger'], ['fg', 'primary-soft'], ['on-brand', 'brand'],
] as const;
const UI_PAIRS = [
  ['border-strong', 'surface'], ['border-strong', 'bg'], ['focus', 'bg'], ['focus', 'surface'], ['logo-fg', 'logo-bg'],
  // Exceção pedida (verde principal do manual no "Copiado"): nenhum texto da marca passa de 4,5:1 sobre
  // #568D00; o estado dura 2,5 s e tem ícone de confirmação, então exige ao menos 3:1.
  ['on-green', 'green'],
] as const;

/** Manual MKT-638: só as cores principais vão direto no logo. */
const PRINCIPAL_COLORS = ['#FAEEE2', '#62388E', '#B41148', '#FC8801', '#568D00'];

describe.each(['light', 'dark'] as const)('tema %s', (theme) => {
  const tokens = themes[theme];

  it.each(TEXT_PAIRS)('%s sobre %s tem contraste de texto (≥ 4,5:1)', (fg, bg) => {
    expect(tokens[fg], `--ff-${fg} no tema ${theme}`).toMatch(/^#/);
    expect(tokens[bg], `--ff-${bg} no tema ${theme}`).toMatch(/^#/);
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(UI_PAIRS)('%s sobre %s tem contraste de interface (≥ 3:1)', (fg, bg) => {
    expect(tokens[fg], `--ff-${fg} no tema ${theme}`).toMatch(/^#/);
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(3);
  });

  it('o logo usa só cores principais do manual', () => {
    expect(PRINCIPAL_COLORS).toContain(tokens['logo-fg']?.toUpperCase());
    expect(PRINCIPAL_COLORS).toContain(tokens['logo-bg']?.toUpperCase());
  });
});

it('no tema escuro o logo fica sobre um bloco de cor da marca, não sobre o fundo escuro', () => {
  expect(themes.dark['logo-bg']).not.toBe(themes.dark.bg);
  expect(luminance(themes.dark['logo-bg'])).toBeGreaterThan(luminance(themes.dark.bg));
});

it('o tema escuro do aparelho e o escuro escolhido usam os mesmos valores', () => {
  expect(Object.keys(themes.dark).length).toBeGreaterThan(0);
  expect(themes.darkFromSystem).toEqual(themes.dark);
});
