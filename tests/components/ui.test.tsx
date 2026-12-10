// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Logo } from '@/components/ui/logo';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusChip } from '@/components/ui/status-chip';

import { render } from './render';

let cleanup: (() => void) | null = null;
function mount(ui: React.ReactNode) {
  const rendered = render(ui);
  cleanup = rendered.unmount;
  return rendered.container;
}
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

describe('Button', () => {
  it('carregando: desabilitado, aria-busy e texto de carregamento', () => {
    const container = mount(
      <Button loading loadingText="Enviando...">
        Enviar visita
      </Button>
    );
    const button = container.querySelector('button')!;

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent).toBe('Enviando...');
  });

  it('variante danger usa a cor de perigo, chapada', () => {
    const button = mount(<Button variant="danger">Excluir</Button>).querySelector('button')!;

    expect(button.className).toContain('bg-danger');
    expect(button.className).not.toMatch(/gradient/);
    expect(button.type).toBe('button');
  });

  it('alvo de toque de pelo menos 44 px', () => {
    const button = mount(<Button>Ok</Button>).querySelector('button')!;
    expect(button.className).toContain('min-h-11');
  });
});

describe('Field', () => {
  it('erro: liga a mensagem ao campo e marca o campo como inválido', () => {
    const container = mount(
      <Field label="Quilometragem" htmlFor="km" hint="Só números" error="Informe a quilometragem.">
        <Input id="km" invalid />
      </Field>
    );
    const input = container.querySelector('input')!;

    expect(container.querySelector('label')?.getAttribute('for')).toBe('km');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('km-hint km-error');
    expect(container.querySelector('#km-error')?.textContent).toContain('Informe a quilometragem.');
  });
});

describe('Alert', () => {
  it('erro é anunciado como alerta; os outros, como status', () => {
    expect(mount(<Alert tone="danger">Falhou</Alert>).querySelector('[role="alert"]')).not.toBeNull();
    cleanup?.();
    expect(mount(<Alert tone="success">Salvo</Alert>).querySelector('[role="status"]')).not.toBeNull();
  });
});

describe('PageHeader', () => {
  it('título no padrão da marca (fino + forte) em um h1', () => {
    const h1 = mount(<PageHeader light="Lojas" strong="Atendidas" />).querySelector('h1')!;

    expect(h1.textContent).toBe('Lojas Atendidas');
    expect(h1.className).toContain('font-display');
  });
});

describe('StatusChip', () => {
  it('usa o fundo suave e o texto do tom', () => {
    const chip = mount(<StatusChip tone="warning">Prazo próximo</StatusChip>).firstElementChild!;
    expect(chip.className).toContain('bg-warning-soft');
    expect(chip.className).toContain('text-on-warning-soft');
  });
});

describe('SegmentedControl', () => {
  it('marca a opção atual e avisa a troca', () => {
    const onChange = vi.fn();
    const container = mount(
      <SegmentedControl
        label="Período"
        value="semana"
        onChange={onChange}
        options={[
          { value: 'semana', label: 'Semana' },
          { value: 'mes', label: 'Mês' },
        ]}
      />
    );
    const [semana, mes] = container.querySelectorAll<HTMLButtonElement>('[role="radio"]');

    expect(semana.getAttribute('aria-checked')).toBe('true');
    act(() => mes.click());
    expect(onChange).toHaveBeenCalledWith('mes');
  });
});

describe('Logo', () => {
  it('é uma imagem acessível que herda a cor do tema', () => {
    const svg = mount(<Logo />).querySelector('svg')!;

    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.querySelector('title')?.textContent).toBe('Fiu-Fiu');
    expect(svg.innerHTML).toContain('currentColor');
    expect(svg.innerHTML).not.toMatch(/fill="white"/);
  });
});

describe('Dialog', () => {
  it('aberto mostra o título; Esc chama onClose', () => {
    // jsdom não implementa showModal/close do <dialog>.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    const onClose = vi.fn();
    const container = mount(
      <Dialog open title="Visita salva com sucesso!" onClose={onClose}>
        Conteúdo
      </Dialog>
    );
    const dialog = container.querySelector('dialog')!;

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('h2')?.textContent).toBe('Visita salva com sucesso!');
    act(() => {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
