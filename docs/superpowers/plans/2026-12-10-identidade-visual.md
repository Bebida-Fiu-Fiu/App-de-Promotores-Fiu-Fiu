# Identidade visual Fiu-Fiu — Plano de implementação (FIUFIU-72)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar a identidade do manual MKT-638 em todo o app, com tema claro/escuro, componentes chapados e layout responsivo (celular → computador).

**Architecture:** Cores e fontes viram tokens semânticos em `app/globals.css` (variáveis CSS por tema, expostas ao Tailwind via `@theme inline`). Componentes base em `components/ui/` usam só esses tokens. Um `AppShell` substitui `Header` + `AppTabs` com barra inferior (celular) e lateral (≥ 1024 px). As telas migram em etapas; um teste com lista de arquivos ainda não migrados garante que nada volta a usar cor solta ou degradê.

**Tech Stack:** Next 16 (App Router), React 19, Tailwind 4, TypeScript strict, `next/font/google`, `lucide-react`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-identidade-visual-design.md`

## Global Constraints

- Nenhum `gradient` e nenhuma cor hex solta em `app/` e `components/` ao fim da Etapa 3 (exceções: `app/globals.css` e o SVG do logo).
- Contraste: texto × fundo ≥ 4,5:1; `border-strong`, `focus` e ícones ≥ 3:1, nos dois temas.
- Tema: atributo `data-theme="light|dark"` no `<html>`; sem atributo = segue `prefers-color-scheme`. Preferência no cookie `ff_theme` (`system|light|dark`, 1 ano, `path=/`, `SameSite=Lax`).
- Fontes: Antonio (títulos, `--font-display`) e Hanken Grotesk (texto, `--font-sans`), via `next/font/google`; campos com no mínimo 16 px.
- Alvos de toque ≥ 44×44 px; foco visível com anel `focus`; transições 150–200 ms, desligadas com `prefers-reduced-motion`.
- Pontos de quebra: celular < 768 px, tablet 768–1023 px, computador ≥ 1024 px (barra lateral). Sem rolagem horizontal de 320 px para cima.
- Textos visíveis e papéis usados pelos testes e2e continuam iguais; texto novo repetido vai para `lib/messages.ts`, em português com acentos.
- Nenhuma dependência nova.
- Cada etapa termina com `npm run verify` passando, commit na `Atualização` e comentário na FIUFIU-72.

## Review Focus

1. **Barra inferior fixa cobrindo conteúdo:** o último card da lista e o botão "Enviar visita" precisam ficar clicáveis no celular. Teste: e2e clica no último item da home e envia uma visita em 390×844 (Tasks 6 e 8).
2. **Cookie de tema inválido ou de versão antiga** (`ff_theme=azul`): deve cair em "system", sem erro. Teste em `tests/lib/theme.test.ts` (Task 2).
3. **Primeira visita sem cookie, aparelho em modo escuro:** a página abre escura sem piscar claro. Teste: e2e com `colorScheme: 'dark'` confere o fundo antes de qualquer interação (Task 6).
4. **Telas que não passam pelo `AppShell`** (login, check-in, `/visitas/pendentes` sem sessão) com tema escuro: precisam ficar legíveis. Teste: e2e abre `/login` com `colorScheme: 'dark'` e confere o contraste do texto do cartão (Task 11).
5. **Nome de usuário longo ou ausente no cabeçalho/barra lateral:** trunca sem quebrar o layout. Teste: unit em `tests/components/app-shell.test.tsx` com nome de 80 caracteres e com `null` (Task 5).

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `app/globals.css` | Tokens dos dois temas, `@theme inline`, base (body, foco, reduced-motion, safe-area) |
| `app/layout.tsx` | Fontes, `data-theme` vindo do cookie, `theme-color` por tema |
| `app/manifest.ts` | Cores creme |
| `lib/theme.ts` | Tipo e leitura da preferência de tema (puro) |
| `lib/navigation.ts` | Itens de navegação por perfil e item ativo (puro) |
| `components/ui/*.tsx` | `Button`, `Field` (`Input`, `Select`, `Textarea`), `Card`, `StatusChip`, `Alert`, `PageHeader`, `EmptyState`, `Skeleton`, `Dialog`, `SegmentedControl`, `Logo` |
| `components/ui/theme-toggle.tsx` | Controle Sistema/Claro/Escuro (cliente) |
| `components/layout/app-shell.tsx` | Moldura autenticada: barra superior/lateral, barra inferior, área de conteúdo |
| `components/layout/bottom-nav.tsx`, `side-nav.tsx` | Navegações (cliente, usam `usePathname`) |
| `tests/lib/theme-contrast.test.ts` | Lê `globals.css` e confere contraste dos pares |
| `tests/lib/style-guard.test.ts` | Proíbe hex/gradiente fora da lista de pendentes |
| `tests/e2e/tema-e-navegacao.spec.ts` | Tema, navegação responsiva, sem rolagem horizontal |

Removidos ao fim: `components/home/header.tsx`, `components/home/app-tabs.tsx`, `public/Texture/Dots.svg`.

---

# Etapa 1 — Base

### Task 1: Tokens de tema e teste de contraste

**Files:**
- Modify: `app/globals.css`
- Test: `tests/lib/theme-contrast.test.ts`

**Interfaces:**
- Produces: variáveis CSS `--ff-<token>` em `:root` (claro), em `[data-theme="dark"]` e em `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` (escuro); utilitários Tailwind `bg-bg`, `bg-surface`, `bg-surface-muted`, `border-border`, `border-border-strong`, `text-fg`, `text-fg-muted`, `bg-primary`, `hover:bg-primary-hover`, `text-on-primary`, `bg-primary-soft`, `text-success`, `bg-success-soft`, `text-on-success-soft`, `text-warning`, `bg-warning-soft`, `text-on-warning-soft`, `text-danger`, `bg-danger-soft`, `text-on-danger-soft`, `ring-focus`, `font-display`, `font-sans`.

Tokens e valores: exatamente a tabela "Tokens de cor" do spec (com `border-strong` `#8A7A6E` / `#8B72A8` e `warning` claro `#995100`).

- [ ] **Step 1: Write the failing test** `tests/lib/theme-contrast.test.ts`

```ts
// Lê app/globals.css, extrai --ff-* do bloco :root e do bloco [data-theme="dark"].
const TEXT_PAIRS = [
  ['fg', 'bg'], ['fg', 'surface'], ['fg', 'surface-muted'], ['fg-muted', 'bg'], ['fg-muted', 'surface'],
  ['fg-muted', 'surface-muted'], ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['primary', 'bg'],
  ['primary', 'surface'], ['primary', 'primary-soft'], ['success', 'surface'], ['on-success-soft', 'success-soft'],
  ['warning', 'surface'], ['on-warning-soft', 'warning-soft'], ['danger', 'surface'], ['on-danger-soft', 'danger-soft'],
] as const;
const UI_PAIRS = [['border-strong', 'surface'], ['border-strong', 'bg'], ['focus', 'bg'], ['focus', 'surface']] as const;

describe.each(['light', 'dark'])('tema %s', (theme) => {
  it.each(TEXT_PAIRS)('%s sobre %s tem contraste ≥ 4,5', (fg, bg) => {
    expect(contrast(tokens[theme][fg], tokens[theme][bg])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(UI_PAIRS)('%s sobre %s tem contraste ≥ 3', (fg, bg) => {
    expect(contrast(tokens[theme][fg], tokens[theme][bg])).toBeGreaterThanOrEqual(3);
  });
  it('o tema escuro do sistema e o escolhido têm os mesmos valores', () => { /* só para dark: compara os dois blocos */ });
});
```

`contrast(a, b)` é a fórmula WCAG de luminância relativa, implementada no próprio arquivo de teste.

- [ ] **Step 2:** `npx vitest run tests/lib/theme-contrast.test.ts` → FAIL (variáveis não existem).
- [ ] **Step 3:** Reescrever `app/globals.css`: tokens nos três blocos, `@theme inline` mapeando `--color-<token>: var(--ff-<token>)` e `--font-display`/`--font-sans`; `body` com `bg-bg text-fg font-sans`; `:focus-visible` com anel `focus` de 2 px e deslocamento 2 px; `@media (prefers-reduced-motion: reduce)` zerando transições e animações; `color-scheme: light` / `dark` em cada bloco. Remover `Arial` e as variáveis antigas (`--background`, `--foreground`, `--text`, `--border`, `--hover`): procurar usos com `grep -rn "var(--background)\|var(--border)\|var(--hover)\|var(--foreground)\|var(--text)" app components` e trocar pelos utilitários novos.
- [ ] **Step 4:** `npx vitest run tests/lib/theme-contrast.test.ts` → PASS.
- [ ] **Step 5:** Commit `FIUFIU-72: tokens de tema claro/escuro e teste de contraste`.

### Task 2: Preferência de tema (cookie), fontes, layout raiz e manifest

**Files:**
- Create: `lib/theme.ts`, `components/ui/theme-toggle.tsx`
- Modify: `app/layout.tsx`, `app/manifest.ts`
- Test: `tests/lib/theme.test.ts`, `tests/components/theme-toggle.test.tsx`

**Interfaces:**
- Produces (`lib/theme.ts`):
  - `type ThemePreference = 'system' | 'light' | 'dark'`
  - `const THEME_COOKIE = 'ff_theme'`
  - `parseThemePreference(value: string | undefined | null): ThemePreference` — qualquer coisa fora das três vira `'system'`.
  - `themeAttribute(pref: ThemePreference): 'light' | 'dark' | undefined` — `system` → `undefined`.
  - `serializeThemeCookie(pref: ThemePreference): string` — `ff_theme=<pref>; Path=/; Max-Age=31536000; SameSite=Lax`.
- Produces: `<ThemeToggle initial={ThemePreference} />` (cliente): `SegmentedControl` (Task 3) com "Sistema", "Claro", "Escuro"; ao escolher, grava `document.cookie = serializeThemeCookie(pref)` e muda `document.documentElement.dataset.theme` (remove o atributo em `system`), sem recarregar.

- [ ] **Step 1: Failing tests** — `tests/lib/theme.test.ts`: `parseThemePreference('dark') === 'dark'`; `parseThemePreference('azul')`, `(undefined)`, `('')` → `'system'`; `themeAttribute('system') === undefined`; `serializeThemeCookie('light')` igual à string acima. `tests/components/theme-toggle.test.tsx` (jsdom): clicar "Escuro" deixa `document.documentElement.dataset.theme === 'dark'` e `document.cookie` contém `ff_theme=dark`; clicar "Sistema" remove `data-theme`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar `lib/theme.ts`. `app/layout.tsx`: trocar Geist por `Antonio({ subsets: ['latin'], weight: ['300','700'], variable: '--font-antonio' })` e `Hanken_Grotesk({ subsets: ['latin'], weight: ['400','500','600','800'], variable: '--font-hanken' })` (o `@theme` aponta `--font-display`/`--font-sans` para elas); `RootLayout` vira `async`, lê `(await cookies()).get(THEME_COOKIE)?.value`, põe `data-theme={themeAttribute(pref)}` no `<html>`. `viewport.themeColor`: `[{ media: '(prefers-color-scheme: light)', color: '#FAEEE2' }, { media: '(prefers-color-scheme: dark)', color: '#1B1125' }]`. `app/manifest.ts`: `background_color` e `theme_color` `#FAEEE2`.
- [ ] **Step 4:** testes → PASS; `npm run typecheck`.
- [ ] **Step 5:** Commit `FIUFIU-72: preferência de tema, fontes da marca (substitutas) e manifest`.

