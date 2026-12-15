import { expect, login, mockApi, test } from './fixtures';

// Promotor usa o app no celular, em campo.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

// API simulada: 23 visitas da Ana, das quais as 2 mais recentes (Loja Teste 23 e 22) são
// rascunhos. Desde a FIUFIU-38 os rascunhos ficam fixados no topo da primeira página e a
// lista paginada traz só as 21 visitas enviadas.
test.describe('Home do promotor', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('lista as visitas do promotor com paginação', async ({ page }) => {
    const drafts = page.getByRole('list', { name: 'Rascunhos' });
    const sent = page.getByRole('list', { name: 'Visitas enviadas' });

    await expect(page.getByRole('heading', { name: 'Visitas', exact: true })).toBeVisible();
    await expect(drafts.locator('article')).toHaveCount(2);
    await expect(drafts.getByText('Loja Teste 23')).toBeVisible();
    await expect(drafts.getByText('Rascunho', { exact: true }).first()).toBeVisible();
    await expect(sent.locator('article')).toHaveCount(10);
    await expect(sent.getByText('Loja Teste 21')).toBeVisible();
    await expect(page.getByText('Página 1 de 3 · 21 visitas enviadas')).toBeVisible();
    await expect(page.getByText('Gôndola reorganizada; falta etiqueta de preço.')).toBeVisible();
    await expect(page.getByText('Nenhuma visita cadastrada ainda.')).toHaveCount(0);
  });

  test('a próxima página troca os itens da lista', async ({ page }) => {
    await page.getByRole('link', { name: 'Próxima' }).click();
    await page.waitForURL('/promotor?page=2');

    await expect(page.getByText('Página 2 de 3 · 21 visitas enviadas')).toBeVisible();
    await expect(page.getByText('Loja Teste 11')).toBeVisible();
    // Os itens da página 1 não podem ficar presos no estado da lista.
    await expect(page.getByText('Loja Teste 21')).toHaveCount(0);
    // Rascunhos ficam fixados só na primeira página.
    await expect(page.getByText('Loja Teste 23')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Visitas enviadas' }).locator('article')).toHaveCount(10);
  });

  test('a última página desabilita "Próxima" e "Anterior" volta', async ({ page }) => {
    await page.goto('/promotor?page=3');
    await expect(page.getByRole('list', { name: 'Visitas enviadas' }).locator('article')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Próxima' })).toHaveAttribute('aria-disabled', 'true');

    await page.getByRole('link', { name: 'Anterior' }).click();
    await page.waitForURL('/promotor?page=2');
    await expect(page.getByText('Loja Teste 11')).toBeVisible();
  });

  test('uma página além do fim mostra estado vazio específico', async ({ page }) => {
    await page.goto('/promotor?page=9');
    await expect(page.getByText('Não há visitas nesta página.')).toBeVisible();
  });

  test('API fora do ar mostra erro com "Tentar novamente", que recupera a lista', async ({ page }) => {
    await mockApi.control({ visitsStatus: 500 });
    await page.goto('/promotor');

    const error = page.getByText('Não foi possível carregar suas visitas');
    await expect(error).toBeVisible();
    // Erro não pode parecer "nenhuma visita".
    await expect(page.getByText('Nenhuma visita cadastrada ainda.')).toHaveCount(0);

    await mockApi.control({ visitsStatus: 200 });
    await page.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(page.getByRole('list', { name: 'Visitas enviadas' }).locator('article')).toHaveCount(10);
    await expect(error).toHaveCount(0);
  });

  test('excluir rascunho tira o card e atualiza a contagem de rascunhos', async ({ page }) => {
    const draft = page.locator('article', { hasText: 'Loja Teste 23' });

    page.once('dialog', (dialog) => dialog.accept());
    await draft.getByRole('button', { name: 'Excluir rascunho' }).click();

    await expect(page.getByText('Rascunho excluído com sucesso.')).toBeVisible();
    await expect(draft).toHaveCount(0);
    await expect(page.getByText('Loja Teste 22')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rascunhos (1)' })).toBeVisible();
    // Rascunho não entra no total de visitas enviadas.
    await expect(page.getByText(/· 21 visitas enviadas/)).toBeVisible();

    const requests = await mockApi.requests();
    expect(requests).toContainEqual(expect.objectContaining({ method: 'DELETE', path: '/promotor/visit/1023' }));
  });

  test('o detalhe da visita abre a partir da lista', async ({ page }) => {
    await page.locator('article').first().getByRole('link', { name: 'Ver' }).click();
    await page.waitForURL(/\/visitas\/\d+$/);

    await expect(page.getByText('Loja Teste 23').first()).toBeVisible();
    await expect(page.getByRole('img', { name: 'Fiu-Fiu' })).toBeVisible();
  });

  test('o detalhe compartilha ou copia a visita, com os botões embaixo do Voltar', async ({ page }) => {
    await page.locator('article').first().getByRole('link', { name: 'Ver' }).click();
    await page.waitForURL(/\/visitas\/\d+$/);
    // O "Ver" navega sem recarregar: o compartilhamento simulado entra já na página do detalhe.
    await page.evaluate(() => {
      (window as unknown as { __shared: unknown[] }).__shared = [];
      navigator.share = async (data) => {
        (window as unknown as { __shared: unknown[] }).__shared.push(data);
      };
      (window as unknown as { __copied: string[] }).__copied = [];
      navigator.clipboard.writeText = async (text) => {
        (window as unknown as { __copied: string[] }).__copied.push(text);
      };
    });

    const back = page.getByRole('link', { name: 'Voltar', exact: true });
    const share = page.getByRole('button', { name: 'Compartilhar' });
    await expect(page.getByRole('button', { name: /Copiar informações/ })).toHaveCount(0);
    expect((await share.boundingBox())!.y).toBeGreaterThan((await back.boundingBox())!.y);

    await share.click();
    const shared = await page.evaluate(() => (window as unknown as { __shared: Array<{ text: string }> }).__shared);
    expect(shared).toHaveLength(1);
    expect(shared[0].text).toContain('Loja Teste 23');

    // Copiar vai direto para a área de transferência, sem abrir o compartilhamento,
    // e o próprio botão fica verde com "Copiado" (sem texto embaixo).
    const copy = page.getByRole('button', { name: 'Copiar', exact: true });
    expect(Math.abs((await copy.boundingBox())!.y - (await share.boundingBox())!.y)).toBeLessThan(2); // mesma linha
    await copy.click();
    const copiedButton = page.getByRole('button', { name: 'Copiado', exact: true });
    await expect(copiedButton).toBeVisible();
    await expect(copiedButton).toHaveCSS('background-color', 'rgb(86, 141, 0)'); // #568D00
    await expect(page.locator('p', { hasText: 'Informações copiadas' })).toHaveCount(0);
    const copied = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);
    expect(copied).toEqual([shared[0].text]);
    expect(await page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared)).toHaveLength(1);

    // Volta ao normal depois de alguns segundos.
    await expect(page.getByRole('button', { name: 'Copiar', exact: true })).toBeVisible({ timeout: 5000 });
  });

  test('sessão recusada pela API limpa a sessão e avisa no login', async ({ page, context }) => {
    await mockApi.control({ visitsStatus: 401 });
    await page.goto('/promotor');

    await page.waitForURL('/login?sessao=expirada');
    await expect(page.getByRole('status')).toContainText('Sua sessão expirou');

    const sessionCookies = (await context.cookies()).filter((cookie) => cookie.name.startsWith('ff_'));
    expect(sessionCookies).toEqual([]);

    // Sem sessão, a home leva ao login, sem loop de redirecionamento.
    await page.goto('/promotor');
    await page.waitForURL(/\/login/);
  });
});

