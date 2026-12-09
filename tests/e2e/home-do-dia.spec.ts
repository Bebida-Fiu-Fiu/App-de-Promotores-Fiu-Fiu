import { expect, login, test } from './fixtures';

// FIUFIU-38: home do promotor orientada ao dia.
// Na API simulada: "Sul" está vencida (última visita há 20 dias, a cada 7), "Norte"
// vence em 3 dias e "Centro" está em dia.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.describe('Home orientada ao dia', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('"Para visitar" lista vencidas e com prazo próximo, a mais atrasada primeiro', async ({ page }) => {
    const toVisit = page.getByRole('list', { name: 'Lojas para visitar' });

    await expect(page.getByRole('heading', { name: 'Para visitar' })).toBeVisible();
    await expect(toVisit.getByRole('listitem')).toHaveCount(2);
    await expect(toVisit.getByRole('listitem').nth(0)).toContainText('Sul');
    await expect(toVisit.getByRole('listitem').nth(0)).toContainText(/Vencida há \d+ dias/);
    await expect(toVisit.getByRole('listitem').nth(1)).toContainText('Norte');
    await expect(toVisit.getByRole('listitem').nth(1)).toContainText(/Vence (hoje|amanhã|em \d+ dias)/);
    await expect(toVisit.getByText('Centro')).toHaveCount(0);
  });

  test('do app aberto à visita iniciada em 1 toque', async ({ page }) => {
    await page.getByRole('link', { name: 'Iniciar visita em Sul' }).click();

    await page.waitForURL(/\/visitas\/nova\?/);
    await expect(page.getByRole('heading', { name: 'Registrar visita' })).toBeVisible();
    await expect(page.getByPlaceholder('Selecione um estabelecimento na busca acima')).toHaveValue('Sul');
    await expect(page.getByText('Atacado Sul').first()).toBeVisible();
  });

  test('busca por loja filtra a lista e mantém a busca ao paginar', async ({ page }) => {
    const sent = page.getByRole('list', { name: 'Visitas enviadas' });

    await page.getByRole('searchbox', { name: 'Buscar visitas por loja' }).fill('Loja Teste 05');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.waitForURL('/promotor?q=Loja+Teste+05');

    await expect(page.getByText('Resultados para')).toContainText('Loja Teste 05');
    await expect(sent.locator('article')).toHaveCount(1);
    await expect(sent.getByText('Loja Teste 05')).toBeVisible();
    // Na busca, o foco é a lista: sem "Para visitar".
    await expect(page.getByRole('heading', { name: 'Para visitar' })).toHaveCount(0);

    await page.goto('/promotor?q=Loja+Teste');
    await expect(page.getByText('Página 1 de 3 · 21 visitas enviadas')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Próxima' })).toHaveAttribute('href', '/promotor?page=2&q=Loja+Teste');

    await page.getByRole('link', { name: 'Limpar busca' }).click();
    await page.waitForURL('/promotor');
    await expect(page.getByRole('heading', { name: 'Para visitar' })).toBeVisible();
  });

  test('busca sem resultado mostra estado vazio específico', async ({ page }) => {
    await page.goto('/promotor?q=nao-existe');
    await expect(page.getByText('Nenhuma visita enviada encontrada para essa busca.')).toBeVisible();
  });
});