### Task 3: Componentes base chapados

**Files:**
- Create: `components/ui/button.tsx`, `components/ui/field.tsx`, `components/ui/card.tsx`, `components/ui/status-chip.tsx`, `components/ui/alert.tsx`, `components/ui/page-header.tsx`, `components/ui/empty-state.tsx`, `components/ui/skeleton.tsx`, `components/ui/dialog.tsx`, `components/ui/segmented-control.tsx`, `components/ui/logo.tsx`, `components/ui/cn.ts`
- Test: `tests/components/ui.test.tsx`

**Interfaces (Produces):**
- `cn(...classes: Array<string | false | null | undefined>): string`
- `Button` — `ButtonHTMLAttributes` + `variant?: 'primary' | 'secondary' | 'ghost' | 'danger'` (padrão `primary`), `size?: 'md' | 'lg'` (min-h 44 / 52 px), `loading?: boolean` (desabilita, `aria-busy`, mostra `loadingText ?? children`), `loadingText?: string`, `icon?: ReactNode`, `fullWidth?: boolean`. Exporta também `buttonClasses(opts)` para `Link` com cara de botão.
- `Field` — `{ label: string; htmlFor: string; hint?: string; error?: string; children }`, liga `hint`/`error` por ids `${htmlFor}-hint`/`${htmlFor}-error`; `Input`, `Select`, `Textarea` com `invalid?: boolean` (`aria-invalid`, borda `danger`), texto ≥ 16 px, borda `border-strong`.
- `Card` — `{ as?: 'div' | 'section' | 'article'; padding?: 'sm' | 'md' }`, fundo `surface`, borda `border`, raio 20 px.
- `StatusChip` — `{ tone: 'success' | 'warning' | 'danger' | 'primary' | 'neutral'; children }`.
- `Alert` — `{ tone: 'info' | 'success' | 'warning' | 'danger'; title?: string; children; action?: ReactNode }`; `role="alert"` para `danger`, `role="status"` para os outros.
- `PageHeader` — `{ eyebrow?: string; light: string; strong?: string; description?: string; actions?: ReactNode }`: título em `font-display` caixa alta, `light` em peso 300 e `strong` em 700 (padrão "ESPAÇO DE **RESPIRO**"), renderizado como `<h1>` com o texto `${light} ${strong}`.
- `EmptyState` — `{ title: string; description?: string; action?: ReactNode }`.
- `Skeleton` — `{ className?: string }`, `aria-hidden`.
- `Dialog` — `{ open: boolean; onClose(): void; title: string; children; footer?: ReactNode }` sobre `<dialog>` nativo (`showModal`), fecha com Esc, devolve o foco a quem abriu; tela cheia < 768 px, centralizado acima.
- `SegmentedControl<T extends string>` — `{ label: string; value: T; options: { value: T; label: string }[]; onChange(v: T): void }`, `role="radiogroup"` com `role="radio"`/`aria-checked`.
- `Logo` — `{ className?: string; title?: string }` (padrão `'Fiu-Fiu'`), SVG inline de `public/logo.svg` com `fill="currentColor"`, `role="img"`, `viewBox="0 0 218 142"`.

