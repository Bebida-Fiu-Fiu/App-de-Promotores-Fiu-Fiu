import 'server-only';

import { redirect } from 'next/navigation';

import { selectStoresToVisit, type StoreToVisit } from '@/lib/agenda-today';
import { ApiError } from '@/lib/api/client';
import { listAllVisitsReportByPromotorId, listPromotorAgendaByPromotorId } from '@/lib/api/promotor';
import { getPromotorOpaqueIdFromSession, SESSION_EXPIRED_PATH } from '@/lib/auth';
import type { SessionData } from '@/types/auth';
import type { PromotorVisit } from '@/types/promotor';

export const STORES_TO_VISIT_ERROR = 'Não foi possível carregar as lojas para visitar. Veja a Agenda.';

export type StoresToVisitResult = {
  stores: StoreToVisit[];
  loadError: string | null;
};

/**
 * Lojas da agenda do promotor que pedem visita agora (FIUFIU-38). O status usa o
 * histórico de visitas, como na tela da agenda; se o histórico falhar, usa a data
 * guardada na própria loja.
 */
export async function loadStoresToVisit(session: SessionData, today = new Date()): Promise<StoresToVisitResult> {
  const promotorId = getPromotorOpaqueIdFromSession(session);

  if (promotorId === null) {
    return { stores: [], loadError: STORES_TO_VISIT_ERROR };
  }

  try {
    const [stores, history] = await Promise.all([
      listPromotorAgendaByPromotorId(session.accessToken, promotorId),
      listAllVisitsReportByPromotorId(session.accessToken, promotorId).then(
        (visits): PromotorVisit[] | null => visits,
        (error: unknown) => {
          if (error instanceof ApiError && error.status === 401) throw error;
          console.error('Home stores-to-visit history error:', error);
          return null;
        }
      ),
    ]);

    return {
      stores: selectStoresToVisit({
        stores,
        visits: history ?? [],
        promotorId,
        visitHistoryAvailable: history !== null,
        today,
      }),
      loadError: null,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect(SESSION_EXPIRED_PATH);
    }

    console.error('Home stores-to-visit error:', error);
    return { stores: [], loadError: STORES_TO_VISIT_ERROR };
  }
}
