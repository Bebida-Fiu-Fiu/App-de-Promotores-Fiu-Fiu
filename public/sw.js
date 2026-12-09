// Service worker do PWA. Telas visitadas ficam no cache para abrir sem sinal; as
// telas de visita (lista, nova visita e visitas pendentes) são guardadas pelo app
// com a mensagem CACHE_PAGES (FIUFIU-70), junto com os arquivos JS/CSS delas.
const CACHE_VERSION = "fiu-fiu-pwa-v3";
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const APP_SHELL_ASSETS = [
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon.png",
  "/apple-icon.png",
];
// Sem sinal e sem a tela pedida no cache: abre a home do promotor guardada.
const OFFLINE_FALLBACK_PAGES = ["/promotor", "/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== APP_SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

/**
 * Resposta que pode ser guardada como tela: 200 e sem redirecionamento. Uma
 * resposta redirecionada (ex.: sessão expirada levando ao login) não pode ser
 * devolvida para uma navegação e quebraria a tela offline.
 */
function isCacheablePage(response) {
  return response.ok && !response.redirected && response.type === "basic";
}

/** Arquivos do Next citados no HTML (scripts, CSS e chunks carregados depois). */
function extractStaticAssets(html) {
  const assets = new Set();

  for (const match of html.matchAll(/\/_next\/static\/[^"'\s\\)]+/g)) {
    assets.add(match[0]);
  }

  // Chunks citados no payload do React sem o prefixo "/_next/".
  for (const match of html.matchAll(/(?<![\w/])static\/(?:chunks|css)\/[^"'\s\\)]+/g)) {
    assets.add(`/_next/${match[0]}`);
  }

  return [...assets];
}

async function cacheStaticAssets(cache, assets) {
  await Promise.all(
    assets.map(async (asset) => {
      if (await cache.match(asset)) {
        return;
      }

      try {
        const response = await fetch(asset);
        if (response.ok) {
          await cache.put(asset, response);
        }
      } catch {
        // Sem rede no meio do caminho: fica para a próxima vez.
      }
    })
  );
}

async function cachePages(urls) {
  const cache = await caches.open(RUNTIME_CACHE);

  for (const url of urls) {
    try {
      const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });

      if (!isCacheablePage(response)) {
        continue;
      }

      const html = await response.clone().text();
      await cache.put(url, response);
      await cacheStaticAssets(cache, extractStaticAssets(html));
    } catch {
      // Sem rede: mantém o que já estava no cache.
    }
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;

  if (data && data.type === "CACHE_PAGES" && Array.isArray(data.urls)) {
    event.waitUntil(cachePages(data.urls.filter((url) => typeof url === "string" && url.startsWith("/"))));
  }
});

async function matchOfflinePage(request) {
  const exact = await caches.match(request);
  if (exact) {
    return exact;
  }

  // Mesma tela com outros parâmetros (ex.: /visitas/nova?clientId=...): o app lê os
  // parâmetros da URL no navegador.
  const samePath = await caches.match(request, { ignoreSearch: true });
  if (samePath) {
    return samePath;
  }

  for (const fallback of OFFLINE_FALLBACK_PAGES) {
    const page = await caches.match(fallback);
    if (page) {
      return page;
    }
  }

  return Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheablePage(response)) {
            const responseClone = response.clone();
            void caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, responseClone));
          }

          return response;
        })
        .catch(() => matchOfflinePage(request))
    );

    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/manifest.webmanifest" ||
    APP_SHELL_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(async (cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      })
    );
  }
});
