// API simulada da fiu-fiu-api para os testes de navegador (Playwright).
// Só dados fictícios: nenhum teste toca a API real.
//
// Endpoints de controle (usados pelos testes, não existem na API real):
//   POST /__reset    restaura os dados iniciais e o comportamento normal
//   POST /__control  muda o comportamento, ex.: { "visitsStatus": 500 } ou { "weeklyVehicleCheckDone": false }
//   GET  /__requests lista as requisições recebidas desde o último reset
//   GET  /__visits   lista as visitas gravadas (para conferir que não duplicou)
import http from 'node:http';

const PORT = Number(process.env.MOCK_API_PORT ?? 4010);

// Senha das contas fictícias acima (repetida em tests/e2e/fixtures.ts).
const TEST_PASSWORD = 'senha-teste';

const users = {
  'ana@teste.local': { id: 42, email: 'ana@teste.local', fullName: 'Ana Promotora (teste)', role: 'promotor' },
  'carlos@teste.local': { id: 7, email: 'carlos@teste.local', fullName: 'Carlos Comercial (teste)', role: 'comercial' },
};
const usersById = Object.fromEntries(Object.values(users).map((user) => [user.id, user]));

const DEFAULT_CONTROL = {
  visitsStatus: 200,
  agendaPatchRouteExists: true,
  visitCreateFailAfterSave: 0,
  // true: POST /promotor/visit responde 400 ESTABLISHMENT_NOT_FOUND (erro no formato { code, message }).
  visitCreateRejected: false,
  // false: o promotor não tem quilometragem registrada nesta semana (só na semana passada).
  weeklyVehicleCheckDone: true,
};

const dateKey = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
const daysAgo = (days) => dateKey(new Date(Date.now() - days * 86_400_000));

// Visita registrada antes da FIUFIU-69, quando o formulário ainda pedia fotos.
// Arquivos servidos pelo próprio app (public/), para a página carregar sem erro de rede.
const LEGACY_PHOTO_VISIT_ID = 1005; // repetido em tests/e2e/visita-sem-fotos.spec.ts
// Produto do catálogo real, para a visita passar na validação do formulário ao ser editada.
const LEGACY_PHOTOS = {
  beforeImages: ['/icon-192.png'],
  afterImages: ['/logo.svg'],
  products: [{ name: 'Cajazinha', quantity: 6, unit: 'unidade', expirationDate: 'indefinido' }],
};

function initialVisits() {
  // 23 visitas da Ana, mais recentes primeiro: as 2 primeiras são rascunhos.
  return Array.from({ length: 23 }, (_, index) => ({
    id: 1000 + 23 - index,
    promotorId: 42,
    establishment: `Loja Teste ${String(23 - index).padStart(2, '0')}`,
    establishmentId: 500 + (index % 3),
    visitDate: daysAgo(index),
    isDraft: index < 2,
    canEdit: true,
    observation: index === 0 ? 'Gôndola reorganizada; falta etiqueta de preço.' : null,
    products: [
      { name: 'Produto A', quantity: 12, unit: 'un', expirationDate: daysAgo(-60) },
      { name: 'Produto B', quantity: 4, unit: 'cx', expirationDate: 'indefinido' },
    ],
    ...(1000 + 23 - index === LEGACY_PHOTO_VISIT_ID ? LEGACY_PHOTOS : { beforeImages: [], afterImages: [] }),
  }));
}

/**
 * O app manda a visita como multipart, com o JSON no campo `payload` (igual à fiu-fiu-api,
 * `normalizeVisitPayload`). Devolve esse JSON, ou o próprio corpo se já vier em JSON.
 */
function readVisitPayload(body) {
  if (typeof body !== 'string') return body ?? {};
  const match = body.match(/name="payload"\r?\n\r?\n([\s\S]*?)\r?\n--/);
  try {
    return match ? JSON.parse(match[1]) : {};
  } catch {
    return {};
  }
}

