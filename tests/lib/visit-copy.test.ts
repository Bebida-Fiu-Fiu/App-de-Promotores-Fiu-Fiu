import { describe, expect, it } from 'vitest';

import { formatVisitCopyText } from '@/lib/visit-copy';

describe('formatVisitCopyText (resumo que o promotor copia ao enviar a visita)', () => {
  it('monta data, promotor, loja com ID e um produto por linha', () => {
    const text = formatVisitCopyText({
      visitDate: '09/12/2026',
      userFullName: 'Ana Promotora',
      establishment: 'Centro',
      establishmentId: 500,
      products: [
        { name: 'ICE Cajalemon', quantity: 4, unit: 'pack', expirationDate: '2027-05-10' },
        { name: 'Cajazinha', quantity: 1, unit: 'unidade', expirationDate: 'indefinido' },
        { name: 'Licor Paçoca', quantity: 2, unit: 'caixa', expirationDate: '2027-01-31T00:00:00.000Z' },
      ],
    });

    expect(text).toBe(
      [
        '09/12/2026',
        'Ana Promotora',
        'Centro - ID: 500',
        '',
        'Produtos:',
        '',
        'ICE Cajalemon - 4 packs - 10/05/2027',
        'Cajazinha - 1 unidade - indefinido',
        'Licor Paçoca - 2 caixas - 31/01/2027',
      ].join('\n')
    );
  });

  it('singular/plural das unidades e campos ausentes', () => {
    const text = formatVisitCopyText({
      visitDate: '09/12/2026',
      userFullName: null,
      establishment: 'Loja',
      establishmentId: null,
      products: [
        { name: 'A', quantity: 1, unit: 'pack', expirationDate: '10/05/2027' },
        { name: 'B', quantity: 1, unit: 'caixa', expirationDate: 'indefinido' },
        { name: 'C', quantity: 0, unit: 'unidade', expirationDate: 'indefinido' },
      ],
    });

    expect(text.split('\n')).toEqual([
      '09/12/2026',
      '',
      'Loja - ID: -',
      '',
      'Produtos:',
      '',
      'A - 1 pack - 10/05/2027',
      'B - 1 caixa - indefinido',
      'C - 0 unidades - indefinido',
    ]);
  });
});
