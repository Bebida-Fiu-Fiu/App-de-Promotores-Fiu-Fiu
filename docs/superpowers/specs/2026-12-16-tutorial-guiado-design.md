# Tutorial guiado (React Joyride)

## Intenção

Um promotor ou comercial novo precisa aprender a usar o app sozinho, no primeiro acesso, sem treinamento. O tutorial explica as funções de cada tela, destacando as partes uma a uma.

## Metas

- Um tour curto em cada tela (3 a 6 passos), com passos próprios para promotor e para comercial:
  - promotor: Início, Agenda, Nova visita, Pendentes e detalhe da visita;
  - comercial: Comercial (lista), cadastro de cliente e Agenda.
- O tour abre sozinho na primeira vez que a pessoa entra na tela.
- "Ver tutorial" no menu roda de novo o tour da tela atual. O menu é o da barra superior no celular e o da barra lateral no computador.
- Botões em português ("Voltar", "Próximo", "Concluir", "Pular tutorial"), com o contador "3 de 5".

## Fora do escopo

- Tour único passando por todas as telas.
- Check-in semanal, telas de acesso (login, cadastro, recuperação) e `/visitas/[id]/editar`. A edição usa o mesmo formulário da Nova visita.
- Guardar no servidor quais tours a pessoa já viu.

## O que não pode acontecer

- O tour travar porque uma parte da tela não está lá (lista vazia, sem rascunho, sem aviso de sinal). Passo sem elemento é pulado.
- Abrir sobre o diálogo do check-in, sobre a oferta "Continuar de onde parou" ou sobre outro diálogo aberto.
- Quebrar o uso sem sinal ou o tema escuro.
- Erro de console ou rolagem horizontal a partir de 320 px.
- Os testes de navegador que já existem travarem porque o tour abriu sozinho no meio deles.

## Restrições

- `react-joyride@3.2.x` (a 2.x não funciona com o React 19).
- Cores só por tokens (`style-guard`), botões com o visual de `components/ui/button`, alvos de toque de 44 px e foco visível.
- Animação desligada com `prefers-reduced-motion`.
- Textos em pt-BR com acentuação. Texto repetido vai para `lib/messages.ts`.
- Lógica nova em `lib/` com teste unitário e cobertura mínima mantida. Um teste e2e para cada tour.

## Abordagens

1. **Um tour por tela (escolhida).** É curto, aparece só quando a pessoa chega à tela e não depende de trocar de página no meio. Desvantagem: a visão geral do app vem aos poucos.
2. **Tour único entre telas.** Dá a visão geral de uma vez, mas tem mais de 20 passos e mais chance de a pessoa desistir no meio. Também é frágil com página carregando e sem sinal.

O usuário escolheu a 1.

## Como funciona

- **Passos:** cada passo aponta para um atributo `data-tour="<id>"` no elemento destacado, em vez de classes CSS. A definição dos tours (passos por tela e perfil, textos) fica num módulo puro em `lib/`, testável sem navegador.
- **Navegação:** passos da navegação apontam para a barra visível, a inferior abaixo de 1024 px e a lateral a partir daí.
- **Memória:** o que já foi visto fica no `localStorage`, com chave por e-mail do usuário e id do tour, e com a versão do tour (texto novo pode reabrir o tour). Leitura e escrita ficam em `try/catch`: se o armazenamento falhar, o tour não abre sozinho, mas "Ver tutorial" funciona.
- **Fim do tour:** "Pular tutorial" ou "Concluir" marcam o tour como visto.
- **Abertura sozinho:** espera a tela montar e não abre se houver diálogo aberto.
- **Testes de navegador:** a fixture e2e marca todos os tours como vistos por padrão. O teste de cada tour liga o tour explicitamente.

## Decisões deixadas para quem implementa

- Texto exato de cada passo, mantendo 1 a 2 frases curtas.
- Componente e lugar de montagem, provavelmente um cliente no `AppShell` com o id do tour vindo de cada página.
- Como o botão "Ver tutorial" avisa o tour para começar.
