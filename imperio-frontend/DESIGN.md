---
version: alpha
name: Imperivm Bitcoin
description: "DS-001 v1.2. Sistema visual do jornal independente Imperivm Bitcoin e das suas interfaces editoriais, de leitura e de conta."
colors:
  primary: "#F7931A"
  brand:
    laranja-bitcoin: "#F7931A"
    ouro-fundacional: "#FFD700"
    vermelho-fundacional: "#C62828"
    obsidiana: "#0B0B0D"
    granito: "#F2EFE8"
    grafite: "#24242A"
    carmesim: "#8C172D"
    escarlate: "#CE2939"
    purpura: "#632B70"
    solferino: "#A32B69"
  light:
    canvas: "#F5F1E8"
    canvas-edge: "#F1EBDD"
    surface: "#F5F1E8"
    surface-muted: "#E7E1D5"
    surface-deep: "#DDD4C4"
    text: "#1D1B22"
    text-muted: "#57504A"
    rule: "#C7BBA5"
    control-border: "#716652"
    focus: "#174D93"
    success: "#245C3B"
    warning: "#6D4917"
    error: "#9E2635"
    info: "#234D83"
    on-accent: "#FFFFFF"
    scrim: "#0B0B0D70"
    signature: "#6C4D14"
    scrollbar-track: "#E7E1D5"
    scrollbar-thumb: "#936018"
    scrollbar-highlight: "#79601E"
    accent:
      ouro-imperial: "#6C4D14"
      ouro-imperial-hover: "#563B0F"
      carmesim: "#8C172D"
      carmesim-hover: "#701023"
      escarlate: "#A9192B"
      escarlate-hover: "#861525"
      purpura-imperial: "#632B70"
      purpura-imperial-hover: "#51215D"
      solferino: "#8C1F57"
      solferino-hover: "#701845"
  dark:
    canvas: "#121212"
    surface: "#101010"
    surface-muted: "#242424"
    surface-deep: "#242424"
    text: "#EDEDED"
    text-muted: "#CFCFCF"
    rule: "#41382E"
    control-border: "#878178"
    focus: "#A3CAFF"
    success: "#8BDBA8"
    warning: "#F0C878"
    error: "#FF9DA5"
    info: "#9BC7FA"
    on-accent: "#121212"
    scrim: "#000000A6"
    signature: "#FFD700"
    scrollbar-track: "#101010"
    scrollbar-thumb: "#F7931A"
    scrollbar-highlight: "#FFD700"
    accent:
      ouro-imperial: "#F7931A"
      ouro-imperial-hover: "#FFD700"
      carmesim: "#F38D9C"
      carmesim-hover: "#FFB0BA"
      escarlate: "#FF7A83"
      escarlate-hover: "#FFA1AA"
      purpura-imperial: "#DCA5EB"
      purpura-imperial-hover: "#EDC5F6"
      solferino: "#F18DBF"
      solferino-hover: "#FAB1D7"
typography:
  masthead:
    fontFamily: Cinzel
    fontSize: 4.5rem
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: 0.04em
  headline-lg:
    fontFamily: Source Serif 4
    fontSize: 3rem
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Source Serif 4
    fontSize: 1.625rem
    fontWeight: 700
    lineHeight: 1.28
  body-editorial:
    fontFamily: Source Serif 4
    fontSize: 1.25rem
    fontWeight: 400
    lineHeight: 1.65
  body-ui:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1.4
  metadata:
    fontFamily: Inter
    fontSize: 0.8125rem
    fontWeight: 400
    lineHeight: 1.45
  data:
    fontFamily: IBM Plex Mono
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.5
    fontFeature: '"tnum"'
  terminal:
    fontFamily: VCR-OSD
    fontSize: 1.25rem
    fontWeight: 400
    lineHeight: 1.2
  sm:
    masthead:
      fontFamily: Cinzel
      fontSize: 2rem
      fontWeight: 700
      lineHeight: 1.08
      letterSpacing: 0.04em
    headline-lg:
      fontFamily: Source Serif 4
      fontSize: 2rem
      fontWeight: 700
      lineHeight: 1.2
      letterSpacing: -0.025em
    headline-md:
      fontFamily: Source Serif 4
      fontSize: 1.375rem
      fontWeight: 700
      lineHeight: 1.3
    body-editorial:
      fontFamily: Source Serif 4
      fontSize: 1.125rem
      fontWeight: 400
      lineHeight: 1.6
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  xxxl: 64px
  max-shell: 1320px
  sidebar: 256px
  touch: 44px
  rule: 1px
  focus: 2px
rounded:
  paper: 0px
  control: 4px
  panel: 8px
  badge: 999px
