import { describe, expect, it } from 'vitest';

import { buildStartVisitHref, describeStoreToVisit, selectStoresToVisit } from '@/lib/agenda-today';
import { calculateAgendaVisitStatus } from '@/lib/agenda-frequency';
import type { AttendedStore, PromotorVisit } from '@/types/promotor';

const TODAY = new Date(2026, 11, 9); // 09/12/2026

function store(overrides: Partial<AttendedStore>): AttendedStore {
  return {
    id: 1,
    promotorId: 42,
    promotorName: 'Ana',
    promotorEmail: 'ana@teste.local',
    clientId: 500,
    clientName: 'Mercado Teste LTDA',
    fantasyName: 'Mercado',
    city: 'Goiânia',
    state: 'GO',
    nickname: 'Loja',
    notes: null,
    document: '000',
    address: 'Rua Teste',
    addressNumber: '10',
    neighborhood: 'Centro',
    daysBetweenVisits: 7,
    lastVisitDate: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function visit(clientId: number, visitDate: string, isDraft = false): PromotorVisit {
  return {
    id: Math.floor(Math.random() * 100000),
    promotorId: 42,
    establishmentId: clientId,
    establishment: 'Loja',
    visitDate,
    products: [],
    beforeImages: [],
    afterImages: [],
    observation: null,
    isDraft,
    canEdit: true,
    createdAt: null,
    updatedAt: null,
  };
}

describe('selectStoresToVisit', () => {
  const stores = [
    store({ id: 1, clientId: 501, nickname: 'Em dia' }),
    store({ id: 2, clientId: 502, nickname: 'Pouco atrasada' }),
    store({ id: 3, clientId: 503, nickname: 'Muito atrasada' }),
    store({ id: 4, clientId: 504, nickname: 'Vence amanhã' }),
    store({ id: 5, clientId: 505, nickname: 'Nunca visitada' }),
    store({ id: 6, clientId: null, nickname: 'Sem cliente' }),
  ];
  const visits = [
    visit(501, '2026-12-08'),
    visit(502, '2026-11-30'), // venceu 07/12: 2 dias
    visit(503, '2026-11-10'), // venceu 17/11: 22 dias
    visit(504, '2026-12-03'), // vence 10/12
    visit(505, '2026-12-08', true), // rascunho não conta como visita
  ];

  it('traz vencidas (mais atrasada primeiro), prazo próximo e primeira visita; ignora em dia e sem cliente', () => {
    const result = selectStoresToVisit({ stores, visits, promotorId: 42, visitHistoryAvailable: true, today: TODAY });

    expect(result.map((item) => [item.store.nickname, item.status.kind])).toEqual([
      ['Muito atrasada', 'overdue'],
      ['Pouco atrasada', 'overdue'],
      ['Vence amanhã', 'upcoming'],
      ['Nunca visitada', 'first-visit'],
    ]);
  });

  it('usa a última visita guardada na loja quando não há histórico na lista', () => {
    const result = selectStoresToVisit({
      stores: [store({ clientId: 510, nickname: 'Só na agenda', lastVisitDate: '2026-11-01' })],
      visits: [],
      promotorId: 42,
      visitHistoryAvailable: false,
      today: TODAY,
    });

    expect(result[0]).toMatchObject({ status: { kind: 'overdue', daysOverdue: 31 } });
  });

  it('sem histórico e sem data na loja, não inventa "primeira visita"', () => {
    const result = selectStoresToVisit({
      stores: [store({ clientId: 511 })],
      visits: [],
      promotorId: 42,
      visitHistoryAvailable: false,
      today: TODAY,
    });

    expect(result).toEqual([]);
  });
});

describe('describeStoreToVisit', () => {
  const status = (lastVisitDate: string | null) =>
    calculateAgendaVisitStatus({ lastVisitDate, daysBetweenVisits: 7, today: TODAY });

  it.each([
    ['2026-11-30', 'Vencida há 2 dias'],
    ['2026-12-01', 'Vencida há 1 dia'],
    ['2026-12-02', 'Vence hoje'],
    ['2026-12-03', 'Vence amanhã'],
    ['2026-12-05', 'Vence em 3 dias'],
    [null, 'Primeira visita'],
  ])('última visita %s → %s', (lastVisitDate, expected) => {
    expect(describeStoreToVisit(status(lastVisitDate))).toBe(expected);
  });
});

describe('buildStartVisitHref', () => {
  it('abre a nova visita com a loja preenchida', () => {
    const href = buildStartVisitHref({ ...store({ nickname: 'Centro & Cia', addressNumber: null }), clientId: 500 });
    const url = new URL(href, 'http://app.local');

    expect(url.pathname).toBe('/visitas/nova');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      clientId: '500',
      nickname: 'Centro & Cia',
      clientName: 'Mercado Teste LTDA',
    });
    expect(url.searchParams.has('addressNumber')).toBe(false);
  });
});
