import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildVisitSubmitFormData, submitVisit } from '@/lib/offline/visit-sender';

const PAYLOAD = {
  establishment: 500,
  visitDate: '2026-12-09',
  products: [{ name: 'Cajazinha', quantity: 2, unit: 'unidade' as const, expirationDate: 'indefinido' }],
  observation: null,
  isDraft: false,
};

function readPayload(formData: FormData) {
  return JSON.parse(String(formData.get('payload'))) as Record<string, unknown>;
}

function stubResponse(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildVisitSubmitFormData', () => {
  it('manda o clientVisitId só quando informado, e nunca campos de foto', () => {
    expect(readPayload(buildVisitSubmitFormData({ ...PAYLOAD, clientVisitId: 'abc12345-id' }))).toEqual({
      establishment: 500,
      visitDate: '2026-12-09',
      products: PAYLOAD.products,
      observation: null,
      isDraft: false,
      clientVisitId: 'abc12345-id',
    });
    expect(readPayload(buildVisitSubmitFormData(PAYLOAD))).not.toHaveProperty('clientVisitId');
  });
});

describe('submitVisit', () => {
  it('visita nova vai por POST; edição por PUT no id', async () => {
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () => new Response(JSON.stringify({ success: true, visitId: 9 }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await submitVisit(PAYLOAD);
    await submitVisit(PAYLOAD, 9);

    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
      ['/api/promotor/visit', 'POST'],
      ['/api/promotor/visit/9', 'PUT'],
    ]);
  });

  it('classifica as respostas para a fila offline', async () => {
    stubResponse(200, { success: true, visitId: 9 });
    expect(await submitVisit(PAYLOAD)).toEqual({ kind: 'sent', visitId: 9 });

    stubResponse(401, { success: false, error: 'Sessão expirada', shouldRedirectToLogin: true });
    expect(await submitVisit(PAYLOAD)).toEqual({ kind: 'unauthorized', message: 'Sessão expirada' });

    stubResponse(503, { success: false, error: 'Indisponível' });
    expect(await submitVisit(PAYLOAD)).toEqual({ kind: 'retry', message: 'Indisponível' });

    stubResponse(400, { success: false, error: 'Establishment not found' });
    expect(await submitVisit(PAYLOAD)).toEqual({ kind: 'rejected', message: 'Establishment not found' });
  });

  it('sem conexão (fetch lança) fica para nova tentativa', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));

    expect(await submitVisit(PAYLOAD)).toEqual({ kind: 'retry', message: 'Sem conexão.' });
  });
});
