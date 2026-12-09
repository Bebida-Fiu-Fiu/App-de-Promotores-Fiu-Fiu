import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import type { SessionData } from '@/types/auth';
import type { AttendedStore } from '@/types/promotor';

const { listPromotorAgendaByPromotorId, listAllVisitsReportByPromotorId, redirect } = vi.hoisted(() => ({
  listPromotorAgendaByPromotorId: vi.fn(),
  listAllVisitsReportByPromotorId: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/lib/api/promotor', () => ({ listPromotorAgendaByPromotorId, listAllVisitsReportByPromotorId }));

import { loadStoresToVisit, STORES_TO_VISIT_ERROR } from '@/lib/home-agenda';

const TODAY = new Date(2026, 11, 9);

const session: SessionData = {
  accessToken: 'token-abc',
  user: { id: 42, email: 'ana@teste.local', fullName: 'Ana', role: 'promotor' },
};

function store(overrides: Partial<AttendedStore>): AttendedStore {
  return {
    id: 1,
    promotorId: 42,
    promotorName: 'Ana',
    promotorEmail: 'ana@teste.local',
    clientId: 500,
    clientName: 'Mercado',
    fantasyName: 'Mercado',
    city: 'Goiânia',
    state: 'GO',
    nickname: 'Centro',
    notes: null,
    document: '',
    address: '',
    addressNumber: null,
    neighborhood: '',
    daysBetweenVisits: 7,
    lastVisitDate: '2026-11-20',
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe('loadStoresToVisit', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    listPromotorAgendaByPromotorId.mockReset();
    listAllVisitsReportByPromotorId.mockReset();
  });

  it('busca a agenda e o histórico do promotor e devolve as lojas que pedem visita', async () => {
    listPromotorAgendaByPromotorId.mockResolvedValue([store({})]);
    listAllVisitsReportByPromotorId.mockResolvedValue([]);

    const result = await loadStoresToVisit(session, TODAY);

    expect(listPromotorAgendaByPromotorId).toHaveBeenCalledWith('token-abc', 42);
    expect(result.loadError).toBeNull();
    expect(result.stores).toHaveLength(1);
    expect(result.stores[0].status).toMatchObject({ kind: 'overdue', daysOverdue: 12 });
  });

  it('histórico fora do ar: usa a data guardada na loja, sem erro na tela', async () => {
    listPromotorAgendaByPromotorId.mockResolvedValue([store({})]);
    listAllVisitsReportByPromotorId.mockRejectedValue(new ApiError('boom', 500));

    const result = await loadStoresToVisit(session, TODAY);

    expect(result).toMatchObject({ loadError: null, stores: [{ status: { kind: 'overdue' } }] });
  });

  it('agenda fora do ar vira mensagem no bloco', async () => {
    listPromotorAgendaByPromotorId.mockRejectedValue(new ApiError('boom', 500));
    listAllVisitsReportByPromotorId.mockResolvedValue([]);

    expect(await loadStoresToVisit(session, TODAY)).toEqual({ stores: [], loadError: STORES_TO_VISIT_ERROR });
  });

  it('sessão recusada leva ao login', async () => {
    listPromotorAgendaByPromotorId.mockRejectedValue(new ApiError('Invalid access token', 401));
    listAllVisitsReportByPromotorId.mockResolvedValue([]);

    await expect(loadStoresToVisit(session, TODAY)).rejects.toThrow('NEXT_REDIRECT:/api/session/expired');
  });
});
