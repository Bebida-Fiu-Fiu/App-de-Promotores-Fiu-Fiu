import type { Page } from '@playwright/test';

import { expect, login, mockApi, test } from './fixtures';

// FIUFIU-71: validações do formulário de visita, rascunho e edição de visita enviada.

// Promotor usa o app no celular, em campo.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

// Visita enviada (não rascunho) da API simulada, com produto do catálogo (tests/e2e/mock-api.mjs).
const SENT_VISIT_ID = 1005;

function displayDateInMonths(months: number) {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return [date.getDate(), date.getMonth() + 1].map((part) => String(part).padStart(2, '0')).join('/') + `/${date.getFullYear()}`;
}

async function openNewVisitWithStore(page: Page) {
  await page.goto('/visitas/nova');
  // Espera a hidratação antes de digitar, senão o React descarta o texto.
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Buscar estabelecimento' }).click();
  await page.getByRole('button', { name: /Centro/ }).first().click();
}

async function addProduct(page: Page, { quantity, expiration }: { quantity?: string; expiration?: string }) {
  await page.getByRole('button', { name: 'Adicionar produto' }).click();
  await page.locator('select').first().selectOption('ICE Cajalemon');
  if (quantity !== undefined) await page.locator('input[type="number"]').first().fill(quantity);
  if (expiration !== undefined) await page.getByPlaceholder('dd/mm/aaaa').nth(1).fill(expiration);
}

async function visitWrites() {
  return (await mockApi.requests()).filter((request) => request.path.startsWith('/promotor/visit'));
}

test.describe('Formulário de visita', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('produto incompleto impede o envio', async ({ page }) => {
    await openNewVisitWithStore(page);
    // Quantidade sem validade (o produto não é sabor especial, então a validade é obrigatória).
    await addProduct(page, { quantity: '4' });

    await page.getByRole('button', { name: 'Enviar visita' }).click();

    await expect(page.getByText('Complete os dados do produto 1 antes de enviar a visita.')).toBeVisible();
    expect(await visitWrites()).toEqual([]);
  });

  test('validade acima de 18 meses impede o envio', async ({ page }) => {
    await openNewVisitWithStore(page);
    await addProduct(page, { quantity: '4', expiration: displayDateInMonths(20) });

    await page.getByRole('button', { name: 'Enviar visita' }).click();

    await expect(
      page.getByText('A validade do produto 1 não pode passar de 18 meses após a data da visita.')
    ).toBeVisible();
    expect(await visitWrites()).toEqual([]);
  });

  test('salvar rascunho e continuar depois até publicar', async ({ page }) => {
    await openNewVisitWithStore(page);
    await page.locator('#observation').fill('Rascunho: voltar à tarde');
    await addProduct(page, { quantity: '4', expiration: displayDateInMonths(3) });

    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await page.waitForURL(/\/visitas\/\d+$/);
    const draftId = Number(new URL(page.url()).pathname.split('/').pop());

    let saved = (await mockApi.visits()).find((visit) => visit.id === draftId);
    expect(saved).toMatchObject({ isDraft: true, observation: 'Rascunho: voltar à tarde' });

    // O detalhe do rascunho leva de volta ao formulário.
    await page.getByRole('link', { name: 'Continuar rascunho' }).click();
    await page.waitForURL(`/visitas/${draftId}/editar`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#observation')).toHaveValue('Rascunho: voltar à tarde');

    await page.locator('#observation').fill('Visita concluída à tarde');
    await page.getByRole('button', { name: 'Publicar visita' }).click();
    await expect(page.getByRole('heading', { name: 'Visita salva com sucesso!' })).toBeVisible();

    saved = (await mockApi.visits()).find((visit) => visit.id === draftId);
    expect(saved).toMatchObject({ isDraft: false, observation: 'Visita concluída à tarde' });
  });

  test('editar uma visita enviada grava a alteração com PUT na mesma visita', async ({ page }) => {
    await page.goto(`/visitas/${SENT_VISIT_ID}`);
    await page.getByRole('link', { name: 'Editar' }).click();
    await page.waitForURL(`/visitas/${SENT_VISIT_ID}/editar`);
    await page.waitForLoadState('networkidle');

    await page.locator('input[type="number"]').first().fill('10');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByRole('heading', { name: 'Visita salva com sucesso!' })).toBeVisible();

    const saved = (await mockApi.visits()).find((visit) => visit.id === SENT_VISIT_ID);
    expect(saved).toMatchObject({ isDraft: false, products: [expect.objectContaining({ name: 'Cajazinha', quantity: 10 })] });
    expect((await visitWrites()).map((request) => `${request.method} ${request.path}`)).toEqual([
      `PUT /promotor/visit/${SENT_VISIT_ID}`,
    ]);
  });
});
