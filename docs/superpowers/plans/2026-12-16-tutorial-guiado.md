# Tutorial guiado por tela: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam caixas de seleção (`- [ ]`) para acompanhamento.

**Objetivo:** criar um tour curto do React Joyride em cada tela autenticada. O tour abre sozinho na primeira visita e pode ser aberto de novo por "Ver tutorial" no menu.

**Arquitetura:**
- Os passos de cada tour (alvo, título, texto) ficam num módulo puro, `lib/guided-tour.ts`. Ele também cuida da memória do que já foi visto e da escolha dos alvos visíveis.
- Um componente cliente, `GuidedTour`, montado pelo `AppShell`, recebe o id do tour da página e roda o Joyride com um balão próprio, feito com os componentes base.
- Os elementos destacados ganham o atributo `data-tour="<id>"`.

**Tecnologias:** Next 16 (App Router), React 19, `react-joyride@3.2.x` (exporta `Joyride` e `useJoyride`), Tailwind 4 com os tokens do tema, Vitest e Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-tutorial-guiado-design.md`

## Restrições globais

- `react-joyride` fixo em `3.2.x`. A 2.x não funciona com o React 19.
- Cores só por tokens (`tests/lib/style-guard.test.ts`): nada de hexadecimal, `rgb()` nem degradê em `app/` e `components/`. Nas opções de estilo do Joyride, use `var(--color-…)`.
- Alvos de toque de 44 px (`min-h-11`), foco visível e nenhuma rolagem horizontal a partir de 320 px.
- Animação desligada com `prefers-reduced-motion: reduce`.
- Textos em pt-BR com acentuação. Rótulos usados em mais de um lugar vão para `MESSAGES.tour` em `lib/messages.ts`.
- A cobertura de `lib/` em `vitest.config.ts` não pode cair.
- Antes de concluir, `npm run verify` precisa passar.
- `components/layout/top-bar.tsx` tem uma alteração do usuário ainda não commitada (tirou `bg-logo-bg` do link do logo). Não commite essa alteração. Antes da Tarefa 2, pergunte ao usuário se ele quer commitá-la antes ou deixá-la de fora. Nesse segundo caso, faça o stage só dos seus trechos, gerando o patch com `git diff` e aplicando com `git apply --cached`.

## Pontos de atenção na revisão

1. **Parte que não está na tela** (lista vazia, sem "Para visitar", sem rascunho): o passo é pulado e o contador conta só os passos que ficaram. Teste: `resolveTourTargets` na Tarefa 1.
2. **Mesmo alvo nas duas navegações:** a barra inferior e a lateral usam o mesmo `data-tour`, e o tour aponta para a que está visível. Testes: resolvedor (Tarefa 1) e e2e em 390 px (Tarefa 3).
3. **Oferta "Continuar de onde parou" ou diálogo aberto:** o tour não abre sozinho por cima. Teste: e2e da Nova visita com cópia local (Tarefa 3).
4. **Armazenamento bloqueado** (`localStorage` lança erro): o tour não abre sozinho e nada quebra. Teste: `hasSeenTour` e `markTourSeen` com armazenamento que lança erro (Tarefa 1).
5. **Testes de navegador antigos:** o tour não pode abrir sozinho no meio deles. A fixture marca os tours como vistos por padrão (Tarefa 2), e a suíte inteira rodando no `verify` confirma.

---

### Tarefa 1: módulo puro dos tours

**Arquivos:**
- Criar: `lib/guided-tour.ts`
- Alterar: `lib/messages.ts` (grupo `tour`)
- Teste: `tests/lib/guided-tour.test.ts`

**Interfaces (produz):**
```ts
export type TourId =
  | 'promotor-home' | 'agenda' | 'nova-visita' | 'pendentes' | 'visita-detalhe'
  | 'comercial-home' | 'comercial-novo';
