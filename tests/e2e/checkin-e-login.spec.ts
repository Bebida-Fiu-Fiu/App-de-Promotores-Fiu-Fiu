import { ACCOUNTS, expect, login, mockApi, test } from './fixtures';

// FIUFIU-71: check-in semanal de quilometragem e login com senha errada.

// Promotor usa o app no celular, em campo.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.describe('Check-in semanal de quilometragem', () => {
  test('sem registro na semana, o login leva ao check-in; pular registra e segue para a home', async ({ page }) => {
    await mockApi.control({ weeklyVehicleCheckDone: false });

    await login(page, 'promotor');
    await page.waitForURL('/checkin');
    await expect(page.getByRole('heading', { name: 'Digite a Quilometragem do Veículo' })).toBeVisible();

    // A foto do painel é obrigatória para confirmar.
    await page.getByPlaceholder('Ex.: 45230').fill('45230');
    await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
    await expect(page.getByText('Tire uma foto do painel antes de continuar.')).toBeVisible();

    await page.getByRole('button', { name: 'Pular quilometragem' }).click();
    await page.waitForURL('/promotor');

    const requests = await mockApi.requests();
    const mileagePost = requests.find((request) => request.method === 'POST' && request.path === '/promotor/mileage');
    expect(mileagePost?.body).toMatchObject({ promotorId: 42, mileage: 0 });

    // Com o registro da semana feito, o check-in não aparece de novo.
    await page.goto('/checkin');
    await page.waitForURL('/promotor');
  });

  test('com registro na semana, o login vai direto para a home', async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');

    const requests = await mockApi.requests();
    expect(requests.some((request) => request.method === 'POST' && request.path === '/promotor/mileage')).toBe(false);
  });
});

test.describe('Login', () => {
  test('senha errada mostra o erro e não entra no app', async ({ page, context }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#email').fill(ACCOUNTS.promotor.email);
    await page.locator('#password').fill('senha-errada');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    expect((await context.cookies()).some((cookie) => cookie.name === 'ff_access_token')).toBe(false);

    // Página protegida continua mandando para o login.
    await page.goto('/promotor');
    await page.waitForURL(/\/login/);
  });
});
