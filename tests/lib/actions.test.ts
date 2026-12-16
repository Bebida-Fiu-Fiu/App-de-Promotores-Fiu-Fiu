import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import type { AttendedStore } from '@/types/promotor';

const revalidatePath = vi.fn();
const clearSession = vi.fn();
const createSession = vi.fn();
const getSession = vi.fn();
const signInPromotor = vi.fn();
const signUpPromotor = vi.fn();
const getPromotorMe = vi.fn();
const createPromotorVisit = vi.fn();
const listPromotorAgendaByPromotorId = vi.fn();
const updatePromotorAgendaEntry = vi.fn();
const updatePromotorVisit = vi.fn();
const deleteDraftVisit = vi.fn();
const createPromotorMileage = vi.fn();
const deletePromotorAgendaEntry = vi.fn();
const createCommercialVisit = vi.fn();
const updateCommercialVisit = vi.fn();
const requestApiPasswordRecovery = vi.fn();
const verifyApiRecoveryCode = vi.fn();
const resetApiPassword = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath,
}));

vi.mock('@/lib/auth', () => ({
  clearSession,
  createSession,
  getAppEntryPath: vi.fn((role: string) => (role === 'comercial' ? '/comercial' : '/checkin')),
  getHomePath: vi.fn((role: string) => (role === 'comercial' ? '/comercial' : '/promotor')),
  getPromotorOpaqueIdFromSession: vi.fn(
    (session: { user: { id: string | number | null } } | null) => session?.user.id ?? null
  ),
  getSession,
}));

vi.mock('@/lib/db', () => ({
  pool: {
    connect: vi.fn(),
  },
}));

vi.mock('@/lib/api/promotor', () => ({
  createPromotorMileage,
  listPromotorAgendaByPromotorId,
  updatePromotorAgendaEntry,
  createPromotorVisit,
  deleteDraftVisit,
  deletePromotorAgendaEntry,
  getPromotorMe,
  signInPromotor,
  signUpPromotor,
  updatePromotorVisit,
  requestApiPasswordRecovery,
  verifyApiRecoveryCode,
  resetApiPassword,
}));

vi.mock('@/lib/api/comercial', () => ({
  createCommercialVisit,
  updateCommercialVisit,
}));

const attendedStore: AttendedStore = {
  id: '0009',
  promotorId: '00017',
  promotorName: 'Promotor Teste',
  promotorEmail: null,
  clientId: '00042',
  clientName: 'Mercado Central',
  fantasyName: 'Central',
  city: 'Sao Paulo',
  state: 'SP',
  nickname: 'Loja Centro',
  notes: 'Observacao atual',
  document: '123456789',
  address: 'Rua Um',
  addressNumber: null,
  neighborhood: 'Centro',
  daysBetweenVisits: 7,
  lastVisitDate: null,
  createdAt: null,
  updatedAt: null,
};

