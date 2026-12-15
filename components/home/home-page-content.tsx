import Link from 'next/link';

import { StoresToVisit } from '@/components/home/stores-to-visit';
import { VisitList } from '@/components/home/visitList';
import { AppPage } from '@/components/layout/app-page';
import { buttonClasses } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';

import { OfflineStatusBar } from '@/components/offline/offline-status-bar';
import { loadStoresToVisit } from '@/lib/home-agenda';
import { loadHomeVisitsPage, VISITS_PAGE_SIZE } from '@/lib/home-visits';
import type { SessionData } from '@/types/auth';

type HomePageContentProps = {
  session: SessionData;
  page: number;
  search: string;
};

export async function HomePageContent({ session, page, search }: HomePageContentProps) {
  const isPromotor = session.user.role === 'promotor';
  // "Para visitar" só no topo da home sem busca: na busca, o foco é a lista.
  const showStoresToVisit = isPromotor && page === 1 && !search;
  const [{ visits, drafts, hasNextPage, totalVisits, loadError }, storesToVisit] = await Promise.all([
    loadHomeVisitsPage(session, page, search),
    showStoresToVisit ? loadStoresToVisit(session) : null,
  ]);

  return (
    <AppPage session={session}>
      <PageHeader
        eyebrow="Painel de visitas"
        light="Visitas"
        description="Acompanhe rascunhos e relatórios recentes em uma lista mais clara e rápida de usar."
        actions={
          <Link href="/visitas/nova" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
            Nova Visita
          </Link>
        }
      />
      {isPromotor && <OfflineStatusBar owner={session.user.email} />}
      {storesToVisit && <StoresToVisit stores={storesToVisit.stores} loadError={storesToVisit.loadError} />}
      <VisitList
        visits={visits}
        drafts={drafts}
        page={page}
        search={search}
        hasNextPage={hasNextPage}
        totalVisits={totalVisits}
        pageSize={VISITS_PAGE_SIZE}
        loadError={loadError}
      />
    </AppPage>
  );
}
