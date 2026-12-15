'use client';

import { useState } from 'react';
import { Copy, Share2 } from 'lucide-react';

import { buttonClasses } from '@/components/ui/button';
import { COPY_MESSAGES, copyVisitText, SHARE_MESSAGES, shareVisitText } from '@/lib/visit-share';

/** Compartilhar (pelo aparelho) ou copiar para a área de transferência o resumo da visita. */
export function ShareVisitButton({ visitText, title = 'Visita Fiu-Fiu' }: { visitText: string; title?: string }) {
  const [message, setMessage] = useState<string | null>(null);

  const handleShare = async () => {
    setMessage(null);
    setMessage(SHARE_MESSAGES[await shareVisitText(visitText, title)]);
  };

  const handleCopy = async () => {
    setMessage(null);
    setMessage(COPY_MESSAGES[await copyVisitText(visitText)]);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2">
        <button type="button" onClick={handleShare} className={buttonClasses({ variant: 'secondary', fullWidth: true })}>
          <Share2 aria-hidden size={18} />
          Compartilhar
        </button>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar para a área de transferência"
          className={buttonClasses({ variant: 'secondary', fullWidth: true })}
        >
          <Copy aria-hidden size={18} />
          Copiar
        </button>
      </div>
      {message && (
        <p role="status" className="text-center text-sm text-fg-muted">
          {message}
        </p>
      )}
    </div>
  );
}
