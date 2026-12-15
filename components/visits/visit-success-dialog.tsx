'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ShareVisitButton } from '@/components/visits/share-visit-button';
import { MESSAGES } from '@/lib/messages';

type VisitSuccessDialogProps = {
  isOpen: boolean;
  homePath: string;
  visitText: string;
  visitDate: string;
  /** Sem sinal: a visita ficou na fila do aparelho e sobe quando a conexão voltar (FIUFIU-70). */
  savedOnDevice?: boolean;
  onClose?: () => void;
};

export function VisitSuccessDialog({
  isOpen,
  homePath,
  visitText,
  visitDate,
  savedOnDevice = false,
}: VisitSuccessDialogProps) {
  const router = useRouter();
  const [isNavigating, setIsNavigating] = useState(false);

  if (!isOpen) {
    return null;
  }

  const handleDownloadVisit = () => {
    const file = new Blob([visitText], { type: 'text/plain;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    const dateForFilename = visitDate.replace(/\//g, '-');

    link.href = downloadUrl;
    link.download = `visita-${dateForFilename}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  // Sem sinal a navegação do Next (que busca a tela no servidor) falha; uma
  // navegação normal deixa o service worker abrir a tela guardada no aparelho.
  const navigate = (path: string) => {
    setIsNavigating(true);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      window.location.assign(path);
      return;
    }

    router.push(path);
  };

  const handleNewVisit = () => {
    navigate('/visitas/nova');
  };

  const handleHome = () => {
    navigate(homePath);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/60">
      <div className="mx-4 w-full max-w-md rounded-3xl border border-border bg-surface px-6 py-8">
        <div className="text-center">
          <div
            className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
              savedOnDevice ? 'bg-warning-soft' : 'bg-success-soft'
            }`}
          >
            <div className={`text-3xl ${savedOnDevice ? 'text-warning' : 'text-success'}`}>
              {savedOnDevice ? '⏳' : '✓'}
            </div>
          </div>

          <h2 className="text-2xl text-fg font-display uppercase leading-none font-bold">
            {savedOnDevice ? 'Visita guardada no aparelho' : 'Visita salva com sucesso!'}
          </h2>
          <p className="mt-2 text-sm text-fg-muted">
            {savedOnDevice ? MESSAGES.offline.savedOnDevice : 'A visita foi registrada corretamente no sistema.'}
          </p>
          {savedOnDevice && (
            <button
              type="button"
              onClick={() => navigate('/visitas/pendentes')}
              className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-2"
            >
              Ver visitas pendentes
            </button>
          )}
        </div>

        <div className="mt-8 space-y-3">
          <button
            onClick={handleDownloadVisit}
            className="w-full rounded-full border border-border bg-surface px-4 py-3 text-sm font-extrabold text-fg transition hover:bg-surface-muted uppercase tracking-wide"
          >
            Baixar informações (.txt)
          </button>

          <button
            onClick={handleNewVisit}
            disabled={isNavigating}
            className="w-full rounded-full bg-primary px-4 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70 uppercase tracking-wide"
          >
            {isNavigating ? 'Carregando...' : 'Registrar outra visita'}
          </button>

          <button
            onClick={handleHome}
            disabled={isNavigating}
            className="w-full rounded-full border border-border bg-surface px-4 py-3 text-sm font-extrabold text-fg transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-70 uppercase tracking-wide"
          >
            {isNavigating ? 'Carregando...' : 'Voltar ao início'}
          </button>

          <ShareVisitButton visitText={visitText} />
        </div>
      </div>
    </div>
  );
}
