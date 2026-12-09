import type { Page } from '@playwright/test';

import { discardExpectedErrors, expect, login, mockApi, test, type MockRequest } from './fixtures';

// FIUFIU-70: cadastro de visitas sem sinal. Roda contra o build de produção, onde o
// service worker do PWA está ativo (no modo dev ele não é registrado).
test.skip(
  process.env.npm_lifecycle_event === 'test:e2e' && !process.env.CI && process.env.E2E_SERVER !== 'start',
  'O service worker só é registrado no build de produção (npm run test:e2e:prod).'
);

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const RUNTIME_CACHE = 'fiu-fiu-pwa-v3-runtime';

// Sem sinal, o que o app tenta buscar no servidor falha; é o esperado nestes testes.
const OFFLINE_ERRORS = [/ERR_INTERNET_DISCONNECTED/, /Failed to fetch/i, /NetworkError/i, /net::ERR_FAILED/];

function readVisitPayload(request: MockRequest) {
  const match = typeof request.body === 'string' ? request.body.match(/name="payload"\r?\n\r?\n([\s\S]*?)\r?\n--/) : null;
  return match ? (JSON.parse(match[1]) as Record<string, unknown>) : {};
}

/** Espera o app baixar as lojas e o service worker guardar as telas de visita. */
async function waitUntilReadyForOffline(page: Page) {
  await expect(page.getByRole('status', { name: 'Situação offline' })).toContainText('Lojas atualizadas para uso sem sinal');
  await expect
    .poll(
      () =>
        page.evaluate(async (cacheName) => {
          if (!navigator.serviceWorker.controller) return false;
          const cache = await caches.open(cacheName);
          return Boolean((await cache.match('/visitas/nova')) && (await cache.match('/visitas/pendentes')));
        }, RUNTIME_CACHE),
      { timeout: 30_000 }
    )
    .toBe(true);
}

async function registerVisit(page: Page, observation: string) {
  await page.goto('/visitas/nova');
  await expect(page.getByRole('heading', { name: 'Registrar visita' })).toBeVisible();

  await page.getByRole('button', { name: 'Buscar estabelecimento' }).click();
  await page.getByRole('button', { name: /Centro/ }).first().click();
  await page.locator('#observation').fill(observation);
  await page.getByRole('button', { name: 'Adicionar produto' }).click();
  await page.locator('select').first().selectOption('Cajazinha');
  await page.locator('input[type="number"]').first().fill('2');
  await page.getByRole('button', { name: 'Enviar visita' }).click();
}

test.describe('Visita sem sinal', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'promotor');
    await page.waitForURL('/promotor');
  });

  test('3 visitas em modo avião sobem ao reconectar, sem duplicar, e sobrevivem a fechar o app', async ({
    page,
    context,
    consoleErrors,
  }) => {
    await waitUntilReadyForOffline(page);
    await context.setOffline(true);

    for (const observation of ['Offline 1', 'Offline 2', 'Offline 3']) {
      await registerVisit(page, observation);
      await expect(page.getByRole('heading', { name: 'Visita guardada no aparelho' })).toBeVisible();
    }

    // A busca usou as lojas guardadas no aparelho.
    expect((await mockApi.requests()).filter((request) => request.method === 'POST' && request.path === '/promotor/visit')).toHaveLength(0);

    // Fechar e reabrir o app sem sinal mantém as visitas pendentes.
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto('/visitas/pendentes');
    const list = reopened.getByRole('list', { name: 'Visitas feitas neste aparelho' });
    await expect(list.getByRole('listitem')).toHaveCount(3);
    await expect(list.getByText('Aguardando')).toHaveCount(3);
    await expect(reopened.getByRole('status', { name: 'Situação offline' })).toContainText('3 visitas aguardando envio.');

    await context.setOffline(false);

    await expect(list.getByText('Enviada')).toHaveCount(3);
    const posts = (await mockApi.requests()).filter((request) => request.method === 'POST' && request.path === '/promotor/visit');
    const clientVisitIds = posts.map((request) => readVisitPayload(request).clientVisitId);
    expect(posts).toHaveLength(3);
    expect(new Set(clientVisitIds).size).toBe(3);
    const saved = (await mockApi.visits()).filter((visit) => String(visit.observation).startsWith('Offline'));
    expect(saved.map((visit) => visit.observation).sort()).toEqual(['Offline 1', 'Offline 2', 'Offline 3']);

    discardExpectedErrors(consoleErrors, OFFLINE_ERRORS);
  });

  test('a mesma visita enviada duas vezes gera um único registro', async ({ page, consoleErrors }) => {
    // A API grava, mas a resposta se perde: o app guarda a visita e tenta de novo.
    await mockApi.control({ visitCreateFailAfterSave: 1 });

    await registerVisit(page, 'Resposta perdida');
    await expect(page.getByRole('heading', { name: 'Visita guardada no aparelho' })).toBeVisible();

    // Abrir as pendentes com sinal reenvia sozinho.
    await page.goto('/visitas/pendentes');
    const list = page.getByRole('list', { name: 'Visitas feitas neste aparelho' });
    await expect(list.getByText('Enviada')).toHaveCount(1);

    const posts = (await mockApi.requests()).filter((request) => request.method === 'POST' && request.path === '/promotor/visit');
    expect(posts).toHaveLength(2);
    expect(readVisitPayload(posts[0]).clientVisitId).toBe(readVisitPayload(posts[1]).clientVisitId);
    expect((await mockApi.visits()).filter((visit) => visit.observation === 'Resposta perdida')).toHaveLength(1);

    discardExpectedErrors(consoleErrors, [/HTTP 503 POST .*\/api\/promotor\/visit$/]);
  });

  test('sem lojas guardadas e sem sinal, a busca orienta a abrir o app com internet', async ({ page, context, consoleErrors }) => {
    await waitUntilReadyForOffline(page);
    await page.evaluate(() => new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('fiu-fiu-offline');
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    }));
    await context.setOffline(true);

    await page.goto('/visitas/nova');
    await page.getByRole('button', { name: 'Buscar estabelecimento' }).click();
    await expect(page.getByText('Sem sinal e sem lojas guardadas neste aparelho.', { exact: false })).toBeVisible();

    discardExpectedErrors(consoleErrors, OFFLINE_ERRORS);
  });
});
