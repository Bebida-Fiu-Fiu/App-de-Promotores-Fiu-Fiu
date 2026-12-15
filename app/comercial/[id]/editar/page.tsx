import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { CommercialSubmissionForm } from '@/components/commercial/commercial-submission-form';
import { getSession } from '@/lib/auth';
import { getCommercialVisitById } from '@/lib/api/comercial';
import { toDisplayVisitDate } from '@/lib/commercial-dates';

export default async function EditCommercialSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const resolvedParams = await params;
  const submissionId = Number(resolvedParams.id);

  if (!Number.isInteger(submissionId) || submissionId <= 0) {
    notFound();
  }

  const submission = await getCommercialVisitById(session.accessToken, submissionId).catch(() => null);

  if (!submission) {
    notFound();
  }

  return (
    <AppPage session={session}>
      <div className="mx-auto w-full max-w-4xl">
        <Link
          href={`/comercial/${submissionId}`}
          className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg"
        >
          <ArrowLeft size={18} />
          Voltar para o relatório
        </Link>
      </div>

      <CommercialSubmissionForm
        mode="edit"
        submissionId={submission.id}
        initialValues={{
          clientName: submission.clientName,
          fantasyName: submission.fantasyName,
          cnpj: submission.cnpj ?? '',
          email: submission.email ?? '',
          phone: submission.phone,
          address: submission.address,
          value: new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }).format(submission.totalValue),
          salesQuantity: submission.salesQuantity,
          sold: submission.sold,
          visitDates: submission.visitDates.map((visitDate) => ({ value: toDisplayVisitDate(visitDate) })),
        }}
      />
    </AppPage>
  );
}
