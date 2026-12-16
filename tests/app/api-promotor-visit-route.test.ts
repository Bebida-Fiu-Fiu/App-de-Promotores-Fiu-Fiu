import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

const { getSession, clearSession, apiRequestWithMeta, revalidatePath } = vi.hoisted(() => ({
  getSession: vi.fn(),
  clearSession: vi.fn(),
  apiRequestWithMeta: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getSession, clearSession }));
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiRequestWithMeta,
}));

import { POST } from '@/app/api/promotor/visit/route';
import { PUT } from '@/app/api/promotor/visit/[visitId]/route';

const SESSION = {
  accessToken: 'token-abc',
  user: { id: 42, email: 'ana@teste.local', fullName: 'Ana', role: 'promotor' as const },
};

function visitRequest(method: 'POST' | 'PUT', payload: Record<string, unknown> = { establishment: 500 }) {
  const body = new FormData();
  body.append('payload', JSON.stringify(payload));
  return new Request('http://app.local/api/promotor/visit', { method, body });
}

function params(visitId: string) {
  return { params: Promise.resolve({ visitId }) };
}

beforeEach(() => {
  getSession.mockResolvedValue(SESSION);
});

describe('POST /api/promotor/visit', () => {
  it('repassa o multipart para a API com o token e devolve o id da visita', async () => {
    apiRequestWithMeta.mockResolvedValue({ data: { visit: { id: 77 } } });

    const response = await POST(visitRequest('POST', { establishment: 500, clientVisitId: 'abc12345-id' }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, visitId: 77 });
    const [path, init] = apiRequestWithMeta.mock.calls[0];
    expect(path).toBe('/promotor/visit');
    expect(init).toMatchObject({ method: 'POST', token: 'token-abc' });
    expect(JSON.parse(String((init.body as FormData).get('payload')))).toEqual({
      establishment: 500,
      clientVisitId: 'abc12345-id',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/promotor');
    expect(revalidatePath).toHaveBeenCalledWith('/visitas/77');
  });

  it('reenvio de visita offline (API responde 200 duplicate) também é sucesso', async () => {
    apiRequestWithMeta.mockResolvedValue({ data: { visit: { id: 31 }, duplicate: true } });

    const response = await POST(visitRequest('POST'));

    expect(await response.json()).toEqual({ success: true, visitId: 31 });
  });

  it('sem sessão responde 401 pedindo login, sem chamar a API', async () => {
    getSession.mockResolvedValue(null);

    const response = await POST(visitRequest('POST'));

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ success: false, shouldRedirectToLogin: true });
    expect(apiRequestWithMeta).not.toHaveBeenCalled();
  });

  it('API recusa a sessão: limpa a sessão e pede login', async () => {
    apiRequestWithMeta.mockRejectedValue(new ApiError('Invalid access token', 401));

    const response = await POST(visitRequest('POST'));

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ shouldRedirectToLogin: true });
    expect(clearSession).toHaveBeenCalledTimes(1);
  });

  it('erro da API mantém o status (a fila offline decide se tenta de novo)', async () => {
    const message = 'Estabelecimento não encontrado.';
    apiRequestWithMeta.mockRejectedValueOnce(
      new ApiError(message, 400, { code: 'ESTABLISHMENT_NOT_FOUND', message })
    );
    let response = await POST(visitRequest('POST'));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: message });

    apiRequestWithMeta.mockRejectedValueOnce(new ApiError('', 503));
    response = await POST(visitRequest('POST'));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ success: false, error: 'Não foi possível salvar a visita.' });
  });

  it('falha inesperada vira 500 com mensagem padrão', async () => {
    apiRequestWithMeta.mockRejectedValue(new TypeError('fetch failed'));

    const response = await POST(visitRequest('POST'));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ success: false, error: 'Não foi possível salvar a visita.' });
  });
});

describe('PUT /api/promotor/visit/[visitId]', () => {
  it('atualiza a visita do id da URL', async () => {
    apiRequestWithMeta.mockResolvedValue({ data: { visit: { id: 9 } } });

    const response = await PUT(visitRequest('PUT', { observation: 'nova' }), params('9'));

    expect(await response.json()).toEqual({ success: true, visitId: 9 });
    expect(apiRequestWithMeta).toHaveBeenCalledWith('/promotor/visit/9', expect.objectContaining({ method: 'PUT' }));
    expect(revalidatePath).toHaveBeenCalledWith('/visitas/9/editar');
  });

  it('API sem o id na resposta: usa o da URL', async () => {
    apiRequestWithMeta.mockResolvedValue({ data: {} });

    const response = await PUT(visitRequest('PUT'), params('9'));

    expect(await response.json()).toEqual({ success: true, visitId: 9 });
  });

  it('id inválido responde 400 sem chamar a API', async () => {
    for (const visitId of ['abc', '0', '-3']) {
      const response = await PUT(visitRequest('PUT'), params(visitId));
      expect(response.status).toBe(400);
    }
    expect(apiRequestWithMeta).not.toHaveBeenCalled();
  });

  it('API recusa a sessão: limpa a sessão e pede login', async () => {
    apiRequestWithMeta.mockRejectedValue(new ApiError('Invalid access token', 401));

    const response = await PUT(visitRequest('PUT'), params('9'));

    expect(response.status).toBe(401);
    expect(clearSession).toHaveBeenCalledTimes(1);
  });
});
