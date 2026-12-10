/**
 * Leitura das rotas para o teste de contrato (FIUFIU-71):
 * - as chamadas que o app faz à fiu-fiu-api (`apiRequest` / `apiRequestWithMeta`);
 * - as rotas publicadas no `serverless.yml` da fiu-fiu-api.
 * Rotas viram "MÉTODO /caminho", com parâmetros como `{}` (ex.: "PUT /promotor/visit/{}").
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export type AppApiCall = { route: string; file: string };

const CALL_PATTERN = /\bapiRequest(?:WithMeta)?(?:<[^>(]*>)?\(/g;

/** Lê um literal de string/template a partir de `start`; devolve o conteúdo e onde ele termina. */
function readStringLiteral(source: string, start: number) {
  const quote = source[start];

  if (quote !== "'" && quote !== '"' && quote !== '`') {
    return null;
  }

  let index = start + 1;
  let value = '';

  while (index < source.length) {
    const char = source[index];

    if (char === '\\') {
      value += source.slice(index, index + 2);
      index += 2;
      continue;
    }

    if (char === quote) {
      return { value, end: index + 1 };
    }

    // `${ ... }` de template: troca pelo marcador de parâmetro, respeitando chaves aninhadas.
    if (quote === '`' && char === '$' && source[index + 1] === '{') {
      let depth = 1;
      index += 2;
      while (index < source.length && depth > 0) {
        if (source[index] === '{') depth += 1;
        if (source[index] === '}') depth -= 1;
        index += 1;
      }
      value += '{}';
      continue;
    }

    value += char;
    index += 1;
  }

  return null;
}

export function normalizeRoute(method: string, path: string) {
  const cleanPath = path.split('?')[0].replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '') || '/';
  return `${method.toUpperCase()} ${cleanPath}`;
}

/** Chamadas à API encontradas no código-fonte de um arquivo. */
export function extractApiCalls(source: string, file = ''): AppApiCall[] {
  const calls: AppApiCall[] = [];

  for (const match of source.matchAll(CALL_PATTERN)) {
    const lineStart = source.lastIndexOf('\n', match.index) + 1;
    if (/\bfunction\s+apiRequest/.test(source.slice(lineStart, match.index + match[0].length))) {
      continue; // a própria definição em lib/api/client.ts
    }

    let cursor = match.index + match[0].length;
    while (/\s/.test(source[cursor] ?? '')) cursor += 1;

    const literal = readStringLiteral(source, cursor);
    if (!literal || !literal.value.startsWith('/')) {
      continue;
    }

    // Opções da chamada: até a próxima chamada à API, no máximo 600 caracteres.
    const nextCall = source.slice(literal.end).search(CALL_PATTERN);
    const optionsText = source.slice(literal.end, literal.end + (nextCall === -1 ? 600 : Math.min(nextCall, 600)));
    const method = /\bmethod:\s*['"](\w+)['"]/.exec(optionsText)?.[1] ?? 'GET';

    calls.push({ route: normalizeRoute(method, literal.value), file });
  }

  return calls;
}

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const fullPath = join(dir, name);
    if (statSync(fullPath).isDirectory()) return listSourceFiles(fullPath);
    return /\.(ts|tsx)$/.test(name) ? [fullPath] : [];
  });
}

/** Todas as chamadas à fiu-fiu-api feitas pelo app (em `lib/` e `app/`). */
export function collectAppApiCalls(rootDir: string): AppApiCall[] {
  return ['lib', 'app'].flatMap((folder) =>
    listSourceFiles(join(rootDir, folder)).flatMap((file) =>
      extractApiCalls(readFileSync(file, 'utf8'), relative(rootDir, file).replace(/\\/g, '/'))
    )
  );
}

/** Chamadas do app cuja rota (método + caminho) não está na lista de rotas da API. */
export function findMissingRoutes(calls: AppApiCall[], apiRoutes: Iterable<string>): AppApiCall[] {
  const available = new Set(apiRoutes);
  return calls.filter((call) => !available.has(call.route));
}

/** Rotas HTTP publicadas no `serverless.yml` (eventos `httpApi`/`http`, em qualquer ordem). */
export function parseServerlessRoutes(yaml: string): string[] {
  const routes = new Set<string>();
  const blocks = yaml.split(/^\s*-\s*(?:httpApi|http):\s*$/m).slice(1);

  for (const block of blocks) {
    const head = block.split(/^\s*-\s/m)[0];
    const path = /^\s*path:\s*['"]?([^\s'"]+)/m.exec(head)?.[1];
    const method = /^\s*method:\s*['"]?([^\s'"]+)/m.exec(head)?.[1];

    if (path && method) {
      routes.add(normalizeRoute(method, path));
    }
  }

  return [...routes].sort();
}
