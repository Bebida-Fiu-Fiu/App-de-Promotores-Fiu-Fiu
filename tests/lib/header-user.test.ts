import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getPromotorMe, getPromotorFullNameByEmail } = vi.hoisted(() => ({
  getPromotorMe: vi.fn(),
  getPromotorFullNameByEmail: vi.fn(),
}));

vi.mock('@/lib/api/promotor', () => ({ getPromotorMe }));
vi.mock('@/lib/commercial', () => ({ getPromotorFullNameByEmail }));

import { getHeaderFullName, getVisitConfirmationFullName } from '@/lib/header-user';

describe('getHeaderFullName', () => {
  it('usa o nome do perfil da API', async () => {
    getPromotorMe.mockResolvedValue({ fullName: 'Ana da API' });

    await expect(getHeaderFullName('token', 'Ana do cookie')).resolves.toBe('Ana da API');
    expect(getPromotorMe).toHaveBeenCalledWith('token');
  });

  it('cai no nome da sessão quando a API não tem nome ou falha', async () => {
    getPromotorMe.mockResolvedValueOnce({ fullName: null });
    await expect(getHeaderFullName('token', 'Ana do cookie')).resolves.toBe('Ana do cookie');

    getPromotorMe.mockRejectedValueOnce(new Error('API fora'));
    await expect(getHeaderFullName('token', 'Ana do cookie')).resolves.toBe('Ana do cookie');
  });
});

describe('getVisitConfirmationFullName', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('com nome no perfil, não consulta o banco legado', async () => {
    getPromotorMe.mockResolvedValue({ fullName: 'Ana da API' });

    await expect(getVisitConfirmationFullName('token', 'ana@teste.local', null)).resolves.toBe('Ana da API');
    expect(getPromotorFullNameByEmail).not.toHaveBeenCalled();
  });

  it('sem nome na API nem na sessão, procura pelo e-mail', async () => {
    getPromotorMe.mockResolvedValue({ fullName: null });
    getPromotorFullNameByEmail.mockResolvedValue('Ana do banco');

    await expect(getVisitConfirmationFullName('token', 'ana@teste.local', null)).resolves.toBe('Ana do banco');
    expect(getPromotorFullNameByEmail).toHaveBeenCalledWith('ana@teste.local');
  });

  it('banco legado fora do ar não quebra a tela', async () => {
    getPromotorMe.mockRejectedValue(new Error('API fora'));
    getPromotorFullNameByEmail.mockRejectedValue(new Error('db fora'));

    await expect(getVisitConfirmationFullName('token', 'ana@teste.local', null)).resolves.toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});