motion:
  state-change:
    duration: 150ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    timingFunction: ease-out
components:
  button-primary-light:
    backgroundColor: "{colors.light.accent.ouro-imperial}"
    textColor: "{colors.light.on-accent}"
    typography: "{typography.label-md}"
    rounded: "{rounded.control}"
    padding: "{spacing.sm}"
    height: "{spacing.touch}"
  button-primary-dark:
    backgroundColor: "{colors.dark.accent.ouro-imperial}"
    textColor: "{colors.dark.on-accent}"
    typography: "{typography.label-md}"
    rounded: "{rounded.control}"
    padding: "{spacing.sm}"
    height: "{spacing.touch}"
  button-primary-light-hover:
    backgroundColor: "{colors.light.accent.ouro-imperial-hover}"
    textColor: "{colors.light.on-accent}"
  button-primary-dark-hover:
    backgroundColor: "{colors.dark.accent.ouro-imperial-hover}"
    textColor: "{colors.dark.on-accent}"
  field-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.control}"
    padding: "{spacing.sm}"
    height: "{spacing.touch}"
  field-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.text}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.control}"
    padding: "{spacing.sm}"
    height: "{spacing.touch}"
  editorial-card-light:
    backgroundColor: "{colors.light.canvas}"
    textColor: "{colors.light.text}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.paper}"
  editorial-card-dark:
    backgroundColor: "{colors.dark.canvas}"
    textColor: "{colors.dark.text}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.paper}"
---

# Imperivm Bitcoin · DESIGN.md v1.2

## Overview

**DS-001 · Operação IMPERIVM III · frontend editorial · pt-BR.** O Imperivm Bitcoin é um jornal independente sobre Bitcoin, voltado a leitores iniciantes, leitores recorrentes, colaboradores e equipe editorial. **Veritas · Libertas · Proprietas.** A interface facilita encontrar uma publicação, lê-la com conforto e acessar os recursos de conta ligados a ela.

A consolidação adota a capa do ZIP editorial sobre a base de engenharia `258fe1c` e recupera a paleta, o tipo de terminal e a fluidez dos ZIPs fundacionais. A direção combina estrutura de jornal clássico, identidade imperial romana e precisão de terminal técnico. As proporções 50% jornalística, 30% imperial e 20% tecnofuturista orientam a composição. Use colunas e filetes para ordenar a notícia, Cinzel e ouro para assinar o jornal, e dados monoespaçados para instrumentos e métricas. Abra a capa com jornalismo. O conteúdo exclusivo tem lugar secundário na navegação e na página.

A masthead da capa traz **IMPERIVM BITCOIN** e o lema. Nas páginas internas, a assinatura compacta inclui a logo fundacional e um link para Início. Na capa, o emblema aparece em telas a partir de 768 px e o masthead reserva mais espaço acima da manchete. Reserve uma única imagem editorial dominante na capa, com legenda e crédito quando disponíveis. Prefira fotografia documental ou ilustração editorial original, com recorte sóbrio. Use detalhes arquitetônicos ou o símbolo ₿ com moderação. A hierarquia editorial precisa funcionar também sem imagem.

## Colors

O YAML no início define os valores do sistema. `primary` é o laranja Bitcoin para filetes, ornamentos e, no escuro, o acento padrão. No escuro, a assinatura conserva o ouro fundacional `#FFD700` e a superfície volta ao carvão `#121212`. O vermelho `#C62828` aparece no filete da rubrica da manchete. No claro, a assinatura e o acento padrão usam `#6C4D14` para leitura sobre o papel. Superfícies e textos vêm dos grupos `light` e `dark`. Use `text-muted` em metadados, `rule` em filetes decorativos e `control-border` em contornos necessários para reconhecer controles. Estados semânticos têm cor própria em ambos os temas.

**Marmor Imperiale.** No claro, o fundo passa suavemente de Osso a Marfim. O Osso também forma a superfície contínua da leitura e dos controles. Mármore organiza os filtros e os preços do Terminal. Papel envelhecido apoia os dois contadores SCAR. A Tinta é a cor de texto. Divisórias ornamentais usam o filete `#C7BBA5`. Contornos e foco têm seus próprios tokens, com contraste para operação. O escuro conserva a paleta de carvão, ouro e laranja da consolidação inicial.

**Tema.** O seletor apresenta **Claro**, **Escuro** e **Automático**. A preferência inicial é `auto`, com resolução por `prefers-color-scheme` e fallback claro. Nesse modo, mudanças do sistema atualizam a página aberta. As opções explícitas prevalecem até o usuário voltar ao modo automático. Ajuste também `color-scheme` para os controles nativos.