Nenhum componente usa hex, `gradient` ou sombra colorida.

- [ ] **Step 1: Failing tests** (`tests/components/ui.test.tsx`, jsdom): `Button loading` fica `disabled`, com `aria-busy="true"` e mostra `loadingText`; `Button variant="danger"` tem classe `bg-danger`; `Field` com `error` liga `aria-describedby` ao id do erro e o input fica `aria-invalid="true"`; `Alert tone="danger"` tem `role="alert"`; `PageHeader light="Lojas" strong="Atendidas"` gera `h1` com nome "Lojas Atendidas"; `SegmentedControl` marca `aria-checked` na opção atual e chama `onChange`; `Logo` tem `role="img"` e nome "Fiu-Fiu"; `Dialog` com `open` mostra o título e chama `onClose` com Esc.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar os componentes conforme as interfaces.
- [ ] **Step 4:** testes → PASS.
- [ ] **Step 5:** Commit `FIUFIU-72: componentes base chapados (components/ui)`.

### Task 4: Navegação por perfil

**Files:**
- Create: `lib/navigation.ts`
- Test: `tests/lib/navigation.test.ts`

**Interfaces (Produces):**
- `type NavItem = { key: 'inicio' | 'agenda' | 'nova-visita' | 'pendentes' | 'comercial'; href: string; label: string; icon: 'home' | 'calendar' | 'plus' | 'cloud-upload' | 'briefcase'; emphasis?: boolean }`
- `getNavItems(role: UserRole): NavItem[]` — promotor: Início (`getHomePath`), Agenda (`/agenda`), Nova visita (`/visitas/nova`, `emphasis: true`), Pendentes (`/visitas/pendentes`); comercial: Comercial (`getHomePath`), Agenda.
- `getActiveNavKey(pathname: string, items: NavItem[]): NavItem['key'] | null` — prefixo mais longo; `/visitas/123` e `/visitas/123/editar` → `inicio` (promotor); `/comercial/novo` → `comercial`.

