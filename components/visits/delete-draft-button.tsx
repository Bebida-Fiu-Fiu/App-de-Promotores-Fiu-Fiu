'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { deleteVisitDraft } from '@/lib/actions';
import { MESSAGES } from '@/lib/messages';

type DeleteDraftButtonProps = {
  visitId: number;
  className?: string;
  redirectTo?: string;
  onDeleted?: (visitId: number) => void;
};

export function DeleteDraftButton({
  visitId,
  className,
  redirectTo = '/promotor',
  onDeleted,
}: DeleteDraftButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          const shouldDelete = window.confirm('Deseja excluir este rascunho?');

          if (!shouldDelete) {
            return;
          }

          setError(null);
          setSuccess(null);

          startTransition(async () => {
            const result = await deleteVisitDraft(visitId);

            if (!result.success) {
              setError(result.error ?? MESSAGES.visit.draftDeleteFailed);

              if (result.shouldRedirectToLogin) {
                router.replace('/login');
              }

              return;
            }

            if (typeof onDeleted === 'function') {
              // Quem trata a exclusão (ex.: a lista da home) mostra o aviso; não repete aqui.
              onDeleted(result.deletedVisitId ?? visitId);
            } else {
              setSuccess(result.message ?? MESSAGES.visit.draftDeleted);
            }

            router.replace(redirectTo);
          });
        }}
        className={className}
      >
        {isPending ? 'Excluindo...' : 'Excluir rascunho'}
      </button>

      {success && <p className="text-sm text-[#c7ffd9]">{success}</p>}
      {error && <p className="text-sm text-[#ffd1d1]">{error}</p>}
    </div>
  );
}
