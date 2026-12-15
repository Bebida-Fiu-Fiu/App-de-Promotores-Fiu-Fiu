import { describe, expect, it, vi } from 'vitest';

import { copyVisitText, shareVisitText } from '@/lib/visit-share';

describe('shareVisitText', () => {
  it('usa o compartilhamento do aparelho quando existe', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();

    await expect(shareVisitText('texto', 'Visita', { share, clipboard: { writeText } })).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Visita', text: 'texto' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('fechar a janela de compartilhamento não copia nem avisa erro', async () => {
    const abort = Object.assign(new Error('cancelado'), { name: 'AbortError' });
    const writeText = vi.fn();

    await expect(
      shareVisitText('texto', 'Visita', { share: vi.fn().mockRejectedValue(abort), clipboard: { writeText } })
    ).resolves.toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copia o texto quando o aparelho não compartilha', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    await expect(shareVisitText('texto', 'Visita', { clipboard: { writeText } })).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('texto');
  });

  it('copia o texto quando o compartilhamento falha por outro motivo', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));

    await expect(shareVisitText('texto', 'Visita', { share, clipboard: { writeText } })).resolves.toBe('copied');
  });

  it('avisa a falha quando não dá para compartilhar nem copiar', async () => {
    await expect(shareVisitText('texto', 'Visita', {})).resolves.toBe('failed');
    await expect(
      shareVisitText('texto', 'Visita', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('negado')) } })
    ).resolves.toBe('failed');
  });
});

describe('copyVisitText', () => {
  it('copia para a área de transferência, sem abrir o compartilhamento', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const share = vi.fn();

    await expect(copyVisitText('texto', { share, clipboard: { writeText } })).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('texto');
    expect(share).not.toHaveBeenCalled();
  });

  it('avisa a falha quando não dá para copiar', async () => {
    await expect(copyVisitText('texto', {})).resolves.toBe('failed');
    await expect(copyVisitText('texto', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('negado')) } })).resolves.toBe(
      'failed'
    );
  });
});
