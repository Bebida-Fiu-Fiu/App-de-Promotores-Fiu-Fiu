import { redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { Alert } from '@/components/ui/alert';
import { PageHeader } from '@/components/ui/page-header';
import { AttendedStoresGrid } from '@/components/agenda/attended-stores-grid';
import { ApiError } from '@/lib/api/client';
import { filterAgendaEntriesByPromotor } from '@/lib/agenda-frequency';
import {
  listAllPromotorAgendas,
  listAllVisitsReportByPromotorId,
  listPromotorAgendaByPromotorId,
} from '@/lib/api/promotor';
import { getPromotorOpaqueIdFromSession, getSession } from '@/lib/auth';
import { MESSAGES } from '@/lib/messages';
import type { AttendedStore, PromotorVisit } from '@/types/promotor';

function getPromotorFilterValue(id: NonNullable<AttendedStore['promotorId']>) {
  return `id:${typeof id}:${encodeURIComponent(String(id))}`;
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; promotorId?: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const resolvedSearchParams = searchParams ? await searchParams : {};
  const query = resolvedSearchParams.q?.trim() ?? '';
  const selectedPromotorId = resolvedSearchParams.promotorId ?? '';

  let agendaEntries: AttendedStore[] = [];
  let allAgendaEntries: AttendedStore[] = [];
  const visitsByPromotor = new Map<string, PromotorVisit[]>();
  const unavailableVisitHistory = new Set<string>();
  let agendaUnavailableMessage: string | null = null;
  const currentPromotorId = getPromotorOpaqueIdFromSession(session);
  const isAdminView = session.user.role === 'comercial';
  const availablePromotors = new Map<string, { id: NonNullable<AttendedStore['promotorId']>; name: string }>();

  if (!isAdminView && currentPromotorId === null) {
    agendaUnavailableMessage = 'Não foi possível identificar o promotor da sessão para filtrar a agenda.';
  } else {
    try {
      // A lista de todos os promotores é restrita à equipe na API; o promotor busca só a própria agenda.
      allAgendaEntries = isAdminView
        ? await listAllPromotorAgendas(session.accessToken)
        : currentPromotorId === null
          ? []
          : await listPromotorAgendaByPromotorId(session.accessToken, currentPromotorId);
      for (const entry of allAgendaEntries) {
        if (entry.promotorId !== null) {
          availablePromotors.set(`${typeof entry.promotorId}:${String(entry.promotorId)}`, {
            id: entry.promotorId,
            name: entry.promotorName || `Promotor ${String(entry.promotorId)}`,
          });
        }
      }
      let entries = isAdminView
        ? allAgendaEntries
        : filterAgendaEntriesByPromotor(allAgendaEntries, currentPromotorId);

      if (isAdminView && selectedPromotorId) {
        entries = entries.filter((entry) =>
          selectedPromotorId === 'unassigned'
            ? entry.promotorId === null
            : entry.promotorId !== null &&
              getPromotorFilterValue(entry.promotorId) === selectedPromotorId
        );
      }

      agendaEntries = query
        ? entries.filter((entry) => {
            const normalizedQuery = query.toLocaleLowerCase('pt-BR');
            const haystack = [
              entry.nickname,
              entry.clientName,
              entry.fantasyName,
              entry.notes,
              entry.city,
              entry.state,
              entry.promotorName,
            ]
              .filter(Boolean)
              .join(' ')
              .toLocaleLowerCase('pt-BR');

            return haystack.includes(normalizedQuery);
          })
        : entries;

      const promotorIds = isAdminView
        ? Array.from(
            new Map(
              agendaEntries.flatMap((entry) =>
                entry.promotorId === null
                  ? []
                  : [[String(entry.promotorId), entry.promotorId] as const]
              )
            ).values()
          )
        : currentPromotorId === null
          ? []
          : [currentPromotorId];

      await Promise.all(
        promotorIds.map(async (promotorId) => {
          const promotorKey = String(promotorId);
          try {
            visitsByPromotor.set(
              promotorKey,
              await listAllVisitsReportByPromotorId(session.accessToken, promotorId)
            );
          } catch (error) {
            unavailableVisitHistory.add(promotorKey);
            console.error(`Agenda visit history lookup error for promotor ${promotorKey}:`, error);
          }
        })
      );
    } catch (error) {
      if (error instanceof ApiError && error.status >= 500) {
        agendaUnavailableMessage = `A API de lojas atendidas retornou um erro interno (HTTP ${error.status}). Tente novamente mais tarde.${error.requestId ? ` Informe o identificador ${error.requestId} ao suporte da API.` : ''}`;
      } else {
        agendaUnavailableMessage = 'Não foi possível carregar as lojas atendidas. Verifique a conexão e tente novamente.';
      }
      if (error instanceof ApiError) {
        console.error('Agenda lookup API error:', {
          status: error.status,
          code: error.code,
          requestId: error.requestId,
          message: error.message,
        });
      } else {
        console.error('Agenda lookup error:', error);
      }
    }
  }

  const content = (
    <AppPage session={session}>
      <section>
        <PageHeader light="Lojas e" strong="frequência de visitas" />
        <form
          className={`mt-6 grid gap-3 rounded-2xl border border-border bg-surface p-4 ${
            isAdminView
              ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]'
              : 'sm:grid-cols-[minmax(0,1fr)_auto]'
          }`}
        >
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Filtrar por apelido, cliente ou observação"
            className="min-h-12 rounded-xl border border-border-strong bg-surface px-3 text-base text-fg outline-none placeholder:text-fg-muted"
          />
          {isAdminView ? (
            <select
              name="promotorId"
              defaultValue={selectedPromotorId}
              aria-label="Filtrar por promotor"
              className="min-h-12 rounded-xl border border-border-strong bg-surface px-3 text-base text-fg outline-none"
            >
              <option value="">Todos os promotores e lojas sem responsável</option>
              <option value="unassigned">Sem promotor atribuido</option>
              {Array.from(
                new Map(
                  allAgendaEntries.flatMap((entry) =>
                    entry.promotorId === null
                      ? []
                      : [
                          [
                            `${typeof entry.promotorId}:${String(entry.promotorId)}`,
                            {
                              id: entry.promotorId,
                              name: entry.promotorName || `Promotor ${String(entry.promotorId)}`,
                            },
                          ] as const,
                        ]
                  )
                ).values()
              )
                .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
                .map((promotor) => (
                  <option
                    key={getPromotorFilterValue(promotor.id)}
                    value={getPromotorFilterValue(promotor.id)}
                  >
                    {promotor.name}
                  </option>
                ))}
            </select>
          ) : null}
          <button
            type="submit"
            className="rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-extrabold text-fg transition hover:bg-surface-muted uppercase tracking-wide"
          >
            Filtrar
          </button>
        </form>

        <div className="mt-6 space-y-4">
          {agendaUnavailableMessage ? (
            <Alert tone="danger">{agendaUnavailableMessage}</Alert>
          ) : null}

          {agendaEntries.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface px-4 py-6 text-sm text-fg-muted">
              <p>Nenhuma loja atendida encontrada para os filtros atuais.</p>
              {!isAdminView && <p className="mt-2 text-fg-muted">{MESSAGES.visit.storeNotFoundHint}</p>}
            </div>
          ) : (
            <AttendedStoresGrid
              canEdit={isAdminView}
              promotors={Array.from(availablePromotors.values())}
              entries={agendaEntries.map((entry) => {
                const promotorId = entry.promotorId;
                const promotorKey = promotorId === null ? '' : String(promotorId);
                return {
                  entry,
                  visits: visitsByPromotor.get(promotorKey) ?? [],
                  visitHistoryAvailable:
                    promotorId !== null && !unavailableVisitHistory.has(promotorKey),
                };
              })}
            />
          )}
          {agendaEntries.length > 0 ? (
            <aside
              aria-label="Legenda da frequência de visitas"
              className="rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-fg-muted sm:text-sm"
            >
              <p className="font-bold text-fg">Legenda da frequência</p>
              <p className="mt-1">
                <span className="font-semibold text-success">● Em dia</span>: mais de 3 dias restantes
                {' · '}
                <span className="font-semibold text-warning">● Prazo próximo</span>: vence em até 3 dias
                {' · '}
                <span className="font-semibold text-danger">● Prazo vencido</span>: passou da data limite
                {' · '}
                <span className="font-semibold text-primary">● Primeira visita</span>: sem visita anterior
              </p>
            </aside>
          ) : null}
        </div>
      </section>
    </AppPage>
  );

  return content;
}
