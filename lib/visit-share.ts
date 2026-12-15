/**
 * Compartilhar as informações da visita: usa o compartilhamento do aparelho
 * (navigator.share: WhatsApp, e-mail...) e, onde não existir, copia o texto.
 */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

type ShareCapableNavigator = {
  share?: (data: { title?: string; text?: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

export async function shareVisitText(
  text: string,
  title: string,
  nav: ShareCapableNavigator | undefined = typeof navigator === 'undefined' ? undefined : navigator
): Promise<ShareResult> {
  if (nav?.share) {
    try {
      await nav.share({ title, text });
      return 'shared';
    } catch (error) {
      // Fechar a janela de compartilhamento não é erro.
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    }
  }

  try {
    if (!nav?.clipboard) return 'failed';
    await nav.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export const SHARE_MESSAGES: Record<ShareResult, string | null> = {
  shared: null,
  cancelled: null,
  copied: 'Informações copiadas. Cole onde quiser compartilhar.',
  failed: 'Não foi possível compartilhar as informações.',
};
