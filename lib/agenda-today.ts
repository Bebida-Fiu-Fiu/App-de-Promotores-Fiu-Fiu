/**
 * "Para visitar" da home do promotor (FIUFIU-38): quais lojas da agenda pedem
 * visita agora e o link que já abre a visita com a loja escolhida.
 * Mesmas regras de status da tela da agenda (`lib/agenda-frequency.ts`).
 */
import {
  calculateAgendaVisitStatus,
  getMostRecentAgendaVisitDate,
  type AgendaVisitStatus,
} from '@/lib/agenda-frequency';
import type { OpaqueId } from '@/types/auth';
import type { AttendedStore, PromotorVisit } from '@/types/promotor';

export type StoreToVisit = {
  store: AttendedStore & { clientId: OpaqueId };
  status: AgendaVisitStatus;
};

const STATUS_ORDER: Record<AgendaVisitStatus['kind'], number> = {
  overdue: 0,
  upcoming: 1,
  'first-visit': 2,
  'on-time': 3,
  unavailable: 4,
};

/**
 * Lojas vencidas, com prazo próximo e nunca visitadas, nessa ordem: a mais
 * atrasada primeiro, depois a que vence antes. Lojas sem cliente vinculado ficam
 * de fora (não dá para registrar visita nelas).
 */
export function selectStoresToVisit({
  stores,
  visits,
  promotorId,
  visitHistoryAvailable,
  today = new Date(),
}: {
  stores: AttendedStore[];
  visits: PromotorVisit[];
  promotorId: OpaqueId;
  visitHistoryAvailable: boolean;
  today?: Date;
}): StoreToVisit[] {
  return stores
    .flatMap((store): StoreToVisit[] => {
      if (store.clientId === null) {
        return [];
      }

      const lastVisitDate = getMostRecentAgendaVisitDate(visits, promotorId, store.clientId, store.lastVisitDate, [
        store.nickname,
        store.clientName,
        store.fantasyName,
      ]);
      const status = calculateAgendaVisitStatus({
        lastVisitDate,
        daysBetweenVisits: store.daysBetweenVisits,
        today,
        visitHistoryAvailable: visitHistoryAvailable || Boolean(store.lastVisitDate),
      });

      if (status.kind !== 'overdue' && status.kind !== 'upcoming' && status.kind !== 'first-visit') {
        return [];
      }

      return [{ store: { ...store, clientId: store.clientId }, status }];
    })
    .sort((left, right) => {
      const byKind = STATUS_ORDER[left.status.kind] - STATUS_ORDER[right.status.kind];
      if (byKind !== 0) return byKind;

      if (left.status.kind === 'overdue') {
        return (right.status.daysOverdue ?? 0) - (left.status.daysOverdue ?? 0);
      }

      if (left.status.kind === 'upcoming') {
        return (left.status.daysRemaining ?? 0) - (right.status.daysRemaining ?? 0);
      }

      return left.store.nickname.localeCompare(right.store.nickname, 'pt-BR');
    });
}

/** Texto curto do prazo para o card. */
export function describeStoreToVisit(status: AgendaVisitStatus) {
  if (status.kind === 'overdue') {
    const days = status.daysOverdue ?? 0;
    return days === 1 ? 'Vencida há 1 dia' : `Vencida há ${days} dias`;
  }

  if (status.kind === 'upcoming') {
    const days = status.daysRemaining ?? 0;
    if (days === 0) return 'Vence hoje';
    return days === 1 ? 'Vence amanhã' : `Vence em ${days} dias`;
  }

  return 'Primeira visita';
}

/**
 * Link de "Iniciar visita": abre `/visitas/nova` com a loja já escolhida. Os
 * parâmetros são os que a página (e, sem sinal, o próprio formulário) leem.
 */
export function buildStartVisitHref(store: AttendedStore & { clientId: OpaqueId }) {
  const params = new URLSearchParams({
    clientId: String(store.clientId),
    nickname: store.nickname,
    clientName: store.clientName || store.fantasyName || store.nickname,
    fantasyName: store.fantasyName,
    document: store.document,
    city: store.city,
    address: store.address,
    neighborhood: store.neighborhood,
    state: store.state,
  });

  if (store.addressNumber) {
    params.set('addressNumber', store.addressNumber);
  }

  return `/visitas/nova?${params.toString()}`;
}
