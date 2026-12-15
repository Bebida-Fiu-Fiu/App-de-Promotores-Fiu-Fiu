import type { Page } from '@playwright/test';

import { expect, login, test } from './fixtures';

// FIUFIU-72: tema claro/escuro (cookie ff_theme) e navegação responsiva.

const CREME = 'rgb(250, 238, 226)'; // --ff-bg claro (#FAEEE2)
const ROXO_FUNDO = 'rgb(27, 17, 37)'; // --ff-bg escuro (#1B1125)

const bodyBackground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function enterAsPromotor(page: Page) {
  await login(page, 'promotor');
  await page.waitForURL('/promotor');
}

test.describe('Celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('navegação inferior leva às telas e marca a atual', async ({ page }) => {
    await enterAsPromotor(page);

    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveText(['Início', 'Agenda', 'Nova visita', 'Pendentes']);
    const box = await nav.boundingBox();
    expect(box!.y + box!.height).toBeGreaterThan(844 - 2); // presa ao rodapé

    await nav.getByRole('link', { name: 'Agenda' }).click();
    await page.waitForURL('/agenda');
    await expect(nav.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');
  });

  test('a barra inferior não cobre o fim da lista', async ({ page }) => {
    await enterAsPromotor(page);

    const lastVisit = page.locator('a[href^="/visitas/"]').filter({ hasNotText: /Nova visita|Pendentes/ }).last();
    await lastVisit.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 10_000);
    const nav = await page.getByRole('navigation', { name: 'Navegação principal' }).boundingBox();
    const item = await lastVisit.boundingBox();
    expect(item!.y + item!.height).toBeLessThanOrEqual(nav!.y);
  });

  test('tema escolhido no menu vale na hora e continua ao recarregar', async ({ page }) => {
    await enterAsPromotor(page);

    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.getByRole('radio', { name: 'Escuro' }).click();
    await expect.poll(() => bodyBackground(page)).toBe(ROXO_FUNDO);

    await page.reload();
    expect(await bodyBackground(page)).toBe(ROXO_FUNDO);

    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.getByRole('radio', { name: 'Claro' }).click();
    await expect.poll(() => bodyBackground(page)).toBe(CREME);
  });
});

test.describe('Aparelho em modo escuro, sem escolha salva', () => {
  test.use({ colorScheme: 'dark' });

  test('a página já abre escura', async ({ page }) => {
    await enterAsPromotor(page);
    await page.goto('/agenda', { waitUntil: 'commit' });
    await page.waitForSelector('body');
    expect(await bodyBackground(page)).toBe(ROXO_FUNDO);
  });
});

test.describe('Computador', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('navegação lateral visível e barra inferior escondida', async ({ page }) => {
    await enterAsPromotor(page);

    const navs = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(navs).toHaveCount(1); // a barra inferior fica fora da árvore de acessibilidade
    const box = await navs.boundingBox();
    expect(box!.x).toBeLessThan(300);
    expect(box!.width).toBeLessThanOrEqual(256);

    await navs.getByRole('link', { name: 'Nova visita' }).click();
    await page.waitForURL('/visitas/nova');
    await expect(navs.getByRole('link', { name: 'Nova visita' })).toHaveAttribute('aria-current', 'page');
  });
});

for (const width of [360, 1280]) {
  test(`sem rolagem horizontal em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await enterAsPromotor(page);

    for (const path of ['/promotor', '/agenda', '/visitas/nova']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(0);
    }
  });
}

test.describe('Telas de acesso no modo escuro', () => {
  test.use({ colorScheme: 'dark' });

  test('o texto do cartão de login tem contraste AA', async ({ page }) => {
    await page.goto('/login');
    const ratio = await page.evaluate(() => {
      const parse = (color: string) => color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
      const luminance = ([r, g, b]: number[]) => {
        const [R, G, B] = [r, g, b].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * R + 0.7152 * G + 0.0722 * B;
      };
      const heading = document.querySelector('h1')!;
      const card = heading.closest('[data-auth-card]') as HTMLElement;
      const [a, b] = [luminance(parse(getComputedStyle(heading).color)), luminance(parse(getComputedStyle(card).backgroundColor))].sort(
        (x, y) => y - x
      );
      return (a + 0.05) / (b + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