**Acento.** Ouro imperial é o padrão. Ofereça também **Carmesim**, **Escarlate**, **Púrpura imperial** e **Solferino**, com nomes visíveis, amostra e marca de seleção. A interface usa um acento de cada vez. Links, botão primário e detalhes de seleção usam a variante funcional do tema. Para botões preenchidos, combine o acento com `on-accent`, inclusive no hover. Mantenha textos longos em `text`, status nas cores semânticas e o foco em `focus`. A assinatura institucional conserva o ouro quando o acento funcional muda. Para texto de marca, use `text` ou o ouro funcional do tema.

**Vite.** Mapeie a preferência para `data-theme="light|dark|auto"` e `data-accent="ouro-imperial|carmesim|escarlate|purpura-imperial|solferino"` no elemento raiz. Faça os componentes consumirem variáveis semânticas como `--color-canvas`, `--color-text`, `--color-focus`, `--color-accent`, `--color-accent-hover` e `--color-on-accent`. Resolva o acento dentro do tema efetivo. Persista as escolhas nas chaves novas `imperivm.ui.theme` e `imperivm.ui.accent` do `localStorage`. Valide os valores lidos e aplique as preferências antes da primeira pintura. Se o armazenamento estiver indisponível, mantenha os controles utilizáveis durante a visita e use os padrões na próxima navegação.

## Typography

- **Cinzel** para a marca institucional. Fallback `Georgia, serif`. Na capa, use de 2 a 4,5 rem conforme a largura e permita quebra entre IMPERIVM e BITCOIN. Nas páginas internas, use 1,25 a 1,5 rem.
- **Source Serif 4** para manchetes e títulos editoriais. Fallback `Georgia, serif`. Use `headline-lg` para a manchete principal e o título do artigo, e `headline-md` para chamadas, cards e seções.
- **Source Serif 4** para corpo, linha fina e citações. Fallback `Georgia, serif`. Limite a coluna de prosa a 68 ch e use 1 em entre parágrafos. Preserve a estrutura do Markdown em listas, citações e subtítulos.
- **Inter** para navegação, rótulos, ações, metadados e estados. Fallback `system-ui, sans-serif`. Use 16 px nos campos e 14 px para rótulos. Reserve 13 px para metadados curtos.
- **IBM Plex Mono** para o lema, rubricas, relógio, valores de rede, identificadores e código. Fallback `ui-monospace, monospace`. Alinhe comparações com números tabulares.
- **VCR-OSD** para o título e o estado do Terminal Bitcoin e para o título da rádio. A fonte vem do acervo fundacional. Use IBM Plex Mono como fallback e preserve a prosa e as métricas nas respectivas famílias editoriais e de dados.

Carregue somente as famílias e os pesos necessários à página, com `font-display: swap`. Use unidades relativas para tipos. Caixa alta fica concentrada na marca, no lema e em pequenas rubricas. Títulos longos quebram por palavra e continuam legíveis a 200% de zoom.

## Layout

O contêiner inclui margens internas e mede até **1320 px**. Use a escala de espaçamento do YAML. Nas páginas públicas, a ordem de leitura é utilidades, assinatura, navegação editorial, conteúdo e rodapé. O Terminal Bitcoin ocupa uma coluna da capa em telas amplas e aparece após os destaques no compacto. Use um link de salto para o conteúdo antes do cabeçalho. Mantenha Privacidade e Contato no rodapé.

- **Compacto, abaixo de 768 px.** Margens de 16 px, uma coluna de conteúdo e intervalo de 16 px. Menu editorial recolhível. Manchete, imagem e secundárias entram em sequência. Filtros podem quebrar linha. A faixa de rede fica em duas colunas ou empilhada conforme a largura. O painel pessoal abre sob demanda.
- **Intermediário, 768 a 1023 px.** Grade de 8 colunas, margens de 24 px e intervalo de 16 px. Organize a abertura e os destaques em duas colunas, com o Terminal abaixo da manchete. Formulários e painéis que perderem largura de leitura voltam a uma coluna.
- **Amplo, a partir de 1024 px.** Grade de 12 colunas, margens de 32 px e intervalo de 24 px. Na capa, dedique 6 colunas à matéria principal, 3 às secundárias e 3 ao Terminal. No acervo, use 8 para o destaque e 4 para Últimas, com a grade de resultados abaixo. A barra lateral pessoal, de até 256 px, pode ocupar espaço na conta e no painel editorial. Em telas públicas, abra-a sob demanda para preservar a largura editorial.