- [ ] **Step 1: Failing tests** com os casos acima, mais `/agenda?q=x` → `agenda`, `/visitas/nova` → `nova-visita` (não `inicio`), `/login` → `null`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `FIUFIU-72: itens de navegação por perfil`.

### Task 5: AppShell (cabeçalho, barra lateral, barra inferior)

**Files:**
- Create: `components/layout/app-shell.tsx`, `components/layout/bottom-nav.tsx`, `components/layout/side-nav.tsx`, `components/layout/user-menu.tsx`
- Test: `tests/components/app-shell.test.tsx`

**Interfaces:**
- Consumes: `getNavItems`, `getActiveNavKey` (Task 4); `Logo`, `SegmentedControl`, `Button` (Task 3); `ThemeToggle`, `parseThemePreference` (Task 2); `logout` de `lib/actions.ts`.
- Produces: `<AppShell role={UserRole} userName={string | null} themePreference={ThemePreference}>{children}</AppShell>` (server component). Os itens ativos vêm de `usePathname()` dentro de `BottomNav`/`SideNav` (cliente).

Layout:
- < 1024 px: barra superior fixa com altura 56 px (`Logo` 32 px de altura à esquerda; nome do usuário truncado e botão de menu à direita; o menu abre um `Dialog` com `ThemeToggle` e "Sair"). `BottomNav` fixa embaixo com ícones (`lucide-react`) + rótulo, altura 64 px + `env(safe-area-inset-bottom)`, item ativo `text-primary` com `aria-current="page"`, "Nova visita" como botão `primary` arredondado. Conteúdo com `padding-bottom` de 64 px + safe-area + 24 px.
- ≥ 1024 px: `SideNav` fixa à esquerda, 256 px, fundo `surface`, com `Logo`, itens (ativo `bg-primary-soft text-primary`), e no rodapé nome do usuário, `ThemeToggle` e "Sair". Conteúdo com `max-w-[1200px]` e margem esquerda de 256 px. Barra superior e inferior escondidas.
- `<nav aria-label="Navegação principal">` em cada navegação; "Pular para o conteúdo" como primeiro link.

