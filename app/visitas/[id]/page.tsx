import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { CopyVisitButton } from '@/components/visits/copy-visit-button';
import { DeleteDraftButton } from '@/components/visits/delete-draft-button';
import { VisitImageThumbnailGallery } from '@/components/visits/visit-image-thumbnail-gallery';
import { getHomePath, getSession } from '@/lib/auth';
import { getVisitById } from '@/lib/api/promotor';
import { getVisitConfirmationFullName } from '@/lib/header-user';
import { formatVisitCopyText } from '@/lib/visit-copy';
import type { OpaqueId, PromotorVisitProduct } from '@/types/promotor';
import { MESSAGES } from '@/lib/messages';

const INDEFINITE_EXPIRATION_PRODUCTS = new Set(
  [
    'Cajazinha',
    'Abacaxi Cortelã',
    'Tangerina com Acerola',
    'Pomar',
    'Pitaya com Melancia',
  ].map((productName) => productName.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
);

function normalizeProductName(productName: string) {
  return productName.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function shouldDisplayIndefiniteExpiration(productName: string, quantity: number) {
  if (quantity === 0 && productName.trim()) {
    return true;
  }

  return INDEFINITE_EXPIRATION_PRODUCTS.has(normalizeProductName(productName));
}

function formatDatabaseDateToDisplay(value: string | Date | null) {
  if (!value) {
    return MESSAGES.common.dateNotDefined;
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export default async function VisitDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const fullName = await getVisitConfirmationFullName(
    session.accessToken,
    session.user.email,
    session.user.fullName
  );

  const { id } = await params;

  let visit:
      | {
        establishment: string;
        establishmentId: OpaqueId | null;
        visitDate: string;
        products: PromotorVisitProduct[];
        beforeImages: string[];
        afterImages: string[];
        observation: string | null;
        isDraft: boolean;
        canEdit: boolean;
      }
    | null = null;

  try {
    const currentVisit = await getVisitById(session.accessToken, Number(id));

    if (currentVisit) {
      visit = {
        establishment: currentVisit.establishment ?? 'Rascunho sem estabelecimento',
        establishmentId: currentVisit.establishmentId,
        visitDate: formatDatabaseDateToDisplay(currentVisit.visitDate),
        products: currentVisit.products.map((product) => ({
          ...product,
          expirationDate: shouldDisplayIndefiniteExpiration(product.name, Number(product.quantity ?? 0))
            ? 'indefinido'
            : product.expirationDate,
        })),
        beforeImages: currentVisit.beforeImages ?? [],
        afterImages: currentVisit.afterImages ?? [],
        observation: currentVisit.observation,
        isDraft: Boolean(currentVisit.isDraft),
        canEdit: currentVisit.canEdit,
      };
    }
  } catch (error) {
    console.error('Visit details API lookup error:', error);
  }

  if (!visit) {
    notFound();
  }

  const visitCopyText = formatVisitCopyText({
    visitDate: visit.visitDate,
    userFullName: fullName,
    establishment: visit.establishment,
    establishmentId: visit.establishmentId,
    products: visit.products,
  });

  return (
    <AppPage session={session}>

      <section className="mx-auto w-full max-w-4xl">
        <div className="rounded-[28px] border border-border bg-surface p-6 ">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-fg-muted">
                Detalhes da visita
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-3xl text-fg font-display uppercase leading-none font-bold">{visit.establishment}</h2>
                {visit.isDraft && (
                  <span className="rounded-full border border-warning bg-warning-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-on-warning-soft">
                    Rascunho
                  </span>
                )}
              </div>
              <div className="inline-flex items-center rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-fg-muted">
                Data da visita: {visit.visitDate}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 lg:max-w-[360px] lg:justify-end">
              <CopyVisitButton
                visitText={visitCopyText}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-fg transition hover:bg-surface-muted"
              />
              {visit.canEdit && (
                <Link
                  href={`/visitas/${id}/editar`}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-primary bg-primary-soft px-4 text-sm font-extrabold text-primary transition hover:bg-primary-soft uppercase tracking-wide"
                >
                  {visit.isDraft ? 'Continuar rascunho' : 'Editar'}
                </Link>
              )}
              {visit.isDraft && (
                <DeleteDraftButton
                  visitId={Number(id)}
                  redirectTo={getHomePath(session.user.role)}
                  className="inline-flex h-11 items-center justify-center border border-danger px-4 text-sm transition rounded-full bg-transparent text-danger hover:bg-danger-soft font-extrabold uppercase tracking-wide"
                />
              )}
              <Link
                href={getHomePath(session.user.role)}
                className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface px-4 text-sm font-extrabold text-fg transition hover:bg-surface-muted uppercase tracking-wide"
              >
                Voltar
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-6">
          {visit.observation && (
            <div className="mb-6 rounded-[24px] border border-border bg-surface p-5 ">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-fg-muted">
                Observação
              </p>
              <p className="mt-3 text-sm leading-6 text-fg-muted">{visit.observation}</p>
            </div>
          )}

          {(visit.beforeImages.length > 0 || visit.afterImages.length > 0) && (
            <div className="mb-6 grid gap-4 lg:grid-cols-2">
              {visit.beforeImages.length > 0 && (
                <VisitImageThumbnailGallery
                  images={visit.beforeImages}
                  sectionTitle="Antes"
                  altPrefix="Imagem de antes da visita"
                />
              )}

              {visit.afterImages.length > 0 && (
                <VisitImageThumbnailGallery
                  images={visit.afterImages}
                  sectionTitle="Depois"
                  altPrefix="Imagem de depois da visita"
                />
              )}
            </div>
          )}

          {visit.products.length === 0 ? (
            <div className="rounded-[24px] border border-border bg-surface px-5 py-7 text-sm text-fg-muted ">
              Nenhum produto registrado nesta visita.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {visit.products.map((product, index) => (
                <article
                  key={`${product.name}-${index}`}
                  className="rounded-[24px] border border-border bg-surface p-5 "
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-fg-muted">
                    Produto {index + 1}
                  </p>
                  <h3 className="mt-2 text-lg font-bold text-fg">{product.name || 'Produto sem nome'}</h3>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-surface-muted px-3 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-fg-muted">Quantidade</p>
                      <p className="mt-2 text-sm font-semibold text-fg">{product.quantity ?? 0}</p>
                    </div>

                    <div className="rounded-xl border border-border bg-surface-muted px-3 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-fg-muted">Unidade</p>
                      <p className="mt-2 text-sm font-semibold text-fg">{product.unit || '-'}</p>
                    </div>

                    <div className="rounded-xl border border-border bg-surface-muted px-3 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-fg-muted">Validade</p>
                      <p className="mt-2 text-sm font-semibold text-fg">{product.expirationDate || '-'}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppPage>
  );
}