O seletor de seções inclui Capa, Notícias, Debates, Análises Técnicas, Mercado e Biblioteca. Comunidade e Conteúdo exclusivo são acessos secundários no rodapé da capa. Na barra utilitária da capa, mantenha busca, aparência, notificações e acesso à conta. A busca da barra encaminha ao acervo com `q`. Em telas estreitas, itens utilitários secundários podem entrar no menu com os mesmos nomes e ordem. Quando houver cabeçalho fixo ou rádio aberto, compense o espaço que ocupam para manter controles, âncoras e rodapé visíveis.

## Elevation & Depth

Diferencie papel, painéis e instrumentos pelo tom de superfície e por filetes de 1 px. A masthead pode usar filete duplo. Cards de matéria e coluna de leitura ficam no plano do papel. Reserve sombra para sobreposição, com `0 8px 24px #0B0B0D1F` no claro e `0 8px 24px #00000066` no escuro. Use o token `scrim` na camada de fundo de sobreposições modais. Menus e diálogos abertos prevalecem sobre cabeçalho e rádio.

## Shapes

Use 0 px no jornal e nas imagens editoriais, 4 px em botões e campos e 8 px em painéis funcionais. Reserve a forma de cápsula para amostras, contadores e etiquetas compactas. Imagens podem usar 3:2 na abertura e 16:9 em chamadas, com dimensões declaradas e enquadramento ajustado quando o recorte eliminar informação.

## Motion & Micro-interaction

Use 150 ms para mudanças de estado e 280 ms para a entrada da manchete e o sublinhado das seções. O shell navega com foco no conteúdo principal e restaura posições do histórico sem animação. As âncoras do índice deixam o foco no título da seção. Respeite `prefers-reduced-motion` para desativar a entrada animada e reduzir as transições e a rolagem a respostas imediatas. Em uma visita nova, a Radio Imperialis fica minimizada e aguarda um comando para tocar.

**Scrollbar.** Nos motores com pseudo-elementos WebKit, use trilho de 10 px e indicador arredondado com gradiente. No escuro, o gradiente recupera o laranja Bitcoin e o ouro fundacional. No claro, as duas tonalidades são escurecidas para distinguir o indicador do trilho. Use a barra fina com as cores equivalentes quando o motor oferecer somente as propriedades padronizadas. Em cores forçadas, adote as cores do sistema.

Durante requisições, bloqueie apenas ações cuja repetição duplicaria o envio, mantenha o rótulo de progresso visível e permita retomar após falha. Use esqueleto estático quando houver espaço reservado. Em falha parcial, mantenha a área que carregou utilizável e ofereça nova tentativa na área afetada. Mensagens de erro ficam junto da ação que falhou. Use notificações transitórias como confirmação complementar.

## Voice & Content Strategy

Use português do Brasil, caixa de frase e verbos claros, como “Ler publicação”, “Gerar link rastreável”, “Marcar como lida” e “Tentar novamente”. Use o latim como assinatura em nomes de seção e no lema, acompanhado de um título funcional quando o nome latino precisar de contexto.

Formate datas e números em pt-BR. Use datas completas no artigo, hora local nos avisos e unidades visíveis para dados de rede. Rotule indicadores indisponíveis com “—” e indicação textual. Exiba “Dados ilustrativos” junto a valores de demonstração. Reserve edição e numeração oficiais para informações da redação. Em produção, dados de rede exibidos devem ter fonte e horário de atualização.

## Components

