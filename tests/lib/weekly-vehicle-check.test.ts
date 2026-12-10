import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connect, query, release } = vi.hoisted(() => {
  const query = vi.fn();
  const release = vi.fn();
  return { query, release, connect: vi.fn(async () => ({ query, release })) };
});

// lib/db.ts exige DATABASE_URL ao ser importado; aqui só o pool importa.
vi.mock('@/lib/db', () => ({ pool: { connect } }));

import { getWeeklyVehicleCheckDateContext, hasWeeklyVehicleCheckForWeek } from '@/lib/weekly-vehicle-check';

/** Momento em UTC; o check-in usa a data de São Paulo (UTC-3, sem horário de verão). */
function at(isoUtc: string) {
  vi.setSystemTime(new Date(isoUtc));
}

describe('getWeeklyVehicleCheckDateContext (semana de domingo a sábado, fuso de São Paulo)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('numa quarta-feira, a semana vai do domingo anterior ao sábado seguinte', () => {
    at('2026-12-09T15:00:00Z'); // quarta, 12h em SP

    expect(getWeeklyVehicleCheckDateContext()).toEqual({
      dateKey: '2026-12-09',
      weekStartDateKey: '2026-12-06',
      weekEndDateKey: '2026-12-12',
    });
  });

  it('domingo começa uma semana nova', () => {
    at('2026-12-13T03:30:00Z'); // domingo, 00h30 em SP

    expect(getWeeklyVehicleCheckDateContext()).toMatchObject({
      dateKey: '2026-12-13',
      weekStartDateKey: '2026-12-13',
      weekEndDateKey: '2026-12-19',
    });
  });

  it('sábado 23h30 em SP ainda é a semana anterior, mesmo já sendo domingo em UTC', () => {
    at('2026-12-13T02:30:00Z'); // domingo 02h30 UTC = sábado 23h30 em SP

    expect(getWeeklyVehicleCheckDateContext()).toMatchObject({
      dateKey: '2026-12-12',
      weekStartDateKey: '2026-12-06',
      weekEndDateKey: '2026-12-12',
    });
  });

  it('semana que atravessa a virada do ano', () => {
    at('2026-12-31T15:00:00Z'); // quinta

    expect(getWeeklyVehicleCheckDateContext()).toMatchObject({
      weekStartDateKey: '2026-12-27',
      weekEndDateKey: '2027-01-02',
    });
  });
});

describe('hasWeeklyVehicleCheckForWeek (consulta legada no Postgres)', () => {
  it('procura registro do promotor entre o início e o fim da semana e libera a conexão', async () => {
    query.mockResolvedValueOnce({ rowCount: 1 });

    await expect(hasWeeklyVehicleCheckForWeek(42, '2026-12-06', '2026-12-12')).resolves.toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('vehicle_mileage_checks'), [42, '2026-12-06', '2026-12-12']);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('sem registro devolve false e libera a conexão mesmo com erro', async () => {
    query.mockResolvedValueOnce({ rowCount: 0 });
    await expect(hasWeeklyVehicleCheckForWeek(42, 'a', 'b')).resolves.toBe(false);

    query.mockRejectedValueOnce(new Error('db fora'));
    await expect(hasWeeklyVehicleCheckForWeek(42, 'a', 'b')).rejects.toThrow('db fora');
    expect(release).toHaveBeenCalledTimes(2);
  });
});
