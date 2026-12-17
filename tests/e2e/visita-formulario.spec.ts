import type { Page } from '@playwright/test';

import { discardExpectedErrors, expect, login, mockApi, test } from './fixtures';

// FIUFIU-71: validações do formulário de visita e rascunho. Visita enviada não é editada.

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

  test('erro da API aparece com a mensagem dela, sem tradução no app', async ({ page, consoleErrors }) => {
    // FIUFIU-39: a fiu-fiu-api responde { code, message } com a mensagem pronta em pt-BR.
    await mockApi.control({ visitCreateRejected: true });
    await openNewVisitWithStore(page);
    await addProduct(page, { quantity: '4', expiration: displayDateInMonths(3) });

    await page.getByRole('button', { name: 'Salvar rascunho' }).click();

    await expect(page.getByText('Estabelecimento não encontrado.')).toBeVisible();
    await expect(page).toHaveURL('/visitas/nova');
    discardExpectedErrors(consoleErrors, [/HTTP 400 POST .*\/api\/promotor\/visit$/]);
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

  test('visita concluída não tem Editar e não volta para o formulário', async ({ page }) => {
    await page.goto(`/visitas/${SENT_VISIT_ID}`);
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Editar|Continuar/ })).toHaveCount(0);

    await page.goto(`/visitas/${SENT_VISIT_ID}/editar`);
    await page.waitForURL(`/visitas/${SENT_VISIT_ID}`);

    await page.goto('/promotor');
    await expect(page.getByRole('list', { name: 'Visitas enviadas' }).getByRole('link', { name: 'Ver' }).first()).toBeVisible();
    await expect(page.getByRole('list', { name: 'Visitas enviadas' }).getByRole('link', { name: 'Editar' })).toHaveCount(0);
    expect(await visitWrites()).toEqual([]);
  });
});
