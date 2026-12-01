import { loadAuthors, loadCompiledPosts, resolveAuthor, safeDate } from "./script.js";

export function mountEdition(root, signal) {
  const search = root.querySelector(".edition-search");
  if (!search) return;

  search.addEventListener("toggle", () => {
    if (search.open) search.querySelector("input").focus();
  });

  search.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    search.open = false;
    search.querySelector("summary").focus();
  });

  document.addEventListener("click", (event) => {
    if (!search.contains(event.target)) search.open = false;
  }, { signal });

  const leadSlug = "celular-velho-cold-wallet";
  const cover = root.querySelector("[data-cover]");
  const highlights = root.querySelector("[data-highlights]");
  const status = cover.querySelector("[data-cover-status]");
  const highlightsStatus = highlights.querySelector("[data-highlights-status]");
  const selectedPosts = [
    "conteudo-gratuito-vs-pago-comunidade",
    "update-portal-com-imagens-e-video",
    "imperio-bitcoin-em-desenvolvimento",
  ];
  const categoryNames = { noticias: "Notícias", analises: "Análise", debates: "Debate" };
  const articleDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Bahia" });

  function fillDate(element, value) {
    const date = safeDate(value);
    element.hidden = !value || !date;
    if (element.hidden) return;
    element.dateTime = date.toISOString();
    element.textContent = articleDate.format(date);
  }

  function fillAuthor(element, post, authors) {
    const author = resolveAuthor(post, authors);
    element.hidden = !author?.name;
    if (element.hidden) return;
    if (!author.slug) {
      element.textContent = author.name;
      return;
    }
    const link = document.createElement("a");
    link.href = `autor.html?slug=${encodeURIComponent(author.slug)}`;
    link.textContent = author.name;
    element.append(link);
  }

  function showCover(post, authors) {
    const article = cover.querySelector("[data-cover-article]");
    const isCuratedLead = post.slug === leadSlug;
    const url = `post.html?slug=${encodeURIComponent(post.slug)}`;
    const headline = article.querySelector("[data-cover-link]");
    headline.href = url;
    headline.textContent = isCuratedLead ? "Um celular antigo pode guardar seu Bitcoin?" : post.title;
    const deck = article.querySelector("[data-cover-deck]");
    deck.textContent = isCuratedLead
      ? "Como usar um aparelho dedicado, sem conexão, para assinar transações com QR codes."
      : post.excerpt || "";
    deck.hidden = !deck.textContent;
    article.querySelector("[data-cover-label]").textContent = categoryNames[post.category] || "Publicação";
    const action = article.querySelector("[data-cover-action]");
    action.href = url;
    if (post.category !== "analises") action.textContent = "Ler a publicação";
    article.querySelector("[data-cover-figure]").hidden = !isCuratedLead;
    fillAuthor(article.querySelector("[data-cover-author]"), post, authors);
    fillDate(article.querySelector("[data-cover-date]"), post.publishedAt);
    status.hidden = true;
    article.hidden = false;
  }

  function showHighlights(posts, authors) {
    const template = root.querySelector("[data-highlight-template]");
    const items = posts.map((post) => {
      const item = template.content.cloneNode(true);
      const link = item.querySelector("[data-highlight-link]");
      link.href = `post.html?slug=${encodeURIComponent(post.slug)}`;
      link.textContent = post.title === "O IMPÉRIO BITCOIN ESTÁ EM DESENVOLVIMENTO"
        ? "O Império Bitcoin está em desenvolvimento"
        : post.title;
      item.querySelector("[data-highlight-label]").textContent = categoryNames[post.category] || "Publicação";
      const excerpt = item.querySelector("[data-highlight-excerpt]");
      excerpt.textContent = post.excerpt || "";
      excerpt.hidden = !excerpt.textContent;
      fillAuthor(item.querySelector("[data-highlight-author]"), post, authors);
      fillDate(item.querySelector("[data-highlight-date]"), post.publishedAt);
      return item;
    });

    const list = highlights.querySelector("[data-highlights-list]");
    const guide = list.querySelector(".beginner");
    list.replaceChildren(...items.slice(0,1), guide, ...items.slice(1));
    highlightsStatus.hidden = posts.length > 0;
    if (!posts.length) highlightsStatus.textContent = "Nenhum destaque desta edição no catálogo.";
  }

  async function loadEdition() {
    try {
      const [posts, authors] = await Promise.all([loadCompiledPosts(signal), loadAuthors(signal)]);
      if (signal.aborted) return;
      const published = posts.filter(post => post?.slug && post.title);
      const bySlug = new Map(published.map(post => [post.slug, post]));
      const lead = bySlug.get(leadSlug) || published[0];

      if (lead) showCover(lead, authors);
      else status.textContent = "Nenhuma publicação disponível no catálogo.";
      const picks = [...new Set([...selectedPosts, ...bySlug.keys()])]
        .filter(slug => slug !== lead?.slug && bySlug.has(slug))
        .slice(0, 3)
        .map(slug => bySlug.get(slug));
      showHighlights(picks, authors);
    } catch {
      status.textContent = "O catálogo editorial está indisponível.";
      highlightsStatus.textContent = "Não foi possível carregar os destaques.";
    } finally {
      cover.setAttribute("aria-busy", "false");
      highlights.setAttribute("aria-busy", "false");
    }
  }

  return loadEdition();
}