- **Cabeçalho e navegação.** Marca, utilidades, navegação editorial e link para conta. Use `aria-current="page"` no destino aplicável. Use botão com `aria-expanded` e `aria-controls` para seções recolhíveis. A barra lateral oferece atalhos de conta e fecha por Escape quando sobreposta.
- **Botões e links.** Primário preenchido para a ação principal do bloco, secundário contornado e terciário textual. Links têm sublinhado no corpo e foco visível. Ações com ícone recebem nome acessível e área de 44 × 44 px. Use o token de hover também no estado pressionado, com feedback visual imediato. Em ações ocupadas ou indisponíveis, mantenha o texto legível e comunique a razão quando necessário. Preserve a mesma ação por toque ou teclado.
- **Campos, busca e filtros.** Rótulo persistente, ajuda antes do erro, borda funcional e mensagem associada pelo `aria-describedby`. Use `aria-invalid` quando aplicável e preserve a entrada que puder ser corrigida. Filtros de lista usam botões com `aria-pressed` ou controles nativos equivalentes. Indique o filtro em uso com texto ou ícone reconhecível. Use seleção nativa para ordenação e tema quando adequado.
- **Card editorial e lista de manchetes.** Rubrica, título em link, linha fina, autor ou data e imagem opcional. O título é o alvo de navegação principal e sua área pode se expandir sem encobrir ações independentes. Últimas usa linhas divididas por filetes. A paginação tem rótulos, estado atual e limites claros.
- **Faixa Bitcoin.** Módulos rotulados para preço BTC/USD, taxa em sat/vB, altura do bloco e próximo halving. Exiba origem e atualização quando houver fonte. Sem fonte integrada, use estado indisponível em produção e exemplos rotulados no protótipo.
- **Painel e notificações.** Cada linha traz publicação ou evento, data e status. Indique “Não lida” em texto e permita “Marcar como lida”. O atalho global aponta para Conta ou, se implementada, abre a central usando o mesmo serviço. Um contador baseado na lista disponível mede apenas as notificações retornadas. Anuncie na região de status alterações iniciadas pelo usuário, sem reler a lista inteira.
- **Avisos e estados vazios.** Use texto e ícone semântico em sucesso, aviso, erro e informação. Diferencie lista vazia, carregamento e indisponibilidade. Apresente ação compatível com o estado, como “Limpar filtros”, “Ver notícias” ou “Tentar novamente”.
- **Radio Imperialis.** Minimizada, mostra o acesso e o estado da reprodução. Compacta, reúne faixa, reprodução, pausa, anterior, próxima e volume. Expandida, apresenta estação, posição, modo aleatório e créditos. Escape alterna para o próximo estado recolhido e devolve o foco ao seu controle. O espaço reservado no fim da página acompanha a altura do painel.

## Do's and Don'ts

- Construa hierarquia com tipografia, espaço e filetes. Reserve o ouro ornamental à assinatura e o acento ativo à interação.
- Use manchetes reais, caminhos navegáveis e estados explícitos. Em maquetes, rotule exemplos financeiros e ações futuras.
- Evite neon, gradientes chamativos, ornamento medieval, vitrines comerciais dominantes, aparência de corretora e linguagem especulativa.
- Evite carrosséis automáticos, ações disponíveis apenas no hover, reticências em títulos de notícia e ícones sem rótulo acessível.
- Adapte o HTML e o CSS do protótipo aos elementos e módulos existentes. A unidade de entrega do frontend continua sendo uma página HTML do Vite.

## Telas

### 1. Editio Diurna · `index.html`

A capa traz utilidades, masthead, lema, seletor de seções, entrada para iniciantes e rádio. Abaixo da rubrica **Editio Diurna**, a manchete tem linha fina, autoria, data e a ilustração **Arcos e blocos** para a análise de autocustódia. As colunas ao lado apresentam os destaques, o guia **Novo no Bitcoin?** e o Terminal Bitcoin. A Biblioteca reúne referências externas de introdução e aprofundamento. A data de 30 de novembro de 2026 e a edição nº 001 identificam a edição de demonstração. Na falha do catálogo, preserve navegação, rádio, guia e outros destinos estáticos, com mensagem nas chamadas afetadas.

### 2. Imprensa Imperial · `noticias.html`

Abra com **Notícias**, busca, filtros temáticos e ordenação. Abaixo, destaque o primeiro item do resultado e apresente **Últimas** e a grade paginada. Preserve pesquisa por título, resumo e tags, filtro temático e as opções **Mais recentes**, **Mais antigas** e **Mais lidas (7d)**. A ordem por popularidade usa `views7d`, a métrica editorial existente. O cabeçalho da lista indica o resultado da consulta, inclusive vazio. Quando os filtros zerarem a lista, retire o destaque anterior e mostre “Nenhuma publicação encontrada” e “Limpar filtros”. No celular, mantenha a pesquisa visível acima dos filtros e o destaque acima de Últimas.

### 3. Leitor editorial · `post.html?slug=<slug>`

A abertura traz categoria, título, linha fina, data, autoria vinculada quando houver perfil e tempo de leitura quando disponível. Renderize o artigo Markdown convertido em HTML em coluna única de tom uniforme, com estilos para subtítulos, links, listas, referências, figuras, citações, tabelas e código. A barra superior mede a parte do artigo que já passou pela área visível. O índice usa títulos de nível 2 e 3, com links para âncoras. Três tamanhos de texto afetam a leitura e são persistidos entre artigos. Permita rolagem localizada em tabelas e código largos, com acesso por teclado quando houver conteúdo fora da área visível. Preserve compartilhamento via X, WhatsApp, Telegram e cópia de link, além de anterior/próximo e retorno ao acervo. Nas notícias com conteúdo publicado, mostre “Gerar link rastreável” para quem entrou na conta e indique como entrar para visitantes. Se o slug faltar ou não resolver, mostre retorno a Notícias. Se a publicação estiver marcada `_missing`, informe a indisponibilidade do texto e omita o rastreamento.