export type TourStep = { target: string; title: string; content: string };   // target = seletor CSS
export const ALL_TOUR_IDS: readonly TourId[];
export const TOUR_VERSIONS: Record<TourId, number>;                         // todos 1
export const START_TOUR_EVENT = 'ff:start-tour';
export const TOUR_BLOCKER_SELECTOR = 'dialog[open], [data-tour-blocker]';
export function tourTarget(id: string): string;                              // '[data-tour="id"]'
export function getTourSteps(tourId: TourId, role: UserRole): TourStep[];
export function getTourStorageKey(owner: string, tourId: TourId): string;    // `fiufiu-tour:${owner.trim().toLowerCase()}:${tourId}`
export function hasSeenTour(storage: Pick<Storage,'getItem'> | null, owner: string, tourId: TourId): boolean;
export function markTourSeen(storage: Pick<Storage,'setItem'> | null, owner: string, tourId: TourId): void;
export function seenTourEntries(owner: string): Array<[key: string, value: string]>; // todos os tours, para a fixture e2e
export function resolveTourTargets<E>(
  steps: TourStep[],
  query: (selector: string) => E[],
  isVisible: (element: E) => boolean
): Array<Omit<TourStep, 'target'> & { target: E }>;
```
- O valor guardado é `String(TOUR_VERSIONS[tourId])`. O tour conta como visto só se o valor bate com a versão atual.
- `hasSeenTour` e `markTourSeen` envolvem o acesso em `try/catch`. Se o acesso falhar, `hasSeenTour` devolve `true`, para o tour não abrir sozinho.
- O arquivo não pode ter imports de valor com o alias `@/`, porque a fixture do Playwright importa por caminho relativo. `import type` pode, porque some na compilação.
- `MESSAGES.tour`: `{ open: 'Ver tutorial', next: 'Próximo', back: 'Voltar', finish: 'Concluir', skip: 'Pular tutorial' }`.

**Conteúdo dos tours.** Ids de `data-tour` e textos. Ajuste fino do texto é livre, com 1 a 2 frases curtas por passo.

| Tour | Perfil | Passos (`data-tour` → título: texto) |
| --- | --- | --- |
| `promotor-home` | promotor | `nav` → Navegação: Por aqui você vai para Início, Agenda, Nova visita e Pendentes. · `home-new-visit` → Nova visita: Registre o que encontrou na loja. Dá para salvar como rascunho e terminar depois. · `offline-status` → Sinal e envio: Mostra quando você está sem sinal e quantas visitas esperam envio. · `stores-to-visit` → Para visitar: Lojas com visita vencida, com prazo próximo ou de primeira visita. Toque em "Iniciar visita" para começar. · `visit-search` → Busca: Encontre suas visitas enviadas. · `visit-list` → Suas visitas: Rascunhos ficam no topo, com "Continuar". Toque numa visita para ver os detalhes e compartilhar. · `menu` → Menu: Troque o tema, reveja este tutorial ou saia da conta. |
| `comercial-home` | comercial | `nav` → Navegação: Por aqui você vai para Comercial e Agenda. · `commercial-new` → Novo cliente: Abre o formulário de cadastro de cliente. · `commercial-search` → Pesquisa: Procure pelo cliente, nome fantasia, telefone ou e-mail. · `commercial-list` → Clientes: Toque num cliente para ver o relatório e editar. · `menu` → (mesmo texto do promotor) |
| `agenda` | promotor | `agenda-filter` → Filtro: Filtre suas lojas pelo apelido, cliente ou observação. · `agenda-store` → Loja: Mostra de quantos em quantos dias a loja deve ser visitada e se a visita está em dia, perto do prazo ou vencida. · `agenda-register` → Registrar visita: Abre o formulário já com a loja escolhida. |
| `agenda` | comercial | `agenda-filter` (mesmo texto) · `agenda-promotor-filter` → Promotor: Veja as lojas de um promotor ou as que estão sem responsável. · `agenda-store` (mesmo texto) · `agenda-edit` → Editar: Ajuste os dados da loja. |
| `nova-visita` | promotor | `visit-form-title` → Salvo no aparelho: O que você preenche fica guardado neste aparelho. Se sair sem enviar, dá para continuar de onde parou. · `visit-store-search` → Loja: Em "Agenda", busca nas suas lojas, até sem sinal. Em "Geral", busca em todos os clientes e precisa de internet. · `visit-date` → Data: Dia em que a visita foi feita. · `visit-products` → Produtos: Adicione cada produto com quantidade, unidade e validade. Sabores especiais e quantidade 0 ficam com validade indefinida. · `visit-actions` → Enviar: "Salvar rascunho" guarda para terminar depois. "Enviar visita" conclui; sem sinal, a visita fica no aparelho e é enviada quando a conexão voltar. |
| `pendentes` | promotor | `offline-status` → Situação: Mostra a conexão e a fila de envio. · `pending-list` → Fila do aparelho: Visitas aguardando são enviadas sozinhas quando houver sinal. Se a visita deu erro, reenvie ou descarte. As enviadas ficam aqui por 7 dias. |
| `visita-detalhe` | ambos | `visit-detail-actions` → Ações: Um rascunho pode ser continuado ou excluído. Visita enviada não é editada. · `visit-share` → Compartilhar: Mande a visita pelo WhatsApp ou e-mail, ou copie o texto. |
| `comercial-novo` | comercial | `commercial-form` → Cadastro: Preencha os dados do cliente. · `commercial-submit` → Salvar: Envia o cadastro; o cliente aparece na lista. |

Um tour do perfil errado (por exemplo, `pendentes` para o comercial) devolve `[]`.

- [ ] **Passo 1: escrever os testes que falham** em `tests/lib/guided-tour.test.ts`:
  - `getTourSteps('promotor-home','promotor')`: os alvos, na ordem, são `['nav','home-new-visit','offline-status','stores-to-visit','visit-search','visit-list','menu'].map(tourTarget)`.
  - `getTourSteps('agenda','comercial')` contém `tourTarget('agenda-promotor-filter')` e `tourTarget('agenda-edit')`; `getTourSteps('agenda','promotor')` não contém nenhum dos dois.
  - `getTourSteps('pendentes','comercial')` é `[]`.
  - Para todo `TourId` e todo perfil, cada passo tem `title` e `content` não vazios, e nenhum texto contém "nao", "voce" ou "ate" sem acento (`/\b(nao|voce|ate)\b/i`).
  - `tourTarget('nav')` é `'[data-tour="nav"]'`.
  - `getTourStorageKey(' Ana@Teste.local ','agenda')` é `'fiufiu-tour:ana@teste.local:agenda'`.
  - Depois de `markTourSeen(mem,'a@b','agenda')`, `hasSeenTour(mem,'a@b','agenda')` é `true` e `hasSeenTour(mem,'a@b','pendentes')` é `false`.
  - Um valor guardado de versão antiga (`'0'`) faz `hasSeenTour` devolver `false`.
  - Com armazenamento cujo `getItem` lança erro, `hasSeenTour` é `true`. Com `setItem` que lança erro, `markTourSeen` não lança. Com `null`, `hasSeenTour` é `true`.
  - `seenTourEntries('a@b')` tem uma entrada por `ALL_TOUR_IDS`, e cada entrada faz `hasSeenTour` ser `true`.
  - `resolveTourTargets`: com `query` que devolve `[hidden, visible]` para `nav` e `[]` para `visit-list`, e `isVisible = e => e.visible`, o resultado tem o passo `nav` com `target === visible` e não tem o passo `visit-list`.
- [ ] **Passo 2:** rodar `npx vitest run tests/lib/guided-tour.test.ts`. Esperado: falha, porque o módulo ainda não existe.
- [ ] **Passo 3:** implementar `lib/guided-tour.ts` com as interfaces acima e o grupo `MESSAGES.tour`. Os passos ficam numa tabela `Record<TourId, Partial<Record<UserRole, TourStep[]>>>`.
- [ ] **Passo 4:** rodar `npx vitest run tests/lib/guided-tour.test.ts`. Esperado: passa.
- [ ] **Passo 5: commit**
```bash
git add -- lib/guided-tour.ts lib/messages.ts tests/lib/guided-tour.test.ts
git commit -m "Tutorial guiado: passos por tela e perfil, memória do que já foi visto" -- lib/guided-tour.ts lib/messages.ts tests/lib/guided-tour.test.ts
```

### Tarefa 2: componente do tour, botão "Ver tutorial" e montagem no AppShell

**Arquivos:**
- Instalar: `npm install react-joyride@3.2` (`package.json`, `package-lock.json`)
- Criar: `components/tour/guided-tour.tsx`, `components/tour/tour-tooltip.tsx`, `components/tour/tour-button.tsx`
- Alterar: `components/layout/app-page.tsx`, `components/layout/app-shell.tsx`, `components/layout/top-bar.tsx`, `components/layout/side-nav.tsx`, `components/layout/bottom-nav.tsx`, `tests/e2e/fixtures.ts`

**Interfaces:**
- Usa: tudo da Tarefa 1.
- Produz:
  - `AppPage({ session, tour?: TourId, children })`: repassa `tour` e `session.user.email` ao `AppShell`.
  - `AppShell` ganha as props `tour?: TourId` e `userEmail: string`. Com `tour`, renderiza `<GuidedTour tourId={tour} role={role} owner={userEmail} />` e passa `hasTour` para `TopBar` e `SideNav`.
  - `<TourButton onBeforeStart?: () => void />`: botão secundário de largura cheia, com o texto `MESSAGES.tour.open`. Chama `onBeforeStart` e dispara `window.dispatchEvent(new Event(START_TOUR_EVENT))`.
  - Atributos `data-tour`:
    - `data-tour="nav"` no `<nav>` da `BottomNav` e no `<nav>` da `SideNav`;
    - `data-tour="menu"` no botão "Abrir menu" da `TopBar` e no bloco do rodapé da `SideNav` (nome, tema, sair).
  - Fixture e2e: opção `tours: 'seen' | 'fresh'`, com padrão `'seen'`.

**Comportamento do `GuidedTour`** (`'use client'`):
- **Abrir sozinho:** ao montar, se `hasSeenTour(window.localStorage, owner, tourId)` for falso, espera 300 ms. Depois confere a cada 500 ms se `document.querySelector(TOUR_BLOCKER_SELECTOR)` está vazio. Quando estiver, monta os passos e começa. Para de conferir ao desmontar.
- **Montar os passos:** `resolveTourTargets(getTourSteps(tourId, role), s => Array.from(document.querySelectorAll(s)), el => el.getClientRects().length > 0)`. Sem nenhum passo, não começa. O Joyride aceita `HTMLElement` como `target`.
- **"Ver tutorial":** ouve `START_TOUR_EVENT` na `window`. Remonta os passos e começa do primeiro, mesmo que o tour já tenha sido visto. Espera um quadro (`requestAnimationFrame`) para o diálogo do menu fechar antes.
- **Fim do tour:** no fim ("Concluir") ou ao pular ("Pular tutorial", Esc ou fechar), chama `markTourSeen` e para.
- **Movimento reduzido:** com `matchMedia('(prefers-reduced-motion: reduce)')`, desliga a animação e a rolagem suave. Os nomes exatos das opções da v3 estão nos tipos do pacote (`node_modules/react-joyride/dist/*.d.ts`).
- **Visual:** balão próprio via `tooltipComponent`, usando `TourTooltip`. A camada escura usa `var(--color-scrim)` e o destaque não tem cor literal.

**`TourTooltip`:**
- `Card` com o título em `font-display` caixa alta, o texto e o contador "N de M" em `text-fg-muted`.
- Botões com `buttonClasses`: "Pular tutorial" (`ghost`), "Voltar" (`secondary`, só a partir do 2º passo) e "Próximo"/"Concluir" (`primary`).
- Largura `max-w-[min(22rem,calc(100vw-2rem))]`, para não haver rolagem horizontal em 320 px.
- Usa as props de botão que o Joyride entrega ao componente (`backProps`, `primaryProps`, `skipProps`, `index`, `size`, `isLastStep`), para manter teclado e ARIA.

**Botão "Ver tutorial" no menu:** na `TopBar`, quando `hasTour`, o `TourButton` fica dentro do diálogo do menu, acima do "Sair", com `onBeforeStart={() => setMenuOpen(false)}`. Na `SideNav`, quando `hasTour`, ele fica no rodapé, acima do "Sair".

**Fixture:** com `tours === 'seen'`, a fixture `consoleErrors` chama, antes do teste, `page.addInitScript(entries => { for (const [k, v] of entries) localStorage.setItem(k, v); }, [...seenTourEntries(ACCOUNTS.promotor.email), ...seenTourEntries(ACCOUNTS.comercial.email)])`. O import vem de `../../lib/guided-tour`.

- [ ] **Passo 1:** instalar `react-joyride@3.2` e conferir no `package.json` que a versão ficou em `3.2.x`.
- [ ] **Passo 2:** implementar `TourTooltip`, `TourButton` e `GuidedTour` como descrito acima.
- [ ] **Passo 3:** fazer a montagem em `AppPage`/`AppShell`, colocar o botão na `TopBar` e na `SideNav` e os atributos `data-tour` `nav` e `menu`.
- [ ] **Passo 4:** colocar a opção `tours` na fixture (`base.extend<{ consoleErrors: string[]; tours: 'seen' | 'fresh' }>`, `tours: ['seen', { option: true }]`).
- [ ] **Passo 5:** rodar `npm run typecheck && npm run lint && npx vitest run`. Esperado: tudo verde, inclusive `style-guard`.
- [ ] **Passo 6:** rodar `npm run test:e2e`. Esperado: os testes existentes continuam passando e nenhum tour aparece (nenhuma página passa `tour` ainda).
- [ ] **Passo 7: commit** só dos seus arquivos, respeitando a restrição global da `top-bar.tsx`. Mensagem: "Tutorial guiado: componente com React Joyride e botão Ver tutorial no menu".

### Tarefa 3: tours das telas do promotor

**Arquivos:**
- Alterar:
  - `components/home/home-page-content.tsx`: `tour={isPromotor ? 'promotor-home' : undefined}` e `data-tour="home-new-visit"` no link "Nova Visita";
  - `components/offline/offline-status-bar.tsx`: `data-tour="offline-status"` nos dois `return`;
  - `components/home/stores-to-visit.tsx`: `data-tour="stores-to-visit"` na `<section>`;
  - `components/home/visitList.tsx`: `visit-search` no `<form role="search">` e `visit-list` na `<section>`;
  - `app/agenda/page.tsx`: `tour="agenda"`, `agenda-filter` no `<form>` e `agenda-promotor-filter` no `<select>`;
  - `components/agenda/attended-stores-grid.tsx`: `agenda-store` no `<article>`, `agenda-register` no link "Registrar visita" e `agenda-edit` no botão "Editar";
  - `app/visitas/nova/page.tsx`: `tour="nova-visita"`;
  - `components/visits/new-visit-form.tsx`: `visit-form-title` no `<h1>`, `visit-store-search` no bloco "Buscar estabelecimento", `visit-date` no bloco da data, `visit-products` no bloco "Produtos" e `visit-actions` na fileira dos botões de envio;
  - `components/visits/visit-recovery-banner.tsx`: `data-tour-blocker` no elemento raiz;
  - `app/visitas/pendentes/page.tsx`: `tour="pendentes"`;
  - `components/offline/pending-visits-list.tsx`: `data-tour="pending-list"` nos dois `return`;
  - `app/visitas/[id]/page.tsx`: `tour="visita-detalhe"` e `visit-detail-actions` na coluna de ações;
  - `components/visits/share-visit-button.tsx`: `visit-share` no elemento raiz.
- Teste: `tests/e2e/tutorial.spec.ts`, com `test.use({ tours: 'fresh' })`.

**Interfaces:** usa `AppPage` com `tour` (Tarefa 2) e os ids de `data-tour` (Tarefa 1).

- [ ] **Passo 1: escrever os testes e2e que falham** em `tests/e2e/tutorial.spec.ts`. O balão é localizado pelo diálogo do Joyride (`getByRole('alertdialog')` ou o papel que a v3 usa, conferido no DOM) ou pelo texto do título.
  - `tour do Início abre sozinho, avança e não volta depois de pular`: login como promotor. Espera o título "Navegação" e o texto "1 de 7". Clica em "Próximo" e espera "Nova visita" e "2 de 7". Clica em "Pular tutorial" e o balão some. Depois de `page.reload()` e 1 s de espera, o balão não aparece.
  - `Ver tutorial reabre o tour (computador)`: depois de pular, clica em "Ver tutorial" na barra lateral e espera "1 de 7".
  - `no celular aponta para a barra inferior e não rola para o lado`: com `page.setViewportSize({ width: 390, height: 844 })`, espera "Navegação". O elemento destacado tem a mesma caixa que `nav[data-tour="nav"]` visível: compare o `boundingBox` do destaque do Joyride com o da barra inferior, com tolerância de 16 px. `document.documentElement.scrollWidth <= 390`. "Ver tutorial" dentro do menu ("Abrir menu") fecha o menu e reabre o tour.
  - `Nova visita: não abre sobre "Continuar de onde parou"`: crie uma cópia local como o `visita-copia-local.spec.ts` faz (preencher, sair, voltar). Marque `nova-visita` como não visto e, com a oferta na tela, o balão não aparece em 2 s. Ao descartar a oferta, o balão "Salvo no aparelho" aparece.
  - `Agenda, Pendentes e detalhe abrem os próprios tours`: em cada página, espera o título do 1º passo ("Filtro", "Situação", "Ações") e conclui até "Concluir".
- [ ] **Passo 2:** rodar `npx playwright test tests/e2e/tutorial.spec.ts`. Esperado: falha, porque as páginas ainda não passam `tour`.
- [ ] **Passo 3:** colocar os `data-tour`, o `data-tour-blocker` e as props `tour` listados acima.
- [ ] **Passo 4:** rodar `npx playwright test tests/e2e/tutorial.spec.ts`. Esperado: passa. Rodar `npm run test:e2e` também deve passar.
- [ ] **Passo 5: commit.** Mensagem: "Tutorial guiado nas telas do promotor".

### Tarefa 4: tours das telas do comercial, documentação e verificação

**Arquivos:**
- Alterar:
  - `app/comercial/page.tsx`: `tour="comercial-home"`, `commercial-new` no link "Abrir formulário", `commercial-search` no `<form>` e `commercial-list` na grade de clientes;
  - `app/comercial/novo/page.tsx`: `tour="comercial-novo"`;
  - `components/commercial/commercial-submission-form.tsx`: `commercial-form` no `<form>` e `commercial-submit` no botão de envio;
  - `AGENTS.md`: linha no mapa para `lib/guided-tour.ts` e `components/tour/`, mais uma regra em "UI e textos" (abaixo).
- Teste: `tests/e2e/tutorial.spec.ts`

- [ ] **Passo 1: escrever os testes e2e que falham:**
  - `comercial vê o próprio tour no Comercial`: login como comercial. Espera "Navegação" e "1 de 5". Avança até o passo "Novo cliente".
  - `comercial vê Promotor e Editar na Agenda`: em `/agenda` como comercial, avança e encontra os títulos "Promotor" e "Editar".
  - `cadastro de cliente tem tour`: em `/comercial/novo`, espera "Cadastro".
- [ ] **Passo 2:** rodar `npx playwright test tests/e2e/tutorial.spec.ts`. Esperado: os testes novos falham.
- [ ] **Passo 3:** colocar os atributos e as props `tour`.
- [ ] **Passo 4:** atualizar o `AGENTS.md`. Regra nova em "UI e textos": "Tutorial guiado: cada tela autenticada passa `tour` ao `AppPage`; os passos ficam em `lib/guided-tour.ts` e apontam para `data-tour="<id>"`. Ao mudar uma tela, mantenha os `data-tour` dela e, se o texto do tour mudar, suba a versão em `TOUR_VERSIONS`."
- [ ] **Passo 5:** rodar `npm run verify`. Esperado: tudo passa (lint, typecheck, unitários com cobertura, build e e2e no build de produção).
- [ ] **Passo 6: commit.** Mensagem: "Tutorial guiado nas telas do comercial; documentação". Depois perguntar ao usuário:
  - se ele quer enviar (`git push`) a branch `Atualização`;
  - se ele quer abrir uma issue no Jira para registrar a entrega, já que não existe FIUFIU para o tutorial. A regra da memória é comentar toda demanda no Jira.
