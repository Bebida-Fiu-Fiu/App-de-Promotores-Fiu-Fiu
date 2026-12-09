/**
 * Envio de visitas do navegador para o Next (`/api/promotor/visit`), que repassa
 * para a fiu-fiu-api. Classifica a resposta para a fila offline (FIUFIU-70).
 */
import { MESSAGES } from '@/lib/messages';
import type { PendingVisit, PendingVisitPayload } from '@/lib/offline/offline-storage';
import type { SendResult } from '@/lib/offline/pending-visit-sync';

export type VisitSubmitPayload = PendingVisitPayload & {
  isDraft: boolean;
  /** Só em visita nova: id gerado no aparelho, para a API não duplicar num reenvio. */
  clientVisitId?: string;
};

export function buildVisitSubmitFormData(payload: VisitSubmitPayload) {
  const formData = new FormData();
  // FIUFIU-69: a visita vai sem `beforeImages`/`afterImages`. A API trata os campos como
  // opcionais; numa edição, sem eles, mantém as fotos que uma visita antiga já tinha.
  formData.append(
    'payload',
    JSON.stringify({
      establishment: payload.establishment,
      visitDate: payload.visitDate,
      products: payload.products,
      observation: payload.observation,
      isDraft: payload.isDraft,
      ...(payload.clientVisitId ? { clientVisitId: payload.clientVisitId } : {}),
    })
  );

  return formData;
}

/** Status que valem uma nova tentativa automática (servidor fora do ar, limite de requisições...). */
function isRetryableStatus(status: number) {
  return status === 408 || status === 429 || status >= 500;
}

/** Envia uma visita (nova, ou edição com `visitId`) e diz o que aconteceu. */
export async function submitVisit(payload: VisitSubmitPayload, visitId?: number): Promise<SendResult> {
  let response: Response;

  try {
    response = await fetch(visitId ? `/api/promotor/visit/${visitId}` : '/api/promotor/visit', {
      method: visitId ? 'PUT' : 'POST',
      body: buildVisitSubmitFormData(payload),
    });
  } catch {
    // fetch só lança sem conexão (ou com o servidor inacessível).
    return { kind: 'retry', message: 'Sem conexão.' };
  }

  const body = (await response.json().catch(() => null)) as {
    success?: boolean;
    error?: string;
    visitId?: number;
    shouldRedirectToLogin?: boolean;
  } | null;

  if (response.ok && body?.success) {
    return { kind: 'sent', visitId: typeof body.visitId === 'number' ? body.visitId : null };
  }

  const message = body?.error || (response.ok ? MESSAGES.visit.saveFailed : `Erro ${response.status}.`);

  if (response.status === 401 || body?.shouldRedirectToLogin) {
    return { kind: 'unauthorized', message };
  }

  if (isRetryableStatus(response.status)) {
    return { kind: 'retry', message };
  }

  return { kind: 'rejected', message };
}

/** Envio de uma visita da fila offline: sempre visita nova, final, com o id do aparelho. */
export function sendQueuedVisit(visit: PendingVisit) {
  return submitVisit({ ...visit.payload, isDraft: false, clientVisitId: visit.localId });
}