### 4. Identidade criptográfica · `conta.html`, visitante

Coloque **Entrar** primeiro na leitura e **Criar conta** como alternativa clara, em painéis lado a lado no desktop e empilhados no celular. Entrar pede usuário e frase de acesso. Cadastro pede usuário e gera 12 palavras no navegador. O painel da frase tem instrução de guarda e exposição restrita ao momento em que é necessária. Preserve o fluxo legado de 22 palavras, com orientação para guardar a nova frase e entrar com ela. Inclua estados de processamento, usuário inválido, frase inválida, falha do serviço, cadastro concluído e migração concluída. Permita colar no campo de login. Desative autocorreção e evite anunciar a frase secreta automaticamente em regiões de status. Mostre no protótipo apenas um campo mascarado ou o marcador “Frase de demonstração”.

### 5. Dashboard pessoal · `conta.html`, autenticado

Identifique a seção como **Minha conta**. Coloque **Atualizar** e **Sair** em local previsível e liste **Meus compartilhamentos** e **Notificações** em blocos independentes. Cada link mostra a publicação e dois cartões numéricos com rótulos próprios, Visualizações diretas e Total da cadeia. O vínculo com o link pai aparece quando disponível. Use a lista de avisos como histórico disponível, com data, link relacionado e estado de leitura. Dados de identidade adicionais dependem de informação já disponível à sessão. Mantenha os estados carregando, vazio, erro parcial e sessão expirada. Em `401`, libere a interface de entrada e informe “Sua sessão expirou. Entre novamente”. Empilhe os dois blocos no compacto, com o resumo de links antes das notificações.

### 6. Curia Imperialis · painel editorial em protótipo

A Curia em `curia.html` é um protótipo local acessível por URL direta. Oferece importação, edição, prévia, gravação de um rascunho no navegador e exportação Markdown. Editor e prévia ficam lado a lado no desktop. No compacto, os botões **Editar** e **Prévia** alternam a visualização com estado anunciado. A prévia retira HTML embutido e apresenta imagens e links como texto. Publicação autenticada, revisão em equipe e múltiplos rascunhos pertencem a uma evolução do fluxo editorial.

## Acessibilidade

