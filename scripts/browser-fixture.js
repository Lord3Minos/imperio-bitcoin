/* global fixture */
sessionStorage.setItem("imperio.session", "fixture");
let role = "CIVIS",
  article,
  application;
const demoAreas = [
  { id: "bitcoin", label: "Bitcoin e análise técnica" },
  { id: "jornalismo", label: "Notícias e jornalismo" },
];
const notice = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Edictum Admissionis",
  open: true,
  description: {
    areas: ["bitcoin", "jornalismo"],
    purpose: "Admissão de colunistas para a edição acadêmica.",
    criteria: "Conhecimento demonstrado e verificação de fontes.",
    commitments: "Independência intelectual e responsabilidade autoral.",
    modalities: "Examen ou convite institucional.",
  },
};
const response = (data) =>
  new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
window.fetch = async (input, init = {}) => {
  const url = new URL(input, location.href),
    path = url.pathname;
  const page = fixture.pages[path.split("/").at(-1)];
  if (page)
    return new Response(page, { headers: { "Content-Type": "text/html" } });
  const payload = init.body && JSON.parse(init.body);
  if (path.endsWith("/admission/applications") && payload) {
    application = { id: "form", status: "PENDING", form: payload };
    return response(application);
  }
  if (path.endsWith("/articles") && payload) {
    article = {
      ...payload,
      id: "article",
      slug: "caderno-de-bitcoin",
      state: "DRAFT",
      version: 1,
    };
    return response(article);
  }
  if (path.endsWith("/articles/article") && payload) {
    Object.assign(article, payload);
    return response(article);
  }
  if (path.endsWith("/article/publish")) {
    article.state = "PUBLISHED";
    return response(article);
  }
  const resources = {
    "/content/radio.json": fixture.radio,
    "/content/posts.compiled.json": fixture.catalogue,
    "/content/authors.json": fixture.authors,
    "/api/posts": {
      posts: [
        ...(article?.state === "PUBLISHED" ? [article] : []),
        ...fixture.catalogue.posts,
      ],
    },
    "/api/editorial/me": {
      username: "joaozinho33",
      rank: role,
      areas: role === "CIVIS" ? [] : ["bitcoin"],
      publicName: "Joãozinho33",
      authorId: "autor-demo",
      permissions: ["leitura", "editais"],
    },
    "/api/editorial/authors": fixture.authors,
    "/api/editorial/admission/notices": [notice],
    "/api/editorial/areas": demoAreas,
    "/api/editorial/categories": [{ id: "noticias", label: "Notícias" }],
    "/api/editorial/tags": ["Bitcoin"],
    "/api/editorial/articles/me": article ? [article] : [],
    "/api/editorial/admission/applications/me": application
      ? [application]
      : [],
    "/api/compartilhamentos/meus": [],
    "/api/notificacoes": [],
  };
  if (path in resources) return response(resources[path]);
  return new Response(null, { status: 503 });
};
// file:// restringe pushState ao próprio arquivo. A aplicação HTTP usa a URL completa.
const nativePush = history.pushState.bind(history);
history.pushState = (state, title, url) => {
  const u = new URL(url, location.href);
  nativePush(state, title, location.pathname + u.search + u.hash);
};
