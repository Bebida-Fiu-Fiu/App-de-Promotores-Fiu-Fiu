'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';

import { buttonClasses } from '@/components/ui/button';
import { SHARE_MESSAGES, shareVisitText } from '@/lib/visit-share';

/** Compartilha o resumo da visita (ou copia, onde o aparelho não compartilha). */
export function ShareVisitButton({ visitText, title = 'Visita Fiu-Fiu' }: { visitText: string; title?: string }) {
  const [message, setMessage] = useState<string | null>(null);

  const handleShare = async () => {
    setMessage(null);
    setMessage(SHARE_MESSAGES[await shareVisitText(visitText, title)]);
  };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={handleShare} className={buttonClasses({ variant: 'secondary', fullWidth: true })}>
        <Share2 aria-hidden size={18} />
        Compartilhar
      </button>
      {message && (
        <p role="status" className="text-center text-sm text-fg-muted">
          {message}
        </p>
      )}
    </div>
  );
}