Adote **WCAG 2.2 AA**. Garanta contraste mínimo de **4,5:1** para texto comum, **3:1** para texto grande (24 px regular ou cerca de 18,7 px em negrito) e **3:1** para contornos de controles e outros indicadores visuais necessários. Mantenha alvo de **44 × 44 CSS px** como mínimo de projeto para controles isolados. Links no fluxo da prosa preservam espaçamento e distinção visual. [WCAG 2.2, W3C](https://www.w3.org/TR/WCAG22/)

- Use `lang="pt-BR"`, títulos hierárquicos, um `h1` de conteúdo por página, marcos semânticos e ordem de foco coerente com a leitura. Dê à marca a semântica de link para Início.
- Use foco com anel de 2 px, afastamento de 2 px e token `focus`. Garanta que o foco permaneça visível com cabeçalho, rádio e painéis abertos. Em sobreposições modais, mova o foco para dentro, restrinja Tab ao diálogo, feche com Escape e devolva o foco ao acionador. Menus expandidos em fluxo mantêm a ordem normal de Tab.
- Use `aria-live="polite"` ou `role="status"` para contagem, carregamento e confirmação quando necessário. Associe erros aos campos e leve o foco ao primeiro erro ou ao resumo depois de envio inválido. Permita copiar e colar onde pertinente, inclusive na autenticação.
- Forneça texto alternativo nas imagens informativas e alternativa vazia nas decorativas. Identifique gráficos, métricas e seleção com texto. Use títulos de coluna em tabelas e ofereça alternativa textual a áudio editorial gravado.
- Verifique zoom de texto em 200%, refluxo a 320 CSS px, preferência de movimento reduzido e leitura das seis telas por teclado. Permita rolagem lateral apenas no componente cujo conteúdo a exige, como tabela larga ou código.

## Contratos preservados e integração Vite

**Base registrada.** Marmor et Sonus parte de `5e1175d`, que consolidou o frontend sobre `258fe1c`. Os 12 pontos de entrada originais, o `base: './'` e os proxies REST foram preservados. Biblioteca e Curia elevam o total a 14 páginas. Os partials de HTML expandem seletor de seções, catálogo, Terminal, rodapé e o shell da rádio no desenvolvimento e no build. O Application Shell persiste no documento e troca as regiões de página. Os tokens, a capa, as páginas internas e o player usam as folhas compartilhadas de `src/assets/css`. [Arquitetura e limitações](docs/marmor-et-sonus.md) [Configuração Vite](vite.config.js)

**Vínculos do DOM.** Ao mover ou renomear elementos, preserve os contratos dos scripts ou atualize marcação e seletores no mesmo passo. Incluem `.site-nav`, `.section-toggle`, `.section-links`, `data-page`, `data-search`, `data-sort`, `data-tag`, `data-featured*`, `data-latest-list`, `data-cards-grid`, `data-pagination`, `data-post-*`, `data-share-bar`, `data-tracked-sharing`, controles `data-radio-*` e IDs de conta como `register-form`, `login-form`, `mnemonic-result`, `new-mnemonic`, `account-guest`, `account-member`, `share-list` e `notification-list`. Garanta que o CSS respeite o atributo `hidden`.

**URLs e dados.** Preserve `post.html?slug=...`, `autor.html?slug=...` e o link rastreável `post.html?slug=...&scar=...`. Nas listas, mantenha `q`, `tag`, `sort` e `page`, aceitando `new`, `old` e `popular` na ordenação, inclusive em links carregados diretamente. Preserve a pipeline `src/content/posts.json` + `src/content/posts/<slug>.md` → `scripts/build-posts.mjs` → `/content/posts.compiled.json`, chamada em `predev` e `prebuild`. O cliente consulta `/api/posts` primeiro e recorre ao catálogo estático em falha ou resposta incompatível. Nas listagens, a última cópia da sessão é usada se as duas fontes falharem. A interface identifica a origem de contingência e oferece nova tentativa na indisponibilidade. Preserve o envelope `{ posts: [...] }`, `contentHtml`, `_missing` e os metadados consumidos. As referências a autores usam `/content/authors.json`. A rádio usa `/content/radio.json`, preserva preferências em `imperivm_radio_state_v1` e usa a sessão da aba para decidir se deve tentar retomar após uma recarga. A continuidade entre páginas acontece no elemento de áudio persistente. [Código do frontend](src/)

**REST.** Preserve caminhos, métodos, payloads, retornos e o cabeçalho `Authorization: Bearer <token>` nas operações autenticadas. Continue consumindo as rotas públicas relativas ao portal.

- **Editorial, 8080.** `GET /api/posts` lista o catálogo. `GET /api/posts/{slug}` lê um artigo e também sustenta a validação pelo serviço de Compartilhamento.
- **Cadastro, 8081.** `POST /api/auth/desafio` recebe `username` e retorna `nonce`, `message` e `expiresAt`. `POST /api/auth/cadastro` recebe `username`, `publicAddress`, `nonce` e `signature`, retornando `account`. `POST /api/auth/login` recebe `username`, `nonce` e `signature`, retornando `account`, `token` e `expiresAt`. `POST /api/auth/migracao` recebe `username`, a frase legada em `mnemonic`, `publicAddress`, `nonce` e `signature`. A conta mantém seu identificador. `POST /api/auth/logout` encerra a sessão corrente.
- **Compartilhamento, 8082.** `POST /api/compartilhamentos` recebe `slug` e `parentId` opcional e retorna o ID do link. `POST /api/compartilhamentos/{id}/views` recebe `slug` e `visitorId` e retorna `counted`. `GET /api/compartilhamentos/meus` lista links, vínculo pai e totais. Mantenha o UUID por navegador em `imperio.visitor` e o ID recebido via `scar`. `views` mede as visualizações diretas do link. `totalViews` agrega as do link e dos descendentes. `views7d` ordena o catálogo editorial. A criação mantém as mensagens de 401 e 404 e apresenta o campo `detail` nos demais erros quando disponível. A raiz canônica depende do vínculo autor–conta definido em `IMPERIO_AUTHOR_ACCOUNTS`. Uma falha de rastreamento permite continuar a leitura.
- **Notificações, 8083.** `GET /api/notificacoes` lista até 100 avisos recentes. `PATCH /api/notificacoes/{id}/lida` marca um aviso recebido como lido. A atualização da conta continua funcionando com falha isolada de notificações ou de compartilhamentos. Preserve o fluxo assíncrono entre serviços.

Cada serviço expõe `GET /health`. Rotas `/internal/*` pertencem à comunicação entre serviços. [README e contratos públicos](../README.md)

**Identidade no cliente.** Reutilize BIP-39 de 12 palavras, derivação BIP-32 em `m` com passphrase vazia e assinatura EIP-191 da mensagem exata do desafio. A assinatura usa `0x` seguido de 65 bytes em hexadecimal. O JWT fica no `sessionStorage` em `imperio.session`. Mantenha a limpeza local em logout e expiração. Cadastro e login atuais usam a prova criptográfica. A frase legada trafega somente na migração já prevista. Mantenha frases e segredos fora de logs, telemetria, URLs e armazenamento persistente. Preserve a frase gerada durante uma nova tentativa da mesma operação após falha recuperável.

**Publicação futura.** O catálogo atual é de leitura. A futura escrita editorial exige um contrato próprio, estados e permissões validados no servidor e sanitização adequada antes de renderizar conteúdo de fontes não confiáveis. A Curia fica restrita à prototipação nesta versão do design.

## Uso no Google Stitch

Importe este arquivo como sistema de design no projeto Stitch. O YAML declara a versão `alpha` do formato do Google. **v1.2** é a versão do sistema visual do Imperivm Bitcoin. Use as seis telas como referências para adaptar HTML, CSS e componentes ao Vite. Compartilhe com o protótipo somente a especificação e material de demonstração. [Formato DESIGN.md](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) · [Importação no Stitch](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/)

Comece pela **Editio Diurna** em 1440 e 390 px. Compare **Classica** (estrutura de jornal), **Technica** (camada operacional) e **Mercurialis** (densidade informativa) sob a mesma arquitetura de informação. Use a estrutura da Classica como base, a Technica para instrumentos e conta, e a Mercurialis para organizar listas. Depois, derive as outras telas a partir dos mesmos componentes. Peça quadros em claro e escuro. Em protótipo estático, represente **Automático** como preferência que acompanha o sistema e mostre os acentos alternativos com ao menos uma amostra aplicada.

```text
Use the attached DESIGN.md as the source of truth for Imperivm Bitcoin.
Generate Editio Diurna first at 1440 px and 390 px. All interface copy
must be in Brazilian Portuguese. Show light and dark with Imperial Gold.
Keep all three explorations on the same editorial information architecture.
Use fictional headlines, a sober editorial image and clearly labeled
illustrative or unavailable Bitcoin data. Keep the menu, appearance controls,
reading order and focus states clear. Once the cover is selected, derive
the other five screens from the same components and show their key empty,
loading and error states. Label Curia Imperialis as a prototype.
Target semantic HTML, CSS and vanilla JavaScript for Vite MPA.
```

## Critérios de aceitação

- [ ] **Identidade.** A Editio Diurna abre com a manchete e apresenta marca, lema, assinatura editorial e entrada para iniciantes. As seis telas usam o conjunto tipográfico, os filetes e os componentes definidos aqui.
- [ ] **Temas e acentos.** Testar as dez combinações efetivas (dois temas × cinco acentos) em textos, links, botões, campos e foco. Validar escolha inicial, alteração do sistema com Automático, precedência do modo explícito, persistência entre recargas e páginas, valor inválido e armazenamento bloqueado.
- [ ] **Responsividade e acesso.** Revisar a 320, 390, 768, 1024 e 1440 CSS px e com zoom de 200%. Completar por teclado navegação, filtros, leitura, painel, conta e rádio. Verificar ordem de foco, devolução ao fechar sobreposições, nomes acessíveis, contraste e estados anunciados com um leitor de tela.
- [ ] **Catálogo e leitura.** Abrir a URL de uma consulta com os quatro parâmetros, aplicar e limpar filtros, paginar, consultar resultados vazios, abrir artigo e autoria por URL direta e navegar entre publicações. Parar o Editorial e verificar o fallback. Com ambas as fontes indisponíveis, verificar a mensagem de erro e a opção de repetir.
- [ ] **Identidade.** Criar conta com 12 palavras, entrar, recarregar na mesma aba, sair e testar expiração. Migrar uma conta de teste de 22 palavras. Conferir que cadastro e login enviam prova criptográfica sem a frase nova e que a frase legada só é enviada no fluxo de migração.
- [ ] **Compartilhamento e avisos.** Gerar link rastreável de notícia elegível, abrir em outro perfil, recarregar sem acrescentar nova visualização, gerar um link filho e verificar sua origem. Atualizar o dashboard, marcar aviso como lido e testar indisponibilidade isolada de cada painel. Ao interromper e restabelecer Notificações, conferir a entrega pendente sem aviso duplicado.
- [ ] **Rádio e apresentação dos dados.** Conferir acionamento manual, reprodução, pausa, navegação, histórico e volume. Verificar identidade do elemento de áudio e avanço da posição entre rotas. Verificar que o player deixa as ações de página acessíveis. Identificar indisponibilidade de métricas sem fonte e rotular valores de demonstração.
- [ ] **Build e escopo.** Executar `npm run build` e `npm run preview` em `imperio-frontend`, abrir os pontos de entrada existentes e verificar os fluxos contra os serviços. Verificar importação, edição, prévia, persistência e exportação local na Curia.
