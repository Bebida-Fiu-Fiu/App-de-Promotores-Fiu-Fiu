/**
 * Teste de contrato (FIUFIU-71): toda rota que o app chama na fiu-fiu-api precisa existir
 * (método + caminho) no `serverless.yml` dela.
 *
 * - Sempre: compara as chamadas do app com a cópia da lista de rotas guardada em
 *   `tests/contract/fiu-fiu-api-routes.json` (é o que roda no CI, sem o repositório da API).
 * - Com o repositório da API ao lado do app (`../fiu-fiu-api`, ou `FIU_FIU_API_DIR`): compara também
 *   com o `serverless.yml` real e confere se a cópia está atualizada.
 *   Para atualizar a cópia: `npm run test:contract:update`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  collectAppApiCalls,
  extractApiCalls,
  findMissingRoutes,
  normalizeRoute,
  parseServerlessRoutes,
  type AppApiCall,
} from './api-routes';

const ROOT_DIR = resolve(__dirname, '../..');
const ROUTES_COPY_FILE = join(__dirname, 'fiu-fiu-api-routes.json');
const API_DIR = resolve(ROOT_DIR, process.env.FIU_FIU_API_DIR ?? '../fiu-fiu-api');
const SERVERLESS_FILE = join(API_DIR, 'serverless.yml');
const hasLocalApi = existsSync(SERVERLESS_FILE);

const appCalls = collectAppApiCalls(ROOT_DIR);

function describeMissing(missing: AppApiCall[]) {
  return missing.map((call) => `${call.route} (chamada em ${call.file})`).join('\n');
}

describe('leitura das rotas', () => {
  it('extrai método e caminho das chamadas, com parâmetros como {}', () => {
    const source = `
      export function a(token: string) {
        return apiRequest('/promotor/me', { token });
      }
      export function b(id: number) {
        return apiRequestWithMeta<Payload>(
          \`/promotor/visit/\${encodeURIComponent(String(id))}?x=1\`,
          { method: 'PUT', token }
        );
      }
      export function c() {
        return apiRequest(\`/promotors/agenda/\${id}\`, { method: "DELETE" });
      }
    `;

    expect(extractApiCalls(source).map((call) => call.route)).toEqual([
      'GET /promotor/me',
      'PUT /promotor/visit/{}',
      'DELETE /promotors/agenda/{}',
    ]);
  });

  it('ignora a definição de apiRequest e chamadas sem caminho literal', () => {
    const source = `
      export async function apiRequest<T>(path: string, options = {}) {}
      const x = apiRequest(path, { method: 'POST' });
    `;

    expect(extractApiCalls(source)).toEqual([]);
  });

  it('lê os eventos httpApi/http do serverless.yml, em qualquer ordem de chaves', () => {
    const yaml = `
functions:
  signin:
    handler: src/functions/signin.handler
    events:
      - httpApi:
          path: /promotor/signin
          method: post
  visit:
    handler: src/functions/visit.handler
    events:
      - httpApi:
          method: PUT
          path: '/promotor/visit/{visitId}'
      - http:
          path: /visits/{id}
          method: get
`;

    expect(parseServerlessRoutes(yaml)).toEqual([
      'GET /visits/{}',
      'POST /promotor/signin',
      'PUT /promotor/visit/{}',
    ]);
  });

  it('acha a chamada do app que não existe na API', () => {
    const calls = [
      { route: normalizeRoute('get', '/promotor/me'), file: 'lib/api/promotor.ts' },
      { route: normalizeRoute('post', '/promotor/visit/{id}/fotos'), file: 'lib/api/promotor.ts' },
    ];

    expect(findMissingRoutes(calls, ['GET /promotor/me', 'POST /promotor/visit'])).toEqual([calls[1]]);
  });
});

describe('contrato com a fiu-fiu-api', () => {
  it('encontra as chamadas do app à API', () => {
    // Se cair muito, a leitura das chamadas quebrou (e o teste de contrato deixaria rotas passarem).
    expect(appCalls.length).toBeGreaterThanOrEqual(20);
    expect(appCalls.map((call) => call.route)).toContain('POST /promotor/visit');
  });

  it('toda rota chamada pelo app existe na cópia da lista de rotas da API', () => {
    const routesCopy = JSON.parse(readFileSync(ROUTES_COPY_FILE, 'utf8')) as string[];
    const missing = findMissingRoutes(appCalls, routesCopy);

    expect(missing, `Rotas que o app chama e a fiu-fiu-api não tem:\n${describeMissing(missing)}`).toEqual([]);
  });

  it.runIf(hasLocalApi)('toda rota chamada pelo app existe no serverless.yml da fiu-fiu-api local', () => {
    const missing = findMissingRoutes(appCalls, parseServerlessRoutes(readFileSync(SERVERLESS_FILE, 'utf8')));

    expect(missing, `Rotas que o app chama e a fiu-fiu-api não tem:\n${describeMissing(missing)}`).toEqual([]);
  });

  it.runIf(hasLocalApi)('a cópia da lista de rotas está igual ao serverless.yml (npm run test:contract:update)', async () => {
    const routes = parseServerlessRoutes(readFileSync(SERVERLESS_FILE, 'utf8'));

    await expect(`${JSON.stringify(routes, null, 2)}\n`).toMatchFileSnapshot(ROUTES_COPY_FILE);
  });
});
