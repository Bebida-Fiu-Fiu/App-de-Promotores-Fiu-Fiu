import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { listPromotorMileage } = vi.hoisted(() => ({ listPromotorMileage: vi.fn() }));

vi.mock('@/lib/api/promotor', () => ({ listPromotorMileage }));
vi.mock('@/lib/db', () => ({ pool: { connect: vi.fn() } }));

import { hasWeeklyVehicleCheckFromApi } from '@/lib/weekly-vehicle-check-api';

function jwtFor(sub: unknown) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256' })}.${encode({ sub })}.assinatura`;
}

function record(checkDate: string | null, promotorId: number | null = 42) {
  return { id: 1, promotorId, mileage: 100, checkDate, imageUrl: null, createdAt: null, updatedAt: null };
}

describe('hasWeeklyVehicleCheckFromApi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T15:00:00Z')); // semana de 06/12 a 12/12
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('true quando há registro do promotor dentro da semana (inclusive nas pontas)', async () => {
    listPromotorMileage.mockResolvedValue([record('2026-12-06')]);
    await expect(hasWeeklyVehicleCheckFromApi(jwtFor(42))).resolves.toBe(true);

    listPromotorMileage.mockResolvedValue([record('2026-12-12')]);
    await expect(hasWeeklyVehicleCheckFromApi(jwtFor(42))).resolves.toBe(true);
  });

  it('false para registro da semana anterior, sem data ou de outro promotor', async () => {
    listPromotorMileage.mockResolvedValue([record('2026-12-05'), record(null), record('2026-12-09', 7)]);

    await expect(hasWeeklyVehicleCheckFromApi(jwtFor(42))).resolves.toBe(false);
  });

  it('token sem `sub` numérico aceita o registro de qualquer promotor (a API já filtra)', async () => {
    listPromotorMileage.mockResolvedValue([record('2026-12-09', 7)]);

    await expect(hasWeeklyVehicleCheckFromApi('token-sem-jwt')).resolves.toBe(true);
    await expect(hasWeeklyVehicleCheckFromApi(jwtFor('abc'))).resolves.toBe(true);
  });

  it('erro da API sobe para quem chamou decidir', async () => {
    listPromotorMileage.mockRejectedValue(new Error('API fora'));

    await expect(hasWeeklyVehicleCheckFromApi(jwtFor(42))).rejects.toThrow('API fora');
  });
});
