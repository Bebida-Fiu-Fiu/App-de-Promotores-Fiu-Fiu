import { expect, login, mockApi, test, type MockRequest } from './fixtures';

// FIUFIU-69: o formulário de visita não pede foto; visitas antigas continuam com as delas.

// Promotor usa o app no celular, em campo.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

// Visita da API simulada que tem fotos de antes da mudança (tests/e2e/mock-api.mjs).
const LEGACY_PHOTO_VISIT_ID = 1005;

/** JSON do campo `payload` do multipart que o app manda para a API. */
function readVisitPayload(request: MockRequest | undefined) {
  const match = typeof request?.body === 'string' ? request.body.match(/name="payload"\r?\n\r?\n([\s\S]*?)\r?\n--/) : null;
  expect(match, 'a visita deve ir para a API no campo payload').not.toBeNull();
  return JSON.parse(match![1]) as Record<string, unknown>;
}

function displayDateInMonths(months: number) {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return [date.getDate(), date.getMonth() + 1].map((part) => String(part).padStart(2, '0')).join('/') + `/${date.getFullYear()}`;
}

test.describe('Visita sem fotos', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('uma visita nova é enviada sem nenhuma etapa de foto', async ({ page }) => {
    await page.goto('/visitas/nova');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.getByText(/foto/i)).toHaveCount(0);

    await page.getByRole('button', { name: 'Buscar estabelecimento' }).click();
    await page.getByRole('button', { name: /Centro/ }).first().click();
    await page.getByRole('button', { name: 'Adicionar produto' }).click();
    await page.locator('select').first().selectOption('ICE Cajalemon');
    await page.locator('input[type="number"]').first().fill('4');
    await page.getByPlaceholder('dd/mm/aaaa').nth(1).fill(displayDateInMonths(3));

    await page.getByRole('button', { name: 'Enviar visita' }).click();
    await expect(page.getByRole('heading', { name: 'Visita salva com sucesso!' })).toBeVisible();

    const requests = await mockApi.requests();
    const payload = readVisitPayload(requests.find((request) => request.method === 'POST' && request.path === '/promotor/visit'));
    expect(payload).toMatchObject({ establishment: 500, isDraft: false });
    expect(payload).not.toHaveProperty('beforeImages');
    expect(payload).not.toHaveProperty('afterImages');
    expect(requests.some((request) => request.path.includes('uploads'))).toBe(false);
  });

  test('editar uma visita antiga mantém as fotos dela, em modo leitura', async ({ page }) => {
    await page.goto(`/visitas/${LEGACY_PHOTO_VISIT_ID}/editar`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.getByText('Esta visita tem 2 fotos registradas antes da mudança.', { exact: false })).toBeVisible();

    await page.locator('#observation').fill('Revisada depois da mudança');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByRole('heading', { name: 'Visita salva com sucesso!' })).toBeVisible();

    const requests = await mockApi.requests();
    const payload = readVisitPayload(
      requests.find((request) => request.method === 'PUT' && request.path === `/promotor/visit/${LEGACY_PHOTO_VISIT_ID}`)
    );
    expect(payload.observation).toBe('Revisada depois da mudança');
    expect(payload).not.toHaveProperty('beforeImages');
    expect(payload).not.toHaveProperty('afterImages');

    await page.goto(`/visitas/${LEGACY_PHOTO_VISIT_ID}`);
    await expect(page.getByText('Revisada depois da mudança')).toBeVisible();
    for (const name of ['Imagem de antes da visita 1', 'Imagem de depois da visita 1']) {
      const image = page.getByRole('img', { name });
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    }
  });
});
