'use client';

import { History } from 'lucide-react';

type VisitRecoveryBannerProps = {
  savedAt: number;
  isBusy?: boolean;
  onRestore: () => void;
  onDiscard: () => void;
};

function formatSavedAt(savedAt: number) {
  const date = new Date(savedAt);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VisitRecoveryBanner({
  savedAt,
  isBusy = false,
  onRestore,
  onDiscard,
}: VisitRecoveryBannerProps) {
  const formattedSavedAt = formatSavedAt(savedAt);

  return (
    <div
      role="region"
      aria-label="Visita não enviada encontrada"
      className="mt-6 rounded-2xl border border-border bg-primary-soft p-4"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-full bg-primary-soft p-2 text-primary">
          <History size={18} />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-fg">Você tem uma visita não enviada neste aparelho</p>
          <p className="mt-1 text-sm text-fg-muted">
            {formattedSavedAt ? `Salva automaticamente em ${formattedSavedAt}.` : 'Salva automaticamente.'}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={onDiscard}
          className="rounded-full border border-border bg-surface px-4 py-3 text-sm font-extrabold text-fg transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-70 uppercase tracking-wide"
        >
          Descartar
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onRestore}
          className="rounded-full bg-primary px-5 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70 uppercase tracking-wide"
        >
          Continuar de onde parou
        </button>
      </div>
    </div>
  );
}
