# Guia de Publicação (Imperivm Bitcoin)

Este projeto é um **mini CMS estático**: posts são arquivos simples e versionáveis.

## Onde fica o conteúdo

- **Lista/metadata dos posts:** `src/content/posts.json`
- **Texto completo do post:** `src/content/posts/<slug>.md`

Quando você roda `npm run dev` ou `npm run build`, o script `scripts/build-posts.mjs` gera automaticamente:

- `src/content/posts.compiled.json` (usado pelo site para renderizar cards e a página do post)

## Fluxo para publicar um post novo

1) **Crie um `slug`**

- use letras minúsculas, números e hífen
- exemplo: `imperio-bitcoin-em-desenvolvimento`

2) **Adicione o item no `posts.json`**

Copie um bloco e preencha:

- `id`: `p003`, `p004`, etc
- `slug`: precisa bater com o nome do `.md`
- `title`: título do post
- `excerpt`: resumo curto (vai no card)
- `tags`: lista de tags (ex.: `"Macro"`, `"Brasil"`, `"Anúncio"`)
- `publishedAt`: data ISO (ex.: `2026-02-07T13:10:00-03:00`)
- `readingMinutes`: número (ex.: `4`)
- `coverImage`: caminho da capa (ex.: `/assets/img/hero-imperivm.png`)
- `views7d`: **por enquanto manual** (em produção será automatizado)

3) **Crie o Markdown**

Crie o arquivo:

`src/content/posts/<slug>.md`

Exemplo mínimo:

```md
# Título do post

Texto do post em parágrafos.

## Subtítulo

- item 1
- item 2
```

4) **Rode o projeto**

- `npm run dev`
- abra a página de notícias

Se algo der errado, olhe o terminal: o build-posts mostra quais posts estão sem markdown e quais campos faltam.

## Por que Markdown é superior a CMS aqui

- **Sem painel, sem login, sem banco**: só arquivos.
- **Controle de versão**: cada mudança fica registrada (Git), com revisão e rollback.
- **Portabilidade**: você pode migrar o conteúdo para qualquer stack no futuro.
- **Velocidade e segurança**: conteúdo estático é rápido e tem menos superfície de ataque.

## Melhorias futuras (para o time decidir)

### Views ("Mais lidas")

- **Opção 2:** usar Analytics (Plausible/Umami/GA4) e gerar `views7d` via script consultando API.
- **Opção 3:** contador próprio (serverless + KV/DB) para ranking automático real.

### Datas

- Hoje `publishedAt` é manual.
- No futuro, podemos inferir do Git/arquivo, frontmatter ou pipeline de publicação.