/** Igual à fiu-fiu-api: campos de foto são opcionais; ausentes, não mexem nas fotos salvas. */
function applyVisitPayload(visit, payload) {
  const { establishment, establishmentId, visitDate, products, observation, isDraft } = payload;
  Object.assign(visit, {
    ...(establishment ?? establishmentId) !== undefined && { establishmentId: establishment ?? establishmentId },
    ...(visitDate !== undefined && { visitDate }),
    ...(products !== undefined && { products }),
    ...(observation !== undefined && { observation }),
    ...(isDraft !== undefined && { isDraft }),
    ...(payload.beforeImages !== undefined && { beforeImages: payload.beforeImages ?? [] }),
    ...(payload.afterImages !== undefined && { afterImages: payload.afterImages ?? [] }),
  });
  return visit;
}

function initialStores() {
  const ana = { promotorId: 42, promotorName: 'Ana Promotora (teste)', promotorEmail: 'ana@teste.local' };
  return [
    { id: 900, ...ana, clientId: 500, clientName: 'Mercado Teste Centro LTDA', fantasyName: 'Mercado Centro', nickname: 'Centro', city: 'Goiânia', state: 'GO', document: '00000000000100', address: 'Rua Teste', addressNumber: '10', neighborhood: 'Centro', daysBetweenVisits: 7, lastVisitDate: daysAgo(0), notes: null },
    { id: 901, ...ana, clientId: 501, clientName: 'Supermercado Teste Norte LTDA', fantasyName: 'Super Norte', nickname: 'Norte', city: 'Goiânia', state: 'GO', document: '00000000000200', address: 'Av. Teste', addressNumber: '200', neighborhood: 'Norte', daysBetweenVisits: 7, lastVisitDate: daysAgo(12), notes: 'Entrega às terças' },
    // Sem visita no histórico e última visita há 20 dias: vencida (aparece em "Para visitar").
    { id: 903, ...ana, clientId: 503, clientName: 'Atacado Teste Sul LTDA', fantasyName: 'Atacado Sul', nickname: 'Sul', city: 'Aparecida', state: 'GO', document: '00000000000300', address: 'Rua Sul', addressNumber: '30', neighborhood: 'Sul', daysBetweenVisits: 7, lastVisitDate: daysAgo(20), notes: null },
    { id: 902, promotorId: null, promotorName: null, promotorEmail: null, clientId: null, clientName: '', fantasyName: '', nickname: 'Loja Independente', city: '', state: '', document: '', address: '', addressNumber: null, neighborhood: '', daysBetweenVisits: 14, lastVisitDate: null, notes: null },
  ];
}

let state;
function reset() {
  state = {
    control: { ...DEFAULT_CONTROL },
    visits: initialVisits(),
    stores: initialStores(),
    commercialVisits: [],
    mileageChecks: [],
    requests: [],
  };
}
reset();

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const makeJwt = (user) =>
  [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: String(user.id), email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) + 86_400 }),
    'assinatura-de-teste',
  ].join('.');

function userFromAuth(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    return usersById[Number(payload.sub)] ?? null;
  } catch {
    return null;
  }
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'x-request-id': `mock-${Date.now()}` });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return raw;
  }
}

