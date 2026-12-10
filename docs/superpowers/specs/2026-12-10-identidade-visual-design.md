# Identidade visual Fiu-Fiu no app (tema claro/escuro e responsivo)

Data: 10/12/2026 · Branch: `Atualização`

## Intenção

Refazer o visual do app de promotores e comerciais seguindo o **Manual de Uso da Marca (MKT-638)** da Fiu-Fiu, com:

- botões e superfícies **chapados, sem degradê**;
- **tema claro e tema escuro**;
- app **totalmente responsivo** (celular e computador), seguindo boas práticas de UI/UX: interativo e intuitivo.

Hoje o app é todo escuro (azul-petróleo `#0c2432`, verde `#009c6c`), com cores escritas direto nas classes de cada tela, degradês em 13 arquivos, fonte Arial e quase nenhum ajuste para telas grandes. Não segue a marca.

## O manual (o que se aplica ao app)

- **Cores principais:** creme `#FAEEE2`, roxo `#62388E`, framboesa `#B41148`, laranja `#FC8801`, verde `#568D00`. **Secundárias:** grafite `#252526`, roxo `#805CC4`, rosa `#E8284F`, amarelo `#FCB435`, limão `#94CC01`. **Terciárias:** lilás `#AD97FF`, rosa claro `#FF7CBE`, areia `#FBD685`, limão claro `#D2EA6C`.
- **Preto não é cor da marca**; evitar o logo em ambiente escuro.
- **Tipografia:** títulos em Snug Sharp VF, caixa alta, condensada, misturando peso fino e pesado ("ESPAÇO DE **RESPIRO**"); subtítulos em Parry Grotesque caixa alta black; corpo em Parry Grotesque caixa baixa e alta.
- **Logo:** script "fiufiu." com ®. Não rotacionar, distorcer, aplicar efeitos ou usar só o contorno. Espaço de respiro = largura do "u".
- **Tom:** leve, brasileiro, descontraído; cartões creme com cantos arredondados sobre fundo colorido.

## Objetivos

1. Toda tela usa só **tokens de tema** (nenhuma cor hex solta em componentes) e os **componentes base**.
2. Tema **claro** e **escuro**, seguindo o aparelho por padrão, com escolha manual (Sistema / Claro / Escuro) que fica salva.
3. Layout **mobile-first** que funciona de 320 px a telas largas, sem rolagem horizontal, com navegação adequada a cada tamanho.
4. Acessibilidade **WCAG 2.1 AA**: contraste, foco visível, alvos de toque ≥ 44 px, rótulos em campos e ícones.

## Não-objetivos

- Mudar regras de negócio, fluxos, textos de domínio ou chamadas à API.
- Redesenhar o conteúdo das telas (que informação aparece). Reorganizar layout, hierarquia e navegação, sim.
- Quebrar `new-visit-form.tsx` em módulos além do necessário para o visual (fica para outra demanda).
- Comprar ou embutir as fontes pagas.

## Anti-objetivos (seria fracasso mesmo "funcionando")

- Qualquer degradê em botão, fundo ou cartão.
- Tema escuro em preto puro ou cinza neutro (fica fora da marca).
- Texto ilegível em sol forte (promotor usa o app na rua): contraste abaixo de AA.
- Flash de tema errado ao abrir uma página.
- Testes e2e quebrados ou removidos para "passar".
- Logo distorcido, rotacionado, com efeito ou só em contorno.

## Restrições

- Next 16 (App Router), React 19, Tailwind 4 (`@theme`), TypeScript strict. Nada de biblioteca de UI nova.
- `npm run verify` precisa passar a cada etapa (mesmo do CI).
- Os testes e2e usam papéis e textos (`getByRole('button', { name: 'Enviar visita' })`...). **Manter os textos visíveis e papéis**; se algum texto mudar por boa prática, atualizar o teste junto e dizer no commit.
- O app é PWA: `themeColor` e `manifest` acompanham o tema; o service worker guarda telas (subir `CACHE_VERSION` em `public/sw.js` ao trocar CSS/JS guardados não é necessário, pois os arquivos têm hash, mas conferir).
- Promotor usa principalmente o celular, em campo; comercial também usa no computador.

## Abordagens consideradas

| | Abordagem | Troca |
|---|---|---|
| **A (escolhida)** | Tokens semânticos de tema (variáveis CSS + `@theme` do Tailwind) + componentes base chapados; migrar tela por tela | Mais trabalho agora (toca todas as telas), mas troca de tema sem duplicar classes, consistência e manutenção em um lugar só |
| B | Repintar no lugar, com `dark:` em cada classe | Mais rápido no começo; dobra as classes e espalha a identidade de novo |
| C | Biblioteca de componentes (ex.: shadcn/ui) | Dependência nova, reescrita maior, visual genérico a desfazer |

O usuário escolheu **A** em 10/12/2026.

## Decisões

### Tokens de cor (semânticos)

Definidos em `app/globals.css` como variáveis CSS e expostos ao Tailwind via `@theme inline` (ex.: `bg-surface`, `text-fg-muted`, `bg-primary`). Componentes usam **só** esses nomes.

