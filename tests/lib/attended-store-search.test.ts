import { describe, expect, it } from 'vitest';

import { filterAttendedStoresForVisit } from '@/lib/attended-store-search';
import type { AttendedStore } from '@/types/promotor';

function store(overrides: Partial<AttendedStore>): AttendedStore {
  return {
    id: 1,
    promotorId: 42,
    promotorName: 'Ana',
    promotorEmail: 'ana@teste.local',
    clientId: 500,
    clientName: 'Mercado Teste Centro LTDA',
    fantasyName: 'Mercado Centro',
    city: 'Goiânia',
    state: 'GO',
    nickname: 'Centro',
    notes: null,
    document: '00.000.000/0001-00',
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

const STORES = [
  store({}),
  store({ id: 2, clientId: 501, nickname: 'Norte', fantasyName: 'Super Norte', clientName: 'Supermercado Norte', city: 'Anápolis', document: '11.111.111/0001-11' }),
  store({ id: 3, clientId: null, nickname: 'Loja sem cliente' }),
];

describe('filterAttendedStoresForVisit', () => {
  it('sem filtros devolve as lojas com cliente vinculado, no formato do formulário', () => {
    expect(filterAttendedStoresForVisit(STORES, {})).toEqual([
      expect.objectContaining({ id: 500, nickname: 'Centro', client_name: 'Mercado Teste Centro LTDA', address_number: '10' }),
      expect.objectContaining({ id: 501, nickname: 'Norte' }),
    ]);
  });

  it('busca pelo apelido, nome ou fantasia sem diferenciar acento e maiúsculas', () => {
    expect(filterAttendedStoresForVisit(STORES, { clientName: 'norte' }).map((option) => option.id)).toEqual([501]);
    expect(filterAttendedStoresForVisit(STORES, { city: 'anapolis' }).map((option) => option.id)).toEqual([501]);
  });

  it('documento compara só os dígitos', () => {
    expect(filterAttendedStoresForVisit(STORES, { document: '11111111000111' }).map((option) => option.id)).toEqual([501]);
  });

  it('busca pelo ID do cliente', () => {
    expect(filterAttendedStoresForVisit(STORES, { clientId: '500' }).map((option) => option.id)).toEqual([500]);
  });
});
