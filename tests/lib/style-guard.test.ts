/**
 * Guarda de estilo (FIUFIU-72): telas e componentes usam só os tokens do tema
 * (app/globals.css) e os componentes base. Nada de cor solta, degradê, paleta
 * nomeada do Tailwind nem branco/preto (o manual MKT-638 não tem preto na marca).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');

/** Únicos lugares onde a cor precisa ser literal. */
const ALLOWED = new Set([
  'app/globals.css', // fonte dos tokens
  'app/layout.tsx', // <meta name="theme-color"> não aceita variável CSS
  'app/manifest.ts', // manifest do PWA idem
  'components/ui/logo-paths.ts', // traçados do logo
]);

const RULES: Array<{ name: string; pattern: RegExp }> = [
  { name: 'cor hexadecimal', pattern: /#[0-9a-fA-F]{3,8}\b/ },
  { name: 'degradê', pattern: /gradient/i },
  { name: 'rgb()/rgba()', pattern: /\brgba?\(/ },
  {
    name: 'paleta nomeada do Tailwind',
    pattern:
      /\b(?:text|bg|border|ring|from|to|via|fill|stroke|outline|accent|decoration|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
  },
  { name: 'branco/preto', pattern: /\b(?:text|bg|border|ring|fill|stroke|outline|accent|placeholder)-(?:white|black)\b/ },
];

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return listFiles(full);
    return /\.(tsx?|css)$/.test(entry) ? [full] : [];
  });
}

const files = ['app', 'components']
  .flatMap((dir) => listFiles(join(ROOT, dir)))
  .map((file) => relative(ROOT, file).split(sep).join('/'))
  .filter((file) => !ALLOWED.has(file));

describe('guarda de estilo', () => {
  it('encontra os arquivos de app/ e components/', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it.each(RULES)('nenhum arquivo usa $name', ({ pattern }) => {
    const offenders = files.flatMap((file) =>
      readFileSync(join(ROOT, file), 'utf8')
        .split('\n')
        .flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : []))
    );
    expect(offenders).toEqual([]);
  });
});
