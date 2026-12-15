'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { removeAgendaEntry } from '@/lib/actions';
import type { OpaqueId } from '@/types/promotor';
import { MESSAGES } from '@/lib/messages';

type DeleteAgendaEntryButtonProps = {
  agendaEntryId: OpaqueId;
};

export function DeleteAgendaEntryButton({ agendaEntryId }: DeleteAgendaEntryButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          const shouldDelete = window.confirm('Deseja excluir esta loja atendida?');

          if (!shouldDelete) {
            return;
          }

          setError(null);

          startTransition(async () => {
            const result = await removeAgendaEntry(agendaEntryId);

            if (!result.success) {
              setError(result.error ?? MESSAGES.agenda.storeDeleteFailed);
              return;
            }

            router.refresh();
          });
        }}
        className="inline-flex min-h-10 items-center justify-center border border-danger px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-70 rounded-full bg-transparent text-danger hover:bg-danger-soft font-extrabold uppercase tracking-wide"
      >
        {isPending ? 'Excluindo...' : 'Excluir'}
      </button>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