test.describe('Agenda do promotor', () => {
  test('mostra as lojas do promotor, sem permissão de edição', async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
    // exact: a home também tem o link "Ver agenda" no bloco "Para visitar".
    await page.getByRole('link', { name: 'Agenda', exact: true }).click();
    await page.waitForURL('/agenda');

    await expect(page.locator('article', { hasText: 'Centro' }).first()).toBeVisible();
    await expect(page.locator('article', { hasText: 'Norte' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  });
});

test.describe('Promotor não cria loja (FIUFIU-68)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('a agenda não oferece cadastro e /agenda/novo volta para a agenda', async ({ page }) => {
    await page.goto('/agenda');
    await expect(page.getByRole('link', { name: /adicionar loja|cadastrar loja|nova loja/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /adicionar loja|cadastrar loja|nova loja/i })).toHaveCount(0);

    await page.goto('/agenda/novo');
    await page.waitForURL('/agenda');
    await expect(page.getByRole('heading', { name: 'Cadastrar loja atendida' })).toHaveCount(0);
  });

  test('o seletor de loja da visita orienta a pedir o cadastro ao gestor', async ({ page }) => {
    await page.goto('/visitas/nova');

    await expect(page.getByText('Loja não encontrada? Peça ao seu gestor para cadastrar.')).toBeVisible();
    await expect(page.getByRole('link', { name: /adicionar loja|cadastrar loja|nova loja/i })).toHaveCount(0);
  });
});
