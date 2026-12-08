import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { MESSAGES } from '@/lib/messages';

const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE_DIRS = ['app', 'components', 'lib'];
// Mesmo padrão do critério de aceite da FIUFIU-44.
const UNACCENTED_TEXT = /Nao |Voce |maximo|possivel|excluido/;

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = path.join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      return listSourceFiles(fullPath);
    }
    return /\.(ts|tsx)$/.test(entry) ? [fullPath] : [];
  });
}

function collectMessages(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  return Object.values(value as Record<string, unknown>).flatMap(collectMessages);
}

describe('textos da interface', () => {
  it('não têm palavras comuns sem acento no código do app', () => {
    const offenders = SOURCE_DIRS.flatMap((dir) => listSourceFiles(path.join(ROOT, dir))).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => UNACCENTED_TEXT.test(line))
        .map(({ line, index }) => `${path.relative(ROOT, file)}:${index + 1}: ${line.trim()}`)
    );

    expect(offenders).toEqual([]);
  });

  it('mensagens centralizadas não repetem textos nem usam palavras sem acento', () => {
    const messages = collectMessages(MESSAGES);

    expect(new Set(messages).size).toBe(messages.length);
    for (const message of messages) {
      expect(message).not.toMatch(/\b(nao|voce|sessao|possivel|maximo|invalid[oa]|valid[oa]|faca|endereco|numero|usuario|servico|esta indisponivel)\b/i);
    }
  });
});