function route(method, path, body, req, url) {
  if (path === '/__reset' && method === 'POST') {
    reset();
    return [200, { ok: true }];
  }
  if (path === '/__control' && method === 'POST') {
    Object.assign(state.control, body);
    return [200, state.control];
  }
  if (path === '/__requests' && method === 'GET') return [200, state.requests];
  if (path === '/__visits' && method === 'GET') return [200, state.visits];

  if (path === '/promotor/signin' && method === 'POST') {
    const user = users[body?.email];
    if (!user || body?.password !== TEST_PASSWORD) return [401, { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha inválidos.' }];
    // Igual à fiu-fiu-api: o login devolve só o token; o perfil vem de GET /promotor/me.
    return [200, { accessToken: makeJwt(user) }];
  }

  const user = userFromAuth(req);
  if (!user) return [401, { code: 'INVALID_TOKEN', message: 'Sessão inválida ou expirada. Entre novamente.' }];

  if (path === '/promotor/me' && method === 'GET') return [200, { promotor: user }];

  // Permissões iguais às da fiu-fiu-api (src/lib/auth.ts): rotas de gestão só para a equipe
  // (aqui, o perfil comercial); o promotor comum só enxerga os próprios dados.
  const isStaff = user.role === 'comercial';
  const STAFF_ONLY = ['/promotors', '/promotors/agendas', '/promotor/monitor', '/visits', '/promotor/visits'];
  if ((STAFF_ONLY.includes(path) || path.startsWith('/commercial-visits')) && !isStaff) {
    return [403, { code: 'FORBIDDEN', message: 'Você não tem permissão para acessar este recurso.' }];
  }

  if (path === '/promotor/mileage' && method === 'GET') {
    // Por padrão o check-in da semana já foi feito, para o login seguir direto para a home.
    // Sem ele, só há o registro de 8 dias atrás (semana passada), e o app leva a /checkin.
    const previous = state.control.weeklyVehicleCheckDone
      ? { id: 1, promotorId: user.id, mileage: 12345, checkDate: dateKey(new Date()), imageUrl: null }
      : { id: 1, promotorId: user.id, mileage: 12000, checkDate: daysAgo(8), imageUrl: null };
    return [200, { checks: [previous, ...state.mileageChecks.filter((check) => check.promotorId === user.id)] }];
  }

  if (path === '/promotor/mileage' && method === 'POST') {
    const check = {
      id: state.mileageChecks.length + 2,
      promotorId: user.id,
      mileage: Number(body?.mileage ?? 0),
      checkDate: body?.checkDate ?? dateKey(new Date()),
      imageUrl: null,
    };
    state.mileageChecks.push(check);
    return [201, { mileageCheck: check }];
  }

  if (path === '/visits/report' && method === 'GET') {
    const { visitsStatus } = state.control;
    if (visitsStatus === 401) return [401, { code: 'INVALID_TOKEN', message: 'Sessão inválida ou expirada. Entre novamente.' }];
    if (visitsStatus !== 200) return [visitsStatus, { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente em instantes.' }];

    const promotorId = isStaff ? Number(url.searchParams.get('promotorId')) : user.id;
    const page = Number(url.searchParams.get('page') ?? 1);
    // Igual à fiu-fiu-api: `pageSize`, com `limit` como sinônimo; filtros `isDraft` e `search`.
    const limit = Number(url.searchParams.get('pageSize') ?? url.searchParams.get('limit') ?? 50);
    const isDraft = url.searchParams.get('isDraft');
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const mine = state.visits.filter(
      (visit) =>
        visit.promotorId === promotorId &&
        (isDraft === null || visit.isDraft === (isDraft === 'true')) &&
        (!search ||
          [visit.establishment, visit.observation, ...(visit.products ?? []).map((product) => product.name)]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(search)))
    );
    return [200, {
      visits: mine.slice((page - 1) * limit, page * limit),
      pagination: { page, pageSize: limit, total: mine.length, totalPages: Math.ceil(mine.length / limit) },
    }];
  }

  let match = path.match(/^\/visits\/(\d+)$/);
  if (match && method === 'GET') {
    const visit = state.visits.find((item) => item.id === Number(match[1]));
    const visible = visit && (isStaff || visit.promotorId === user.id);
    return visible ? [200, { visit }] : [404, { code: 'VISIT_NOT_FOUND', message: 'Visita não encontrada.' }];
  }

  if (path === '/promotor/visit' && method === 'POST') {
    if (state.control.visitCreateRejected) {
      return [400, { code: 'ESTABLISHMENT_NOT_FOUND', message: 'Estabelecimento não encontrado.' }];
    }
    const payload = readVisitPayload(body);

    // Igual à fiu-fiu-api (FIUFIU-70): mesmo clientVisitId do mesmo promotor não duplica.
    const existing = payload.clientVisitId
      ? state.visits.find((visit) => visit.promotorId === user.id && visit.clientVisitId === payload.clientVisitId)
      : null;
    if (existing) return [200, { visit: existing, duplicate: true }];

    const id = Math.max(0, ...state.visits.map((visit) => visit.id)) + 1;
    const visit = applyVisitPayload(
      { id, promotorId: user.id, establishment: 'Loja da visita nova', canEdit: true, isDraft: false, observation: null, products: [], beforeImages: [], afterImages: [], clientVisitId: payload.clientVisitId ?? null },
      payload
    );
    state.visits.unshift(visit);

    // Simula resposta perdida: a API grava, mas o app recebe erro e tenta de novo.
    if (state.control.visitCreateFailAfterSave > 0) {
      state.control.visitCreateFailAfterSave -= 1;
      return [503, { message: 'Service Unavailable' }];
    }

    return [201, { visit }];
  }

  match = path.match(/^\/promotor\/visit\/(\d+)$/);
  if (match && method === 'PUT') {
    const visit = state.visits.find((item) => item.id === Number(match[1]) && item.promotorId === user.id);
    if (!visit) return [404, { code: 'VISIT_NOT_FOUND', message: 'Visita não encontrada.' }];
    return [200, { visit: applyVisitPayload(visit, readVisitPayload(body)) }];
  }

  if (match && method === 'DELETE') {
    const index = state.visits.findIndex((item) => item.id === Number(match[1]));
    if (index === -1) return [404, { code: 'VISIT_NOT_FOUND', message: 'Visita não encontrada.' }];
    if (!state.visits[index].isDraft) return [400, { code: 'ONLY_DRAFT_CAN_BE_DELETED', message: 'Só é possível excluir visitas em rascunho.' }];
    const [removed] = state.visits.splice(index, 1);
    return [200, { deletedVisitId: removed.id }];
  }

  if (path === '/promotors/agendas' && method === 'GET') return [200, { agendas: state.stores }];

  match = path.match(/^\/promotors\/agenda\/(\w+)$/);
  if (match && method === 'GET') {
    if (!isStaff && match[1] !== String(user.id)) return [403, { code: 'FORBIDDEN', message: 'Você não tem permissão para acessar este recurso.' }];
    return [200, { agendas: state.stores.filter((store) => String(store.promotorId) === match[1]) }];
  }

  match = path.match(/^\/promotor\/agenda\/(\d+)$/);
  if (match && method === 'PATCH') {
    // Simula o serverless.yml sem a rota: o API Gateway responde 404.
    if (!state.control.agendaPatchRouteExists) return [404, { message: 'Not Found' }];
    const store = state.stores.find((item) => item.id === Number(match[1]));
    if (!store) return [404, { code: 'ATTENDED_STORE_NOT_FOUND', message: 'Loja atendida não encontrada.' }];
    Object.assign(store, body);
    return [200, { attendedStore: store }];
  }

  if (path === '/promotors' && method === 'GET') {
    return [200, { promotors: Object.values(users).filter((item) => item.role === 'promotor') }];
  }
  // Visitas comerciais: mesmo contrato da fiu-fiu-api (README, "Visitas comerciais").
  if (path === '/commercial-visits' && method === 'GET') return [200, { commercialVisits: state.commercialVisits }];
  if (path === '/commercial-visits' && method === 'POST') {
    const commercialVisit = {
      ...body,
      id: state.commercialVisits.length + 1,
      totalValue: body?.value ?? 0,
      submittedByEmail: user.email,
      createdAt: new Date().toISOString(),
    };
    state.commercialVisits.push(commercialVisit);
    return [201, { commercialVisit }];
  }
  match = path.match(/^\/commercial-visits\/(\d+)$/);
  if (match && (method === 'GET' || method === 'PUT')) {
    const commercialVisit = state.commercialVisits.find((item) => item.id === Number(match[1]));
    if (!commercialVisit) return [404, { code: 'COMMERCIAL_VISIT_NOT_FOUND', message: 'Visita comercial não encontrada.' }];
    if (method === 'PUT') Object.assign(commercialVisit, body, { totalValue: body?.value ?? commercialVisit.totalValue });
    return [200, { commercialVisit }];
  }
  if (path === '/clients' && method === 'GET') return [200, { clients: [] }];

  return [404, { message: `Mock sem rota para ${method} ${path}` }];
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const body = await readBody(req);

  if (!url.pathname.startsWith('/__')) {
    state.requests.push({ method: req.method, path: url.pathname, search: url.search, body });
  }

  const [status, payload] = route(req.method, url.pathname, body, req, url);
  send(res, status, payload);
});

server.listen(PORT, () => console.log(`mock-api ouvindo em http://localhost:${PORT}`));
