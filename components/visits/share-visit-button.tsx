'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, CircleAlert, Copy, Share2 } from 'lucide-react';

import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { COPY_MESSAGES, copyVisitText, SHARE_MESSAGES, shareVisitText } from '@/lib/visit-share';

/** Quanto tempo o botão fica em "Copiado"/"Falhou" antes de voltar ao normal. */
const FEEDBACK_MS = 2500;

type Feedback = { button: 'share' | 'copy'; kind: 'copied' | 'failed' } | null;

// Botões compactos: os dois cabem lado a lado na coluna de ações e no celular.
const COMPACT = 'min-w-0 flex-1 gap-1.5 px-3 text-xs';
// Abaixo de 390 px o ícone não cabe junto do texto: some, para não ficar espremido.
const ICON = 'shrink-0 max-[389px]:hidden';

/**
 * Compartilhar (pelo aparelho) ou copiar o resumo da visita. O retorno aparece no
 * próprio botão (verde "Copiado", ou "Falhou"); leitores de tela ouvem o aviso.
 */
export function ShareVisitButton({ visitText, title = 'Visita Fiu-Fiu' }: { visitText: string; title?: string }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [announcement, setAnnouncement] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const show = (next: Feedback, message: string | null) => {
    if (timer.current) clearTimeout(timer.current);
    setFeedback(next);
    setAnnouncement(message ?? '');
    if (next) timer.current = setTimeout(() => setFeedback(null), FEEDBACK_MS);
  };

  const handleShare = async () => {
    const result = await shareVisitText(visitText, title);
    // Sem compartilhamento no aparelho o texto é copiado: o "Copiar" mostra que copiou.
    if (result === 'copied') show({ button: 'copy', kind: 'copied' }, SHARE_MESSAGES.copied);
    else if (result === 'failed') show({ button: 'share', kind: 'failed' }, SHARE_MESSAGES.failed);
    else show(null, null);
  };

  const handleCopy = async () => {
    const result = await copyVisitText(visitText);
    show({ button: 'copy', kind: result }, COPY_MESSAGES[result]);
  };

  const shareFailed = feedback?.button === 'share' && feedback.kind === 'failed';
  const copyState = feedback?.button === 'copy' ? feedback.kind : null;

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleShare}
        className={buttonClasses({ variant: shareFailed ? 'danger-ghost' : 'secondary', className: COMPACT })}
      >
        {shareFailed ? <CircleAlert aria-hidden size={16} className={ICON} /> : <Share2 aria-hidden size={16} className={ICON} />}
        {shareFailed ? 'Falhou' : 'Compartilhar'}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className={cn(
          buttonClasses({ variant: copyState === 'failed' ? 'danger-ghost' : 'secondary', className: COMPACT }),
          // Verde principal do manual ao copiar (sobrepõe o fundo do secundário).
          copyState === 'copied' && 'border-green! bg-green! text-on-green!'
        )}
      >
        {copyState === 'copied' ? (
          <Check aria-hidden size={16} className={ICON} />
        ) : copyState === 'failed' ? (
          <CircleAlert aria-hidden size={16} className={ICON} />
        ) : (
          <Copy aria-hidden size={16} className={ICON} />
        )}
        {copyState === 'copied' ? 'Copiado' : copyState === 'failed' ? 'Falhou' : 'Copiar'}
      </button>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