- [ ] **Step 1: Failing tests** (jsdom, mockando `next/navigation` com `usePathname` → `/agenda`): para promotor renderiza os 4 itens e Agenda tem `aria-current="page"`; para comercial, só Comercial e Agenda; `userName` de 80 caracteres fica num elemento com classe `truncate` e `title` com o nome completo; `userName={null}` não renderiza texto vazio nem "null"; existe um link "Pular para o conteúdo" apontando para `#conteudo`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `FIUFIU-72: AppShell com navegação inferior e lateral`.

### Task 6: Ligar o AppShell nas telas autenticadas e teste de navegador

**Files:**
- Modify: `components/home/home-page-content.tsx`, `app/agenda/page.tsx`, `app/comercial/page.tsx`, `app/comercial/[id]/page.tsx`, `app/visitas/[id]/page.tsx`, `app/visitas/nova/page.tsx`, `app/visitas/[id]/editar/page.tsx`, `app/visitas/pendentes/page.tsx`, `app/comercial/novo/page.tsx`, `app/comercial/[id]/editar/page.tsx`
- Delete: `components/home/header.tsx`, `components/home/app-tabs.tsx`
- Test: `tests/e2e/tema-e-navegacao.spec.ts`

**Interfaces:**
- Consumes: `AppShell` (Task 5), `parseThemePreference`/`THEME_COOKIE` (Task 2).

