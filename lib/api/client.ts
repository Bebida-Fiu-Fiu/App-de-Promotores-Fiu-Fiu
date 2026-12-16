import 'server-only';

type PrimitiveRecord = Record<string, unknown>;

// A API responde todo erro como { code, message, fields? } (FIUFIU-39):
// - code: identificador estável (ex.: "VISIT_NOT_FOUND"), para decidir comportamento;
// - message: texto em pt-BR pronto para exibir (não traduza no app);
// - fields: só em validação, mensagem por campo (ex.: { cnpj: "CNPJ deve ter 14 dígitos." }).
export class ApiError extends Error {
  status: number;

  details: unknown;

  requestId: string | null;

  code: string | null;

  fields: Record<string, string> | null;

  constructor(message: string, status: number, details?: unknown, requestId: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.requestId = requestId;
    this.code = readErrorCode(details);
    this.fields = readErrorFields(details);
  }
}

/**
 * Mensagem para exibir ao usuário. Usa o texto da API quando ela respondeu no formato
 * padrão (com `code`); senão (ex.: 502 do API Gateway, em inglês) usa o fallback do app.
 */
export function apiErrorMessage(error: unknown, fallbackMessage: string) {
  return error instanceof ApiError && error.code && error.message ? error.message : fallbackMessage;
}

function readErrorCode(payload: unknown) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const code = (payload as PrimitiveRecord).code;
  return typeof code === 'string' && code ? code : null;
}

function readErrorFields(payload: unknown) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const fields = (payload as PrimitiveRecord).fields;

  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    return null;
  }

  const entries = Object.entries(fields).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== ''
  );

  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

function getApiBaseUrl() {
  const baseUrl =
    process.env.FIU_FIU_API_BASE_URL?.trim() ||
    process.env.BASE_URL?.trim();

  if (!baseUrl) {
    throw new Error('FIU_FIU_API_BASE_URL ou BASE_URL não configurada.');
  }

  return baseUrl.replace(/\/+$/, '');
}

function tryParseJsonLikeText(text: string) {
  const trimmedText = text.trim();

  if (
    (!trimmedText.startsWith('{') || !trimmedText.endsWith('}')) &&
    (!trimmedText.startsWith('[') || !trimmedText.endsWith(']'))
  ) {
    return null;
  }

  try {
    return JSON.parse(trimmedText);
  } catch {
    const normalizedText = trimmedText
      .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_match, value: string) => JSON.stringify(value));

    try {
      return JSON.parse(normalizedText);
    } catch {
      return null;
    }
  }
}

async function parseResponseBody(response: Response) {
  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('application/json')) {
    return response.json();
  }

  const text = await response.text();

  if (!text) {
    return null;
  }

  const trimmedText = text.trim();

  const parsedJsonLikeText = tryParseJsonLikeText(trimmedText);

  if (parsedJsonLikeText !== null) {
    return parsedJsonLikeText;
  }

  return { message: text };
}

function extractErrorMessage(payload: unknown, fallbackMessage: string) {
  if (!payload || typeof payload !== 'object') {
    return fallbackMessage;
  }

  const message = (payload as PrimitiveRecord).message;

  if (typeof message !== 'string' || !message.trim()) {
    return fallbackMessage;
  }

  // Validação: a mensagem geral ("Dados inválidos...") sozinha não diz o que corrigir;
  // acrescenta a do primeiro campo, que a API já manda em pt-BR.
  const [firstFieldMessage] = Object.values(readErrorFields(payload) ?? {});

  return firstFieldMessage && !message.includes(firstFieldMessage)
    ? `${message.trim()} ${firstFieldMessage}`
    : message;
}

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  token?: string;
  body?: unknown;
  headers?: HeadersInit;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
};

function normalizeAuthorizationToken(token: string) {
  const trimmed = token.trim().replace(/^['"]|['"]$/g, '');

  if (!trimmed) {
    return '';
  }

  if (/^bearer\s+/i.test(trimmed)) {
    return trimmed.replace(/^bearer\s+/i, '').trim();
  }

  return trimmed;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}) {
  const result = await apiRequestWithMeta<T>(path, options);
  return result.data;
}

export async function apiRequestWithMeta<T>(path: string, options: ApiRequestOptions = {}) {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(options.headers);

  if (options.token) {
    const normalizedToken = normalizeAuthorizationToken(options.token);

    if (normalizedToken) {
      headers.set('Authorization', `Bearer ${normalizedToken}`);
    }
  }

  let body: BodyInit | undefined;
  const isFormDataBody =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined) {
    if (isFormDataBody) {
      body = options.body as FormData;
    } else {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(options.body);
    }
  }

  console.log('[FIU-FIU API REQUEST]', {
    method: options.method ?? 'GET',
    url,
    hasBody: options.body !== undefined,
  });

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body,
    cache: options.cache ?? 'no-store',
    next: options.next,
  });

  const payload = await parseResponseBody(response);

  console.log('[FIU-FIU API RESPONSE]', {
    method: options.method ?? 'GET',
    url,
    status: response.status,
    ok: response.ok,
    requestId:
      response.headers.get('apigw-requestid') ??
      response.headers.get('x-request-id'),
  });

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, 'Não foi possível concluir a requisição para a API externa.'),
      response.status,
      payload,
      response.headers.get('apigw-requestid') ?? response.headers.get('x-request-id')
    );
  }

  return {
    data: payload as T,
    headers: response.headers,
    status: response.status,
  };
}

export function isRecord(value: unknown): value is PrimitiveRecord {
  return typeof value === 'object' && value !== null;
}

export function readArrayPayload<T>(payload: unknown, keys: string[]) {
  if (Array.isArray(payload)) {
    return payload as T[];
  }

  if (!isRecord(payload)) {
    return [];
  }

  for (const key of keys) {
    const value = payload[key];

    if (Array.isArray(value)) {
      return value as T[];
    }
  }

  return [];
}