Valores de partida, já conferidos para contraste AA (texto ≥ 4,5:1; `border-strong` e `focus` ≥ 3:1). Ajustes só se o teste de contraste pedir, sem sair da paleta do manual e seus tons derivados:

| Token | Uso | Claro | Escuro |
|---|---|---|---|
| `bg` | fundo da página | `#FAEEE2` (creme) | `#1B1125` (roxo bem fundo, derivado de `#62388E`) |
| `surface` | cartões, painéis | `#FFF9F3` | `#26183A` |
| `surface-muted` | áreas secundárias, linhas alternadas | `#F3E2D2` | `#311F48` |
| `border` | divisórias decorativas | `#E2CDB9` | `#47325F` |
| `border-strong` | contorno de campos e botões `secondary` (≥ 3:1) | `#8A7A6E` | `#8B72A8` |
| `fg` | texto principal | `#252526` | `#FAEEE2` |
| `fg-muted` | texto secundário | `#5C5250` | `#CDBFD9` |
| `primary` | ação principal, aba ativa, links | `#62388E` | `#AD97FF` |
| `primary-hover` | hover/pressionado | `#522C79` | `#C2B1FF` |
| `on-primary` | texto sobre `primary` | `#FAEEE2` | `#1B1125` |
| `primary-soft` | fundo de destaque leve, seleção | `#E9DDF6` | `#3A2756` |
| `success` / `success-soft` / `on-success-soft` | enviada, em dia | `#3F6900` / `#E6F2B8` / `#2D4A00` | `#94CC01` / `#26330A` / `#D2EA6C` |
| `warning` / `warning-soft` / `on-warning-soft` | prazo próximo, aguardando | `#995100` / `#FDE7C2` / `#6E3A00` | `#FCB435` / `#3A2A0C` / `#FBD685` |
| `danger` / `danger-soft` / `on-danger-soft` | vencido, erro, excluir | `#B41148` / `#FBD9E3` / `#7E0B32` | `#FF7CBE` / `#3E1226` / `#FFB8DA` |
| `focus` | anel de foco | `#805CC4` | `#D2EA6C` |

Mapeamento de status (agenda e fila offline): **em dia / enviada → success**, **prazo próximo / aguardando / enviando → warning**, **vencido / erro → danger**, **primeira visita → primary-soft**.

O `<meta name="theme-color">` usa `bg` de cada tema (duas entradas com `media`), e o `manifest` passa a creme.

### Tema claro/escuro

- Atributo `data-theme="light|dark"` no `<html>`. Sem atributo = **segue o aparelho** (`prefers-color-scheme`).
- Escolha (Sistema / Claro / Escuro) num controle no cabeçalho/menu. Fica salva no **cookie `ff_theme`** (lido no `RootLayout` no servidor, então a página já chega no tema certo, sem flash). O cookie é só preferência visual, não é sessão.
- Trocar de tema aplica na hora, sem recarregar.

### Tipografia

As fontes da marca são pagas e não temos os arquivos. Usar substitutas gratuitas via `next/font/google`, expostas como `--font-display` e `--font-sans`, para trocar por `next/font/local` quando os arquivos chegarem (só muda `app/layout.tsx`):

- **Títulos** (substitui Snug Sharp): **Antonio** (condensada, pesos 100–700), caixa alta. Padrão da marca: palavra de apoio em peso fino e palavra-chave em peso forte.
- **Subtítulos, rótulos de botão, chips** (substitui Parry Grotesque black): **Hanken Grotesk** 800, caixa alta, leve espaçamento entre letras.
- **Corpo e campos:** **Hanken Grotesk** 400/500/600, caixa normal; mínimo 16 px em campos (evita zoom no iOS).

Escala (mobile → desktop): título de página 32→44 px; título de seção 22→26 px; corpo 16 px; texto auxiliar 14 px; nada abaixo de 12 px.

Tirar a Geist e o `font-family: Arial` do `globals.css`.

### Logo

Componente `<Logo>` com o SVG inline de `public/logo.svg` usando `fill="currentColor"` para seguir o tema (creme sobre roxo, roxo sobre creme). Proporção sempre preservada, sem efeitos, com respiro mínimo. Texto alternativo "Fiu-Fiu".

### Componentes base (`components/ui/`)

Todos chapados (cor sólida, sem degradê, sombra no máximo sutil e de uma cor), cantos arredondados no estilo dos cartões do manual, foco visível com anel `focus`, estados hover/pressionado/desabilitado/carregando.

- **Button**: variantes `primary` (sólido), `secondary` (contorno), `ghost`, `danger`; tamanhos `md` (44 px) e `lg` (52 px, ação principal no celular); estado `loading` com texto ("Enviando...") e `aria-busy`; ícone opcional; largura total opcional.
- **Field** (input, select, textarea): rótulo sempre visível, ajuda e mensagem de erro ligadas por `aria-describedby`, erro com cor + ícone + texto.
- **Card**, **Badge/StatusChip** (status da agenda e da fila), **Alert** (info/sucesso/aviso/erro, com `role="status"` ou `role="alert"`), **Tabs/SegmentedControl**, **Dialog** (trava foco, fecha com Esc, volta o foco), **EmptyState**, **Skeleton** (carregamento), **PageHeader** (título no padrão fino+forte da marca, subtítulo, ações).