- [ ] **Step 1: Failing e2e** `tests/e2e/tema-e-navegacao.spec.ts`:
  - celular (390×844): após login, `getByRole('navigation', { name: 'Navegação principal' })` visível no rodapé; tocar "Agenda" leva a `/agenda` com o item `aria-current="page"`; o último card da lista de visitas da home pode ser clicado (barra não cobre).
  - computador (1280×800): a navegação lateral está visível e a barra inferior não.
  - tema: escolher "Escuro" no menu muda o fundo do `body` para `rgb(27, 17, 37)`; recarregar mantém; escolher "Claro" → `rgb(250, 238, 226)`.
  - sem cookie e `colorScheme: 'dark'` (`test.use`): o fundo do `body` já é `rgb(27, 17, 37)` logo após o `goto`.
  - sem rolagem horizontal: em 360 px e 1280 px, para `/promotor`, `/agenda`, `/visitas/nova`, `document.documentElement.scrollWidth <= window.innerWidth`.
- [ ] **Step 2:** `npm run build && E2E_SERVER=start npx playwright test tema-e-navegacao` → FAIL.
- [ ] **Step 3:** Em cada página listada, trocar `<Header />` e `<AppTabs .../>` por `<AppShell role userName themePreference>` envolvendo o conteúdo; o nome vem de `session.user.fullName` (já existe em `SessionData`); a preferência vem de `parseThemePreference((await cookies()).get(THEME_COOKIE)?.value)`. Tirar o `pt-16`/`pt-15` que existiam por causa do cabeçalho fixo antigo e o fundo em degradê do `<main>` (o fundo vem do `body`). Apagar `header.tsx` e `app-tabs.tsx`.
- [ ] **Step 4:** e2e novo → PASS; `npm run verify` → PASS (corrigir seletores de testes antigos só se a navegação mudou de papel; textos ficam iguais).
- [ ] **Step 5:** Commit `FIUFIU-72: navegação nova nas telas autenticadas`; push; comentário na FIUFIU-72 com capturas (celular e computador, claro e escuro) e resultado do verify.

### Task 7: Guarda de estilo com lista de pendentes

**Files:**
- Create: `tests/lib/style-guard.test.ts`

**Interfaces:**
- Produces: `const PENDING_MIGRATION: string[]` exportada do teste — caminhos (a partir da raiz) dos arquivos de `app/` e `components/` que ainda têm hex ou `gradient` depois da Task 6. As Tasks 8–12 tiram arquivos da lista.

- [ ] **Step 1:** Escrever o teste: percorre `app/**/*.{ts,tsx}` e `components/**/*.{ts,tsx}`; falha se um arquivo **fora** de `PENDING_MIGRATION` contém `/#[0-9a-fA-F]{3,8}\b/` (ignorando `components/ui/logo.tsx`) ou `/gradient/i`; e falha se um arquivo **dentro** da lista já está limpo ("tire da lista"). Preencher a lista com a saída de `grep -rlE "#[0-9a-fA-F]{3,8}\b|gradient" app components` (sem `logo.tsx`).
- [ ] **Step 2:** `npx vitest run tests/lib/style-guard.test.ts` → PASS.
- [ ] **Step 3:** Commit `FIUFIU-72: guarda contra cor solta e degradê`.

---

# Etapa 2 — Telas do promotor

Cada task: trocar cores/degradês por tokens e componentes de `components/ui/`, aplicar o layout responsivo descrito, tirar os arquivos da `PENDING_MIGRATION`, rodar `npm test` + os e2e da área (`E2E_SERVER=start`), commit. Textos visíveis ficam iguais.