describe('actions flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('searches attended stores from the promoter agenda API and matches nickname without changing IDs', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'promotor@fiu-fiu.com',
        fullName: 'Promotor Teste',
        role: 'promotor',
      },
    });
    listPromotorAgendaByPromotorId.mockResolvedValue([
      {
        id: '0009',
        clientId: '00042',
        promotorId: '00017',
        promotorName: 'Promotor Teste',
        promotorEmail: null,
        clientName: 'Mercado Central',
        fantasyName: 'Central',
        city: 'Sao Paulo',
        state: 'SP',
        nickname: 'Loja São Paulo',
        notes: null,
        document: '12.345.678/0001-90',
        address: 'Rua Um',
        addressNumber: null,
        neighborhood: 'Centro',
        daysBetweenVisits: 7,
        lastVisitDate: null,
        createdAt: null,
        updatedAt: null,
      },
      {
        id: '0010',
        clientId: null,
        promotorId: '00017',
        promotorName: 'Promotor Teste',
        promotorEmail: null,
        clientName: '',
        fantasyName: '',
        city: '',
        state: '',
        nickname: 'Loja sem cliente',
        notes: null,
        document: '',
        address: '',
        addressNumber: null,
        neighborhood: '',
        daysBetweenVisits: 7,
        lastVisitDate: null,
        createdAt: null,
        updatedAt: null,
      },
    ]);

    const { searchClients } = await import('@/lib/actions');
    const result = await searchClients({ clientName: 'sao paulo' }, 'agenda');

    expect(listPromotorAgendaByPromotorId).toHaveBeenCalledWith('session-token', '00017');
    expect(result).toEqual({
      success: true,
      clients: [
        {
          id: '00042',
          nickname: 'Loja São Paulo',
          client_name: 'Mercado Central',
          fantasy_name: 'Central',
          document: '12.345.678/0001-90',
          city: 'Sao Paulo',
          address: 'Rua Um',
          address_number: null,
          neighborhood: 'Centro',
          state: 'SP',
        },
      ],
    });
  });

  it('patches only changed attended-store fields and returns the API store', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'comercial@fiu-fiu.com',
        fullName: 'Equipe Comercial',
        role: 'comercial',
      },
    });
    const updatedStore = { ...attendedStore, nickname: 'Loja Nova', daysBetweenVisits: 14 };
    updatePromotorAgendaEntry.mockResolvedValue(updatedStore);

    const { updateAgendaEntry } = await import('@/lib/actions');
    const result = await updateAgendaEntry(
      '0009',
      { nickname: ' Loja Nova ', daysBetweenVisits: 14 },
      attendedStore
    );

    expect(result).toEqual({ success: true, store: updatedStore });
    expect(updatePromotorAgendaEntry).toHaveBeenCalledWith(
      'session-token',
      '0009',
      { nickname: 'Loja Nova', daysBetweenVisits: 14 },
      attendedStore
    );
    expect(revalidatePath).toHaveBeenCalledWith('/agenda');
  });

  it('sends null explicitly when unlinking the client and promoter', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'comercial@fiu-fiu.com',
        fullName: 'Equipe Comercial',
        role: 'comercial',
      },
    });
    updatePromotorAgendaEntry.mockResolvedValue({
      ...attendedStore,
      clientId: null,
      promotorId: null,
    });

    const { updateAgendaEntry } = await import('@/lib/actions');
    const result = await updateAgendaEntry(
      '0009',
      { clientId: null, promotorId: null },
      attendedStore
    );

    expect(result.success).toBe(true);
    expect(updatePromotorAgendaEntry).toHaveBeenCalledWith(
      'session-token',
      '0009',
      { clientId: null, promotorId: null },
      attendedStore
    );
  });

  it('rejects empty nicknames and invalid frequencies before calling the API', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'comercial@fiu-fiu.com',
        fullName: 'Equipe Comercial',
        role: 'comercial',
      },
    });
    const { updateAgendaEntry } = await import('@/lib/actions');

    const emptyNickname = await updateAgendaEntry('0009', { nickname: '  ' }, attendedStore);
    const invalidFrequency = await updateAgendaEntry(
      '0009',
      { daysBetweenVisits: 0 },
      attendedStore
    );

    expect(emptyNickname).toMatchObject({
      success: false,
      error: expect.stringContaining('apelido'),
    });
    expect(invalidFrequency).toMatchObject({
      success: false,
      error: expect.stringContaining('inteiro positivo'),
    });
    expect(updatePromotorAgendaEntry).not.toHaveBeenCalled();
  });

  // FIUFIU-39: a mensagem vem da API (campo message, em pt-BR); o app não traduz por status.
  it.each([
    [400, 'VALIDATION_ERROR', 'Dados inválidos. Confira os campos informados.'],
    [404, 'ATTENDED_STORE_NOT_FOUND', 'Loja atendida não encontrada.'],
    [409, 'CLIENT_ALREADY_ATTENDED', 'Este cliente já está vinculado a uma loja atendida.'],
    [500, 'INTERNAL_ERROR', 'Erro interno. Tente novamente em instantes.'],
  ])('shows the API message for PATCH HTTP %i (%s)', async (status, code, message) => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'comercial@fiu-fiu.com',
        fullName: 'Equipe Comercial',
        role: 'comercial',
      },
    });
    updatePromotorAgendaEntry.mockRejectedValue(new ApiError(message, status, { code, message }));

    const { updateAgendaEntry } = await import('@/lib/actions');
    const result = await updateAgendaEntry('0009', { nickname: 'Loja Atualizada' }, attendedStore);

    expect(result).toEqual({ success: false, error: message });
  });

  it('uses the app fallback when the error is not in the API format (e.g. gateway 502)', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: '00017',
        email: 'comercial@fiu-fiu.com',
        fullName: 'Equipe Comercial',
        role: 'comercial',
      },
    });
    updatePromotorAgendaEntry.mockRejectedValue(new ApiError('Bad Gateway', 502, { message: 'Bad Gateway' }));

    const { updateAgendaEntry } = await import('@/lib/actions');
    const result = await updateAgendaEntry('0009', { nickname: 'Loja Atualizada' }, attendedStore);

    expect(result).toEqual({ success: false, error: 'Não foi possível atualizar a loja atendida.' });
  });

  it('stores the exact token returned by login and replaces the session cookies', async () => {
    signInPromotor.mockResolvedValue({
      accessToken: 'Bearer access-token-from-login',
      user: {
        id: 10,
        email: 'promotor@fiu-fiu.com',
        fullName: 'Promotor Login',
        role: 'promotor',
      },
    });
    getPromotorMe.mockResolvedValue({
      id: 10,
      email: 'promotor@fiu-fiu.com',
      fullName: 'Promotor Login',
      role: 'promotor',
    });

    const { login } = await import('@/lib/actions');
    const result = await login({
      email: 'promotor@fiu-fiu.com',
      password: '123456',
    });

    expect(result).toEqual({
      success: true,
      homePath: '/checkin',
    });
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(createSession).toHaveBeenCalledWith({
      accessToken: 'Bearer access-token-from-login',
      user: expect.objectContaining({
        email: 'promotor@fiu-fiu.com',
      }),
    });
    expect(clearSession.mock.invocationCallOrder[0]).toBeLessThan(
      createSession.mock.invocationCallOrder[0]
    );
  });

  it('signUp ignores any role sent by the browser and uses the one from /promotor/me (FIUFIU-33)', async () => {
    signUpPromotor.mockResolvedValue({
      accessToken: 'token-signup',
      user: { id: 11, email: 'novo@fiu-fiu.com', fullName: 'Novo Usuario', role: 'comercial' },
    });
    getPromotorMe.mockResolvedValue({ id: 11, email: 'novo@fiu-fiu.com', fullName: 'Novo Usuario', role: 'promotor' });

    const { signUp } = await import('@/lib/actions');
    const result = await signUp({
      fullName: 'Novo Usuario',
      email: 'novo@fiu-fiu.com',
      password: '123456',
      confirmPassword: '123456',
      role: 'comercial',
    } as Parameters<typeof signUp>[0]);

    expect(result).toEqual({ success: true, homePath: '/checkin' });
    expect(signUpPromotor.mock.calls[0][0]).not.toHaveProperty('role');
    expect(createSession).toHaveBeenCalledWith({
      accessToken: 'token-signup',
      user: expect.objectContaining({ role: 'promotor' }),
    });
  });

  it('login falls back to the least privileged role when /promotor/me fails', async () => {
    signInPromotor.mockResolvedValue({
      accessToken: 'token-login',
      user: { id: 12, email: 'x@fiu-fiu.com', fullName: 'X', role: 'comercial' },
    });
    getPromotorMe.mockRejectedValue(new ApiError('down', 503));

    const { login } = await import('@/lib/actions');
    await login({ email: 'x@fiu-fiu.com', password: '123456' });

    expect(createSession).toHaveBeenCalledWith({
      accessToken: 'token-login',
      user: expect.objectContaining({ role: 'promotor' }),
    });
  });

  it('creates a visit with the current session token and normalized payload', async () => {
    getSession.mockResolvedValue({
      accessToken: 'session-token',
      user: {
        id: 20,
        email: 'promotor@fiu-fiu.com',
        fullName: 'Promotor Visita',
        role: 'promotor',
      },
    });

    createPromotorVisit.mockResolvedValue({ id: 55 });

    const { createVisit } = await import('@/lib/actions');
    const result = await createVisit({
      establishment: 999,
      visitDate: '2026-05-20',
      products: [
        {
          name: 'ICE Cajalemon',
          quantity: 4,
          unit: 'pack',
          expirationDate: '2026-06-10',
        },
      ],
      observation: 'Cadastro via teste',
      isDraft: false,
    });

    expect(result).toEqual({
      success: true,
      visitId: 55,
    });
    expect(createPromotorVisit).toHaveBeenCalledWith(
      'session-token',
      expect.objectContaining({
        establishment: 999,
        visitDate: '2026-05-20',
        observation: 'Cadastro via teste',
        isDraft: false,
      })
    );
    // FIUFIU-69: a visita vai sem fotos.
    const [, sentPayload] = createPromotorVisit.mock.calls[0];
    expect(sentPayload).not.toHaveProperty('beforeImages');
    expect(sentPayload).not.toHaveProperty('afterImages');
    expect(revalidatePath).toHaveBeenCalledWith('/visitas/nova');
  });

  it('clears the session and requests login again when visit creation returns 401', async () => {
    getSession.mockResolvedValue({
      accessToken: 'expired-token',
      user: {
        id: 21,
        email: 'promotor@fiu-fiu.com',
        fullName: 'Promotor Expirado',
        role: 'promotor',
      },
    });
    const message = 'Sessão inválida ou expirada. Entre novamente.';
    createPromotorVisit.mockRejectedValue(new ApiError(message, 401, { code: 'INVALID_TOKEN', message }));

    const { createVisit } = await import('@/lib/actions');
    const result = await createVisit({
      establishment: 999,
      visitDate: '2026-05-20',
      products: [],
      observation: null,
      isDraft: false,
    });

    expect(result).toEqual({
      success: false,
      error: 'Sessão inválida ou expirada. Entre novamente.',
      shouldRedirectToLogin: true,
    });
    expect(clearSession).toHaveBeenCalledTimes(1);
  });

  it('saves a visit draft with the active session token', async () => {
    getSession.mockResolvedValue({
      accessToken: 'draft-token',
      user: {
        id: 22,
        email: 'promotor@fiu-fiu.com',
        fullName: 'Promotor Rascunho',
        role: 'promotor',
      },
    });
    createPromotorVisit.mockResolvedValue({ id: 77 });

    const { saveVisitDraft } = await import('@/lib/actions');
    const result = await saveVisitDraft({
      establishment: 321,
      visitDate: '2026-05-20',
      products: [
        {
          name: 'ICE Cajalemon',
          quantity: 0,
          unit: 'pack',
          expirationDate: 'indefinido',
        },
      ],
      observation: 'Rascunho',
      isDraft: true,
    });

    expect(result).toEqual({
      success: true,
      visitId: 77,
    });
    expect(createPromotorVisit).toHaveBeenCalledWith(
      'draft-token',
      expect.objectContaining({
        isDraft: true,
      })
    );
  });

  describe('password recovery flows', () => {
    it('requests recovery code successfully', async () => {
      requestApiPasswordRecovery.mockResolvedValue(true);
      const { requestPasswordRecovery } = await import('@/lib/actions');
      const result = await requestPasswordRecovery('promotor@example.com');
      expect(result).toEqual({ success: true });
      expect(requestApiPasswordRecovery).toHaveBeenCalledWith('promotor@example.com');
    });

    it('returns error when request recovery code validation fails', async () => {
      const { requestPasswordRecovery } = await import('@/lib/actions');
      const result = await requestPasswordRecovery('invalid-email');
      expect(result).toEqual({ success: false, error: 'E-mail inválido.' });
      expect(requestApiPasswordRecovery).not.toHaveBeenCalled();
    });

    it('verifies recovery code successfully', async () => {
      verifyApiRecoveryCode.mockResolvedValue({ valid: true });
      const { verifyRecoveryCode } = await import('@/lib/actions');
      const result = await verifyRecoveryCode('promotor@example.com', '123456');
      expect(result).toEqual({ success: true, error: null });
      expect(verifyApiRecoveryCode).toHaveBeenCalledWith('promotor@example.com', '123456');
    });

    it('returns error when verify recovery code is invalid', async () => {
      verifyApiRecoveryCode.mockResolvedValue({ valid: false });
      const { verifyRecoveryCode } = await import('@/lib/actions');
      const result = await verifyRecoveryCode('promotor@example.com', '111111');
      expect(result).toEqual({ success: false, error: 'Código inválido ou expirado.' });
    });

    it('resets password successfully when valid', async () => {
      resetApiPassword.mockResolvedValue(true);
      const { resetPassword } = await import('@/lib/actions');
      const result = await resetPassword({
        email: 'promotor@example.com',
        code: '123456',
        password: 'NewSecurePass123',
        confirmPassword: 'NewSecurePass123',
      });
      expect(result).toEqual({ success: true });
      expect(resetApiPassword).toHaveBeenCalledWith({
        email: 'promotor@example.com',
        code: '123456',
        password: 'NewSecurePass123',
        confirmPassword: 'NewSecurePass123',
      });
    });

    it('returns error when reset password is too short (< 8 chars)', async () => {
      const { resetPassword } = await import('@/lib/actions');
      const result = await resetPassword({
        email: 'promotor@example.com',
        code: '123456',
        password: 'short',
        confirmPassword: 'short',
      });
      expect(result.success).toBe(false);
      expect(result.error).toContain('A senha deve ter pelo menos 8 caracteres');
    });

    it('returns error when reset passwords mismatch', async () => {
      const { resetPassword } = await import('@/lib/actions');
      const result = await resetPassword({
        email: 'promotor@example.com',
        code: '123456',
        password: 'NewSecurePass123',
        confirmPassword: 'DifferentPass123',
      });
      expect(result).toEqual({ success: false, error: 'As senhas não coincidem' });
    });
  });
});
