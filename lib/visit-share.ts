/**
 * Compartilhar ou copiar as informações da visita. "Compartilhar" usa o
 * compartilhamento do aparelho (navigator.share: WhatsApp, e-mail...) e, onde não
 * existir, copia o texto; "Copiar" vai direto para a área de transferência.
 */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';
export type CopyResult = 'copied' | 'failed';

type ShareCapableNavigator = {
  share?: (data: { title?: string; text?: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

const defaultNavigator = () => (typeof navigator === 'undefined' ? undefined : navigator);

/** Copia as informações da visita para a área de transferência. */
export async function copyVisitText(text: string, nav: ShareCapableNavigator | undefined = defaultNavigator()): Promise<CopyResult> {
  try {
    if (!nav?.clipboard) return 'failed';
    await nav.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function shareVisitText(
  text: string,
  title: string,
  nav: ShareCapableNavigator | undefined = defaultNavigator()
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

  return copyVisitText(text, nav);
}

export const SHARE_MESSAGES: Record<ShareResult, string | null> = {
  shared: null,
  cancelled: null,
  copied: 'Informações copiadas para a área de transferência.',
  failed: 'Não foi possível compartilhar as informações.',
};

export const COPY_MESSAGES: Record<CopyResult, string> = {
  copied: 'Informações copiadas para a área de transferência.',
  failed: 'Não foi possível copiar as informações.',
};