### Task 8: Home do promotor
`components/home/stores-to-visit.tsx`, `components/home/visitList.tsx`, `components/offline/offline-status-bar.tsx`, `components/visits/delete-draft-button.tsx`. `PageHeader` ("Visitas" fino + "do dia" forte); "Para visitar" com `StatusChip` (vencida → `danger`, prazo próximo → `warning`, primeira visita → `primary`); lista em 1 coluna (< 768), 2 (≥ 768), 3 (≥ 1280); busca com `Input` + `Button`; paginação com `Button variant="secondary"`; rascunho com `StatusChip tone="warning"`; erro com `Alert` + "Tentar novamente"; vazio com `EmptyState`. Testes: e2e de `home-do-dia` e `promotor` passam; novo e2e em 390×844 envia uma visita e clica no último card (Review Focus 1).

### Task 9: Formulário, detalhe e diálogos de visita
`components/visits/new-visit-form.tsx`, `visit-success-dialog.tsx`, `visit-recovery-banner.tsx`, `copy-visit-button.tsx`, `visit-image-*`, `app/visitas/[id]/page.tsx`, `app/visitas/nova/page.tsx`, `app/visitas/[id]/editar/page.tsx`. Campos com `Field`; produtos como `Card`s; ≥ 1024 px em duas colunas (dados da visita | produtos); no celular a barra de ações ("Salvar rascunho" `secondary`, "Enviar visita"/"Publicar visita"/"Salvar alterações" `primary lg`) fica fixa acima da `BottomNav`; erro do formulário com `Alert tone="danger"`; diálogo de sucesso com `Dialog`. Testes: e2e `visita-*` passam.

### Task 10: Agenda, pendentes e check-in
`components/agenda/attended-stores-grid.tsx`, `delete-agenda-entry-button.tsx`, `app/agenda/page.tsx`, `components/offline/pending-visits-list.tsx`, `app/visitas/pendentes/page.tsx`, `components/home/weekly-vehicle-check-gate.tsx`, `app/checkin/page.tsx`. Agenda: filtros em linha no computador e empilhados no celular, lojas em grade de cards com `StatusChip` de frequência. Pendentes: status da fila com `StatusChip` (aguardando/enviando → `warning`, enviada → `success`, erro → `danger`). Check-in: tela cheia `bg` com `Card` central, campo numérico (`inputMode="numeric"`), botões `primary`/`secondary`. Testes: e2e `comercial` (edição de loja), `visita-offline`, `checkin-e-login` passam.

**Fim da Etapa 2:** `npm run verify`, push, comentário na FIUFIU-72 com capturas.

---

# Etapa 3 — Comercial e acesso

### Task 11: Login, cadastro e recuperação de senha
`app/login/page.tsx`, `app/promotor/signin/page.tsx`, `app/signup/page.tsx`, `app/forgot-password/page.tsx`, `components/auth/*.tsx`, `app/page.tsx`. Fundo sólido `primary` (claro) / `bg` (escuro), `Logo` creme acima de um `Card` creme/`surface` central (máx. 420 px), campos `Field`, botão `primary lg fullWidth`, erro com `Alert`. Tirar `backgroundImage: url('/Texture/Dots.svg')` e apagar `public/Texture/Dots.svg`. Teste: e2e com `colorScheme: 'dark'` abre `/login` e confere o contraste do texto do cartão ≥ 4,5 (Review Focus 4); e2e de login passa.

### Task 12: Telas comerciais e limpeza final
`components/commercial/commercial-submission-form.tsx`, `app/comercial/**`, `app/testes/quilometragem-sem-foto/page.tsx`, `components/pwa/pwa-register.tsx`, e o que mais restar na `PENDING_MIGRATION`. Relatório comercial: tabela no computador, cards no celular. Ao fim, `PENDING_MIGRATION` vazia e o teste passa a exigir lista vazia. Atualizar `AGENTS.md` (seção "UI e textos": tokens, `components/ui/`, `AppShell`, tema) e `README.md`.

**Fim da Etapa 3:** `npm run verify`, push, comentário final na FIUFIU-72 (critérios de aceite um a um, capturas, pendências de fontes e textura).
