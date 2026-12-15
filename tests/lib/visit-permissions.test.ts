import { describe, expect, it } from 'vitest';

import { canContinueVisit } from '@/lib/visit-permissions';

describe('canContinueVisit', () => {
  it('libera o rascunho que a API deixa editar', () => {
    expect(canContinueVisit({ canEdit: true, isDraft: true })).toBe(true);
  });

  it('não libera visita concluída, mesmo com canEdit da API', () => {
    expect(canContinueVisit({ canEdit: true, isDraft: false })).toBe(false);
  });

  it('não libera rascunho que a API não deixa editar', () => {
    expect(canContinueVisit({ canEdit: false, isDraft: true })).toBe(false);
  });
});