### Layout e navegação responsivos

Mobile-first, pontos de quebra do Tailwind:

- **< 768 px (celular):** cabeçalho compacto (logo, nome, menu com tema e sair). **Barra de navegação inferior fixa** com ícone + rótulo, respeitando a área segura (`env(safe-area-inset-bottom)`). Promotor: Início (visitas), Agenda, Nova visita (destaque), Pendentes. Comercial: Comercial, Agenda. A ação principal da tela fica fixa no rodapé quando o formulário é longo (ex.: "Enviar visita").
- **768–1023 px (tablet):** mesma barra inferior; conteúdo em 2 colunas onde houver listas de cartões.
- **≥ 1024 px (computador):** **barra lateral** fixa com logo, navegação, tema e sair; conteúdo até ~1200 px; listas em grade (2–3 colunas); formulários em duas colunas onde fizer sentido (ex.: dados da visita | produtos); diálogos centralizados em vez de telas cheias.
- Sem rolagem horizontal em nenhuma largura de 320 px para cima. Tabelas viram cartões no celular.
- A barra inferior fixa e o rodapé de ação fixa reservam espaço (padding no fim do conteúdo), para nunca cobrir botões, campos ou o último item da lista.
- Ler o cookie `ff_theme` no `RootLayout` deixa todas as páginas dinâmicas; é aceitável (as páginas já leem a sessão), conferir só que `/login` continua rápida.

O app usa `AppTabs` (Visitas/Agenda) hoje; a navegação nova substitui as abas, mantendo os mesmos destinos (`getHomePath(role)`, `/agenda`) e acrescentando atalhos já existentes (`/visitas/nova`, `/visitas/pendentes`).

### Boas práticas de UI/UX a aplicar

- Hierarquia clara: um botão primário por tela; ações destrutivas em `danger` e com confirmação (já existe para excluir rascunho).
- Feedback imediato: estados de carregamento (botões e skeletons), mensagens de sucesso/erro perto da ação, `aria-live` para mudanças de status.
- Alvos de toque ≥ 44×44 px; espaçamento confortável entre ações.
- Formulários: rótulos visíveis, teclado certo (`inputMode` numérico, data), erro no campo e resumo no topo ao enviar.
- Estados vazios com orientação (ex.: `MESSAGES.visit.storeNotFoundHint`).
- `prefers-reduced-motion`: transições curtas (150–200 ms) e desligadas quando o usuário pede.
- Textos continuam em português do Brasil e saem de `lib/messages.ts` quando repetidos.

### Telas de login/cadastro/recuperação

Fundo sólido roxo (tema claro) ou roxo fundo (escuro) com o cartão creme central e o logo, como nas capas do manual. A textura `public/Texture/Dots.svg` (1,3 MB) sai: pesa e não é da marca. A textura de pedra portuguesa do manual fica para quando houver o arquivo oficial (não inventar).

### Etapas de entrega

Cada etapa termina com `npm run verify` passando, commit na `Atualização` e capturas de tela (celular e computador, claro e escuro) para conferência.

1. **Base:** tokens, temas e cookie, fontes, `<Logo>`, componentes `components/ui/`, layout/navegação novos (cabeçalho, barra inferior, barra lateral), `manifest`/`theme-color`.
2. **Promotor:** home (Para visitar, lista de visitas, busca, paginação), agenda, formulário de visita, detalhe da visita, pendentes/offline, check-in semanal, diálogos de sucesso.
3. **Comercial e acesso:** telas comerciais, login, cadastro, recuperação de senha, `app/page.tsx`; remoção das cores e degradês restantes.

### Verificação

- Teste unitário (`tests/lib/`) que confere o **contraste** dos pares de tokens (texto × fundo ≥ 4,5:1; elementos grandes/ícones ≥ 3:1), nos dois temas. O teste lê as variáveis direto de `app/globals.css` (fonte única dos valores), nos blocos do tema claro e do escuro.
- Teste que falha se aparecer `gradient` ou cor hex solta em `app/` e `components/` (fora do `globals.css` e do SVG do logo).
- E2E novos: troca de tema (persiste ao recarregar, sem flash); navegação inferior no celular e lateral no computador; sem rolagem horizontal em 360 px e 1280 px nas telas principais.
- E2E existentes continuam passando (textos e papéis mantidos).

## O que fica para quem implementar

- Ajuste fino dos valores dos tokens dentro da paleta para fechar o contraste AA.
- Ícones: usar `lucide-react` (já é dependência).
- Detalhes de espaçamento, raios e sombras dentro das regras acima.
- Ordem interna de migração das telas dentro de cada etapa.
- Atualizar `AGENTS.md` (seção "UI e textos": tokens, componentes base, temas) e `README.md`.

## Pendências com o usuário

- Arquivos das fontes **Snug Sharp VF** e **Parry Grotesque** (quando houver, trocar as substitutas).
- Arquivo oficial da textura de pedra portuguesa, se quiserem usá-la nas telas de acesso.
