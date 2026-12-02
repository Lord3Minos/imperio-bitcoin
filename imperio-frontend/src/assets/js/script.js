import { configureEditorialImage, renderMarkdown } from "./editorial-markdown.js";
import { mountReadingTools } from "./reading.js";

/* Imperivm Bitcoin — scripts base
 * - navegação móvel
 * - notícias (render via /content/posts.compiled.json)
 * - post (render + share + anterior/próximo)
 * - autor (MVP: autor.html?slug=... + lista posts do autor)
 */

"use strict";

import { mountProfileEditor } from "./author-profile.js";

const POSTS_INDEX_URL = "/content/posts.compiled.json";
const AUTHORS_URL = "/content/authors.json";
const DEFAULT_COVER = "/assets/img/hero-imperivm.png";

/* =========================
 * Utils
 * ========================= */
function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function safeDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDatePtShort(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  return d
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
    .replace(".", "");
}

function formatDatePtLong(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function timeAgo(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  const now = Date.now();
  const diffMin = Math.max(0, Math.floor((now - d.getTime()) / 60000));
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return "ontem";
  return `há ${diffD} dias`;
}

function normalizedCategoryLabel(cat) {
  const c = (cat || "").toString().trim();
  if (!c) return "Arquivo vivo";
  return ({ noticias: "Notícia", analises: "Análise", debates: "Debate", mercado: "Mercado" })[c]
    || c.charAt(0).toUpperCase() + c.slice(1);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

function getQueryParam(name) {
  const sp = new URLSearchParams(window.location.search);
  return (sp.get(name) || "").trim();
}

/* =========================
 * Data loaders
 * ========================= */
function withTimeout(signal, ms) {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function loadEditorialCatalogue(signal) {
  try {
    const editorial = await fetch("/api/posts", {
      cache: "no-store",
      signal: withTimeout(signal, 2000),
    });
    if (editorial.ok) {
      const data = await editorial.json();
      if (Array.isArray(data.posts)) return { posts: data.posts, source: "editorial", checkedAt: Date.now() };
    }
  } catch {
    // O catálogo do build mantém a leitura disponível durante uma falha do Editorial.
  }

  signal?.throwIfAborted();
  const response = await fetch(POSTS_INDEX_URL, { cache: "no-store", signal: withTimeout(signal, 3000) });
  if (!response.ok) throw new Error("O catálogo editorial está indisponível.");
  const data = await response.json();
  if (!Array.isArray(data.posts)) throw new Error("O formato do catálogo é inválido.");
  return {
    posts: data.posts,
    source: "snapshot",
    checkedAt: Date.now(),
    modifiedAt: response.headers.get("Last-Modified"),
  };
}

export async function loadCompiledPosts(signal) {
  return (await loadEditorialCatalogue(signal)).posts;
}

export async function loadAuthors(signal) {
  try {
    let res = await fetch("/api/editorial/authors", { cache: "no-store", signal: withTimeout(signal, 2500) }).catch(() => null);
    if (!res?.ok || !res.headers.get("Content-Type")?.includes("json")) res = await fetch(AUTHORS_URL, { cache: "no-store", signal: withTimeout(signal, 3000) });
    if (!res.ok) return [];
    const data = await res.json();
    const arr = Array.isArray(data.authors) ? data.authors : [];
    // normaliza: aceita authors.json com `id` (e opcional `slug`)
    return arr.map((a) => (a && typeof a === "object" ? { ...a, slug: a.slug || a.id } : a));
  } catch {
    return [];
  }
}

export function resolveAuthor(post, authors) {
  const id = (post.authorId || "").trim();
  if (id && Array.isArray(authors)) {
    const found = authors.find((a) => a && a.id === id);
    if (found) return found;
  }
  // fallback: se ainda houver post.author como string
  if (post.author) return { id: "", slug: "", name: post.author };
  return null;
}

/* =========================
 * Share bars (5.3)
 * ========================= */
function renderShareBars(bars, { title, url }, signal) {
  if (!bars || !bars.length) return;

  const baseText = `Império BTC | ${title} — ${url}`;
  const links = {
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(baseText)}`,
    wa: `https://wa.me/?text=${encodeURIComponent(baseText)}`,
    tg: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`Império BTC | ${title}`)}`,
  };

  const html = `
    <span class="share-label">Compartilhar</span>
    <a class="share-btn" data-share="x" href="${links.x}" target="_blank" rel="noopener noreferrer">X</a>
    <a class="share-btn" data-share="wa" href="${links.wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    <a class="share-btn" data-share="tg" href="${links.tg}" target="_blank" rel="noopener noreferrer">Telegram</a>
    <button class="share-btn is-ghost" type="button" data-share="copy">Copiar link</button>
  `.trim();

  bars.forEach((bar) => {
    bar.innerHTML = html;

    const btn = bar.querySelector('[data-share="copy"]');
    if (!btn) return;
    const label = btn.textContent;
    let timer;
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });

    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(url);
      if (signal.aborted) return;
      btn.textContent = ok ? "Link copiado" : "Falhou";
      clearTimeout(timer);
      timer = window.setTimeout(() => { btn.textContent = label; }, 1200);
    });
  });
}

/* =========================
 * Prev/Next (4.3) — ordem "new"
 * ========================= */
function computePrevNext(posts, slug) {
  const sorted = [...posts].sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  const idx = sorted.findIndex((p) => p.slug === slug);
  if (idx === -1) return { prev: null, next: null };

  // Em "new": idx-1 é mais novo (próximo), idx+1 é mais antigo (anterior)
  const next = idx > 0 ? sorted[idx - 1] : null;
  const prev = idx < sorted.length - 1 ? sorted[idx + 1] : null;
  return { prev, next };
}

function initTrackedSharing(post, bars, root, signal) {
  if (post.category !== "noticias" || post._missing) return;
  const panel = root.querySelector("[data-tracked-sharing]");
  if (!panel) return;
  panel.hidden = false;

  const button = panel.querySelector("[data-create-share]");
  const message = panel.querySelector("[data-share-message]");
  const input = panel.querySelector("[data-share-url]");
  const parentId = getQueryParam("scar");
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const validParent = uuid.test(parentId) ? parentId : null;
  if (validParent && window.crypto?.randomUUID) {
    try {
      let visitorId = localStorage.getItem("imperio.visitor");
      if (!uuid.test(visitorId)) {
        visitorId = crypto.randomUUID();
        localStorage.setItem("imperio.visitor", visitorId);
      }
      fetch(`/api/compartilhamentos/${validParent}/views`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: post.slug, visitorId }),
        signal: AbortSignal.timeout(8000),
      }).catch(() => {});
    } catch {
      // A leitura continua quando o navegador bloqueia o armazenamento local.
    }
  }

  let sessionToken;
  try { sessionToken = sessionStorage.getItem("imperio.session"); } catch { /* sessão indisponível */ }
  if (!sessionToken) {
    button.hidden = true;
    panel.querySelector("[data-share-account]").textContent = "Entre para gerar um link rastreável";
    return;
  }

  button.addEventListener("click", async () => {
    const token = sessionStorage.getItem("imperio.session");
    if (!token) {
      message.textContent = "Entre na sua conta para gerar um link.";
      return;
    }
    button.disabled = true;
    message.textContent = "Gerando link…";
    try {
      const response = await fetch("/api/compartilhamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slug: post.slug, parentId: validParent }),
        signal: withTimeout(signal, 8000),
      });
      if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.");
      if (response.status === 404) throw new Error("O link de origem ou a notícia não está disponível.");
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail || "Não foi possível gerar o link.");
      }
      const share = await response.json();
      signal.throwIfAborted();
      const link = new URL("post.html", location.href);
      link.searchParams.set("slug", post.slug);
      link.searchParams.set("scar", share.id);
      input.value = link.href;
      input.hidden = false;
      renderShareBars(bars, { title: post.title, url: link.href }, signal);
      message.textContent = "Link criado. Use os botões de compartilhamento ou copie o endereço.";
    } catch (error) {
      message.textContent = error.name === "TimeoutError" ? "O serviço demorou a responder. Tente novamente." : error.message;
    } finally {
      button.disabled = false;
    }
  });
}

function mountSections(root) {
  const selector = root.querySelector("[data-section-selector]");
  if (!selector) return;

  const toggle = selector.querySelector(".section-toggle");
  selector.dataset.ready = "";
  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  });
  selector.addEventListener("keydown", event => {
    if (event.key !== "Escape" || toggle.getAttribute("aria-expanded") !== "true") return;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  });
}

function mountCatalogue(root, signal, section) {

  const el = {
    featured: root.querySelector("[data-featured]"),
    featuredLink: root.querySelector("[data-featured-link]"),
    featuredImg: root.querySelector("[data-featured-img]"),
    featuredKicker: root.querySelector("[data-featured-kicker]"),
    featuredTitle: root.querySelector("[data-featured-title]"),
    featuredExcerpt: root.querySelector("[data-featured-excerpt]"),
    featuredMeta: root.querySelector("[data-featured-meta]"),
    latestList: root.querySelector("[data-latest-list]"),
    cardsGrid: root.querySelector("[data-cards-grid]"),
    pagination: root.querySelector("[data-pagination]"),
    search: root.querySelector("[data-search]"),
    sort: root.querySelector("[data-sort]"),
    filters: root.querySelector("[data-filters]"),
    tools: root.querySelector("[data-catalogue-tools]"),
    results: root.querySelector("[data-catalogue-results]"),
    summary: root.querySelector("[data-results-summary]"),
    latestPanel: root.querySelector("[data-latest]"),
    state: root.querySelector("[data-catalogue-state]"),
    status: root.querySelector("[data-catalogue-status]"),
    clear: root.querySelector("[data-clear-search]"),
    retry: root.querySelector("[data-retry-search]"),
    source: root.querySelector("[data-catalogue-source]"),
    skeleton: root.querySelector("[data-catalogue-skeleton]"),
  };

  const PER_PAGE = 9;
  const cacheKey = "imperivm.catalogue.last";
  const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const categoryName = { noticias: "Notícia", analises: "Análise técnica", debates: "Debate", mercado: "Mercado" };
  const marketTopics = new Set(["mercado", "macro", "etf", "liquidez", "ciclos"]);
  const alphabet = new Intl.Collator("pt-BR");
  const allTopics = el.filters.querySelector("[data-tag]");
  let filterOptions = "";
  let posts = [];
  let authors = [];
  let catalogue = null;
  let loading = false;

  function parseUrlState() {
    const sp = new URLSearchParams(window.location.search);
    const sort = sp.get("sort");
    const pageNumber = Number(sp.get("page"));
    return {
      q: (sp.get("q") || "").trim(),
      tag: sp.get("tag")?.trim() || "Todas",
      sort: ["old", "popular"].includes(sort) ? sort : "new",
      page: Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1,
    };
  }

  function sortPosts(items, sortMode) {
    const arr = [...items];
    if (sortMode === "old") {
      arr.sort((a, b) => new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0));
    } else if (sortMode === "popular") {
      arr.sort((a, b) => (b.views7d || 0) - (a.views7d || 0));
    } else {
      arr.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
    }
    return arr;
  }

  function normalize(value) {
    return String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
  }

  function relatedToMarket(post) {
    return post.category === "mercado" || (Array.isArray(post.tags) && post.tags.some(tag => marketTopics.has(normalize(tag))));
  }

  function filterPosts(items, state) {
    const words = normalize(state.q).split(/\s+/).filter(Boolean);
    const searchAllCategories = section === "noticias" && words.length > 0;
    return items.filter(post => {
      if (section === "mercado" && !relatedToMarket(post)) return false;
      if (!searchAllCategories && section !== "mercado" && post.category !== section) return false;
      if (!words.length) return true;
      const tags = Array.isArray(post.tags) ? post.tags : [];
      const author = resolveAuthor(post, authors);
      const haystack = normalize([post.title, post.excerpt, author?.name, post.authorId,
        post.category, categoryName[post.category], ...tags].join(" "));
      return words.every(word => haystack.includes(word));
    });
  }

  function tagsOf(post) {
    return Array.isArray(post.tags) ? post.tags : [];
  }

  function updateTopics(items, selected) {
    const tags = new Map();
    for (const post of items) {
      for (const tag of tagsOf(post)) {
        const key = normalize(tag);
        if (key && key !== "todas" && !tags.has(key)) tags.set(key, tag);
      }
    }
    const selectedKey = normalize(selected);
    if (selectedKey !== "todas" && !tags.has(selectedKey)) tags.set(selectedKey, selected);
    const options = [...tags.values()].sort(alphabet.compare);
    const signature = JSON.stringify(options);

    if (filterOptions !== signature) {
      filterOptions = signature;
      const buttons = options.map(tag => {
        const button = document.createElement("button");
        button.className = "chip";
        button.type = "button";
        button.dataset.tag = tag;
        button.textContent = tag;
        return button;
      });
      el.filters.replaceChildren(allTopics, ...buttons);
    }
    const buttons = el.filters.querySelectorAll("[data-tag]");
    buttons.forEach(button => {
      const active = normalize(button.dataset.tag) === selectedKey;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function publicationMeta(post, date) {
    const parts = [date, post._missing ? "Texto indisponível" : `${post.readingMinutes || 4} min`];
    return parts.filter(Boolean).join(" · ");
  }

  function renderFeatured(post) {
    el.featured.hidden = !post;
    if (!post) {
      el.featuredLink.removeAttribute("href");
      el.featuredImg.removeAttribute("src");
      [el.featuredTitle, el.featuredKicker, el.featuredExcerpt, el.featuredMeta].forEach(node => {
        node.textContent = "";
      });
      return;
    }

    const kind = post.type === "video" ? "Vídeo" : categoryName[post.category] || "Publicação";
    const kicker = `${kind} · ${post.tags?.[0] || "Arquivo vivo"}`;

    if (el.featuredLink) el.featuredLink.href = `post.html?slug=${encodeURIComponent(post.slug)}`;
    if (el.featuredImg) {
      el.featuredImg.src = post.coverImage || DEFAULT_COVER;
      el.featuredImg.toggleAttribute("data-fallback-cover", !post.coverImage);
    }
    if (el.featuredKicker) el.featuredKicker.textContent = kicker;
    if (el.featuredTitle) el.featuredTitle.textContent = post.title || "";
    if (el.featuredExcerpt) el.featuredExcerpt.textContent = post.excerpt || "";

    if (el.featuredMeta) {
      const date = post.publishedAt ? formatDatePtShort(post.publishedAt) : "";
      el.featuredMeta.textContent = publicationMeta(post, date);
    }
  }

  function renderLatest(list) {
    el.latestPanel.hidden = !list.length;
    el.latestList.innerHTML = list
      .map((p) => {
        const tag = p.tags && p.tags[0] ? p.tags[0] : "Atualização";
        return `
          <li class="latest-item">
            <a href="post.html?slug=${encodeURIComponent(p.slug)}">
              <span class="latest-tag">${escapeHtml(tag)}</span>
              <span class="latest-text">${escapeHtml(p.title)}</span>
              <span class="latest-time">${escapeHtml(p._missing ? "Texto indisponível" : timeAgo(p.publishedAt))}</span>
            </a>
          </li>
        `.trim();
      })
      .join("");
  }

  function renderCards(list) {
    el.cardsGrid.hidden = !list.length;
    el.cardsGrid.innerHTML = list
      .map((p) => {
        const badge = p.type === "video" ? "Vídeo" : categoryName[p.category] || "Publicação";
        const img = p.coverImage || DEFAULT_COVER;
        const date = p.publishedAt ? formatDatePtShort(p.publishedAt) : "";
        const meta = publicationMeta(p, date);

        return `
          <article class="card">
            <a class="card-link" href="post.html?slug=${encodeURIComponent(p.slug)}">
              <div class="card-media">
                <img src="${escapeHtml(img)}" alt="" loading="lazy">
                <span class="badge">${escapeHtml(badge)}</span>
              </div>
              <div class="card-body">
                <h3 class="card-title">${escapeHtml(p.title)}</h3>
                <p class="card-excerpt">${escapeHtml(p.excerpt || "")}</p>
                <div class="card-meta"><span>${escapeHtml(meta)}</span></div>
              </div>
            </a>
          </article>
        `.trim();
      })
      .join("");
  }

  function stateUrl(state) {
    const params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.tag !== "Todas") params.set("tag", state.tag);
    if (state.sort !== "new") params.set("sort", state.sort);
    if (state.page > 1) params.set("page", state.page);
    return location.pathname + (params.size ? "?" + params : "");
  }

  function renderPagination(total, state) {
    el.pagination.hidden = total < 2;
    el.pagination.replaceChildren();
    if (total < 2) return;

    const addLink = (page, label) => {
      if (page < 1 || page > total) return;
      const link = document.createElement("a");
      link.className = "page-btn";
      link.href = stateUrl({ ...state, page });
      link.textContent = label;
      if (page === state.page && label === String(page)) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
      if (label === String(page)) link.setAttribute("aria-label", `Página ${page}`);
      el.pagination.append(link);
    };

    addLink(state.page - 1, "Anterior");
    for (let page = Math.max(1, state.page - 2); page <= Math.min(total, state.page + 2); page++) {
      addLink(page, String(page));
    }
    addLink(state.page + 1, "Próxima");
  }

  function updateFilters(state) {
    if (document.activeElement !== el.search) el.search.value = state.q;
    el.sort.value = state.sort;
    el.clear.hidden = !state.q && state.tag === "Todas" && state.sort === "new";
  }

  function render(state) {
    updateFilters(state);
    const candidates = catalogue ? filterPosts(posts, state) : [];
    updateTopics(candidates, state.tag);
    if (!catalogue) return;

    const selected = normalize(state.tag);
    const filtered = selected === "todas" ? candidates
      : candidates.filter(post => tagsOf(post).some(tag => normalize(tag) === selected));
    const sorted = sortPosts(filtered, state.sort);
    const [featured, ...secondary] = sorted;
    const remaining = secondary.slice(5);
    const totalPages = Math.max(1, Math.ceil(remaining.length / PER_PAGE));
    const page = Math.min(totalPages, state.page);
    const start = (page - 1) * PER_PAGE;
    el.state.dataset.state = sorted.length ? "ready" : "empty";
    el.status.textContent = sorted.length
      ? (sorted.length === 1 ? "1 publicação encontrada." : `${sorted.length} publicações encontradas.`)
      : "Nenhuma publicação encontrada.";
    el.summary.hidden = !featured;
    renderFeatured(featured);
    renderLatest(secondary.slice(0, 5));
    renderCards(remaining.slice(start, start + PER_PAGE));
    renderPagination(totalPages, { ...state, page });
  }

  function update(state) {
    history.replaceState(history.state, "", stateUrl(state));
    document.dispatchEvent(new Event("imperivm:query"));
    render(state);
  }

  function readCache() {
    try {
      const entry = JSON.parse(sessionStorage.getItem(cacheKey));
      return Array.isArray(entry?.posts) && Number.isFinite(entry?.checkedAt)
        ? { ...entry, source: "cache" }
        : null;
    } catch {
      return null;
    }
  }

  function showSource() {
    const backup = catalogue.source !== "editorial";
    const referenceDate = catalogue.modifiedAt && safeDate(catalogue.modifiedAt);
    el.source.hidden = !backup;
    if (backup) {
      const label = catalogue.source === "cache" ? "Cópia da sessão" : "Catálogo local";
      const when = referenceDate ? "atualizado em" : "consultado em";
      el.source.textContent = `${label} · ${when} ${dateFormat.format(referenceDate || catalogue.checkedAt)}`;
    }
  }

  async function loadCatalogue() {
    if (loading) return;
    loading = true;
    el.retry.hidden = true;
    el.state.dataset.state = "loading";
    el.skeleton.hidden = false;
    el.results.setAttribute("aria-busy", "true");
    el.status.textContent = "Carregando publicações…";

    const [result, loadedAuthors] = await Promise.all([
      loadEditorialCatalogue(signal).catch(() => null),
      loadAuthors(signal),
    ]);
    if (signal.aborted) return;
    authors = loadedAuthors;
    catalogue = result || readCache();
    if (result) {
      try { sessionStorage.setItem(cacheKey, JSON.stringify(result)); } catch { /* cache opcional */ }
    }

    el.skeleton.hidden = true;
    el.results.setAttribute("aria-busy", "false");
    loading = false;
    if (!catalogue) {
      el.state.dataset.state = "error";
      el.status.textContent = "O catálogo está indisponível. Tente novamente.";
      el.retry.hidden = false;
      return;
    }
    posts = catalogue.posts;
    showSource();
    render(parseUrlState());
  }

  let timer;
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  const fromFilters = () => {
    clearTimeout(timer);
    update({
      ...parseUrlState(),
      q: el.search.value.trim(),
      sort: el.sort.value,
      page: 1,
    });
  };
  const queueSearch = event => {
    if (event.isComposing) return;
    clearTimeout(timer);
    timer = setTimeout(fromFilters, 150);
  };
  el.search.addEventListener("input", queueSearch);
  el.search.addEventListener("compositionend", queueSearch);
  el.tools.addEventListener("submit", event => {
    event.preventDefault();
    fromFilters();
  });
  el.sort.addEventListener("change", fromFilters);
  el.filters.addEventListener("click", event => {
    const button = event.target.closest("[data-tag]");
    if (!button) return;
    clearTimeout(timer);
    update({ q: el.search.value.trim(), sort: el.sort.value, tag: button.dataset.tag, page: 1 });
  });
  el.clear.addEventListener("click", () => {
    clearTimeout(timer);
    el.search.value = "";
    update({ q: "", tag: "Todas", sort: "new", page: 1 });
    el.search.focus();
  });
  el.retry.addEventListener("click", () => {
    el.status.focus();
    loadCatalogue();
  });
  render(parseUrlState());
  return loadCatalogue();
}

/* =========================
 * Post: render + prev/next + share + author link
 * ========================= */
function mountPost(root, signal) {

  const el = {
    title: root.querySelector("[data-post-title]"),
    excerpt: root.querySelector("[data-post-excerpt]"),
    meta: root.querySelector("[data-post-meta]"),
    kicker: root.querySelector("[data-post-kicker]"),
    content: root.querySelector("[data-post-content]"),

    prevLink: root.querySelector("[data-post-prev]"),
    prevTitle: root.querySelector("[data-post-prev-title]"),
    nextLink: root.querySelector("[data-post-next]"),
    nextTitle: root.querySelector("[data-post-next-title]"),

    shareBars: Array.from(root.querySelectorAll("[data-share-bar]")),
  };

  function setAdjacent(link, title, post) {
    link.hidden = !post;
    if (!post) {
      link.removeAttribute("href");
      return;
    }
    link.href = `post.html?slug=${encodeURIComponent(post.slug)}`;
    title.textContent = post.title;
  }

  function prepareArticleContent() {
    for (const heading of el.content.querySelectorAll("h1")) {
      if (heading.textContent.trim() === el.title.textContent.trim() && heading === el.content.firstElementChild) {
        heading.remove();
        continue;
      }
      const subheading = document.createElement("h2");
      for (const { name, value } of heading.attributes) subheading.setAttribute(name, value);
      subheading.replaceChildren(...heading.childNodes);
      heading.replaceWith(subheading);
    }

    const scrollAreas = [...el.content.querySelectorAll("pre")];
    for (const table of el.content.querySelectorAll("table")) {
      const container = document.createElement("div");
      container.className = "post-scroll";
      table.before(container);
      container.append(table);
      scrollAreas.push(container);
    }

    if (!scrollAreas.length) return;
    const observer = new ResizeObserver(() => {
      for (const area of scrollAreas) {
        if (area.scrollWidth > area.clientWidth) {
          area.tabIndex = 0;
          area.setAttribute("role", "region");
          area.setAttribute("aria-label", area.matches("pre") ? "Código com rolagem horizontal" : "Tabela com rolagem horizontal");
        } else {
          area.removeAttribute("tabindex");
          area.removeAttribute("role");
          area.removeAttribute("aria-label");
        }
      }
    });
    for (const area of scrollAreas) observer.observe(area);
    signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  }

  return (async () => {
    const slug = getQueryParam("slug");
    if (!slug) throw new Error("O endereço da publicação está incompleto.");

    const [posts, authors] = await Promise.all([loadCompiledPosts(signal), loadAuthors(signal)]);
    signal.throwIfAborted();

    const post = posts.find((p) => p.slug === slug);
    if (!post) throw new Error("A publicação não foi encontrada.");

    if (el.title) el.title.textContent = post.title || "";
    if (el.excerpt) el.excerpt.textContent = post.excerpt || "";

    if (el.kicker) {
      const tag = Array.isArray(post.tags) && post.tags[0] ? post.tags[0] : "Arquivo vivo";
      el.kicker.textContent = `${normalizedCategoryLabel(post.category)} • ${tag}`;
    }

    if (el.meta) {
      const date = post.publishedAt ? formatDatePtLong(post.publishedAt) : "";
      const mins = post.readingMinutes || 4;

      const parts = [];
      if (date) parts.push(escapeHtml(date));
      parts.push(`${mins} min`);

      const author = resolveAuthor(post, authors);
      const authorHtml = author
        ? author.slug
          ? `<a class="post-author-link" href="autor.html?slug=${encodeURIComponent(author.slug)}">${escapeHtml(
              author.name
            )}</a>`
          : `<span class="post-author-link">${escapeHtml(author.name)}</span>`
        : "";

      el.meta.innerHTML = `
        ${parts.join(" • ")}
        ${authorHtml ? `<span aria-hidden="true"> • </span>${authorHtml}` : ""}
      `.trim();
    }

    document.title = `${post.title || "Post"} — Imperivm Bitcoin`;

    const html = !post._missing && post.contentHtml || "<p>O texto desta publicação está indisponível.</p>";
    if (el.content && typeof post.markdown === "string" && !post._missing) el.content.replaceChildren(renderMarkdown(post.markdown));
    else if (el.content) el.content.innerHTML = html;
    if (el.content && !post._missing && typeof post.markdown === "string" && post.coverImage) {
      const cover = document.createElement("img");
      cover.className = "post-editorial-cover";
      cover.alt = "";
      if (configureEditorialImage(cover, post.coverImage)) el.content.before(cover);
    }

    prepareArticleContent();

    if (el.content) {
      el.content.querySelectorAll("a").forEach((a) => {
        const href = a.getAttribute("href") || "";
        if (/^https?:\/\//i.test(href) && a.origin !== location.origin) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        }
      });
    }

    if (!post._missing) {
      mountReadingTools(root, el.content, signal);
      root.querySelector("[data-share-top]").hidden = false;
      root.querySelector("[data-share-bottom]").hidden = false;
      renderShareBars(el.shareBars, { title: post.title, url: window.location.href }, signal);
      initTrackedSharing(post, el.shareBars, root, signal);
    }

    const { prev, next } = computePrevNext(posts, slug);
    setAdjacent(el.prevLink, el.prevTitle, prev);
    setAdjacent(el.nextLink, el.nextTitle, next);
    root.querySelector("[data-post-navigation]").hidden = !prev && !next;
  })().catch((err) => {
    if (signal.aborted) return;
    console.error(err);
    if (el.title) el.title.textContent = "Post indisponível";
    if (el.content) {
      el.content.innerHTML = `
        <p role="status">${escapeHtml(err?.message || "Não foi possível carregar a publicação.")}</p>
      `.trim();
    }
  });
}

/* =========================
 * Autor (MVP): autor.html?slug=...
 * Requisitos de markup (mínimo):
 * - body data-page="autor"
 * - [data-author-name], [data-author-role], [data-author-bio]
 * - [data-author-avatar] (img) opcional
 * - [data-author-x], [data-author-tg], [data-author-site] (links individuais)
 * - [data-author-count] opcional
 * - [data-author-posts] container (cards)
 * ========================= */
function mountAutor(root, signal) {

  const el = {
    name: root.querySelector("[data-author-name]"),
    role: root.querySelector("[data-author-role]"),
    bio: root.querySelector("[data-author-bio]"),
    avatar: root.querySelector("[data-author-avatar]"),

    // links individuais (como no seu HTML)
    linkX: root.querySelector("[data-author-x]"),
    linkTg: root.querySelector("[data-author-tg]"),
    linkSite: root.querySelector("[data-author-site]"),

    count: root.querySelector("[data-author-count]"),
    posts: root.querySelector("[data-author-posts]"),
  };

  function pickXHandle(links) {
    // Preferências (se você quiser guardar isso no JSON no futuro):
    // links.xHandle / links.handle / links.username
    const h = (links?.xHandle || links?.handle || links?.username || "").toString().trim();
    if (h) return h.replace(/^@/, "");

    const xUrl = (links?.x || "").toString().trim();
    if (!xUrl) return "";
    // tenta extrair da URL
    const m = xUrl.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})/i);
    if (!m) return "";
    const handle = (m[1] || "").trim();
    if (!handle) return "";
    if (/SEU_USUARIO/i.test(handle)) return "";
    return handle;
  }

  function renderAuthorLinks(linksObj) {
    const links = linksObj && typeof linksObj === "object" ? linksObj : {};

    const setLink = (elLink, href, label) => {
      if (!elLink) return;
      const has = !!(href && String(href).trim() && String(href).trim() !== "#");
      if (has) {
        elLink.hidden = false;
        elLink.href = String(href).trim();
        if (label) elLink.textContent = label;
      } else {
        elLink.hidden = true;
        elLink.removeAttribute("href");
      }
    };

    // X (opcional: troca X por @handle quando der)
    const handle = pickXHandle(links);
    setLink(el.linkX, links.x, handle ? `@${handle}` : "X");

    // Telegram / Site (mantém rótulos do HTML se existirem)
    setLink(el.linkTg, links.telegram);
    setLink(el.linkSite, links.site);
  }

  function renderAuthorPosts(posts) {
    if (!el.posts) return;

    el.posts.innerHTML = posts
      .map((p) => {
        const categoryLabels = {
          noticias: "Notícia",
          analises: "Análise técnica",
          debates: "Debate",
          mercado: "Mercado"
        };

        const badge = p.type === "video"
          ? "Vídeo"
          : categoryLabels[p.category] || "Artigo";
        const img = p.coverImage || DEFAULT_COVER;
        const date = p.publishedAt ? formatDatePtShort(p.publishedAt) : "";
        const meta = `${date ? `${date} • ` : ""}${p.readingMinutes || 4} min`;

        return `
          <article class="card">
            <a class="card-link" href="post.html?slug=${encodeURIComponent(p.slug)}">
              <div class="card-media">
                <img src="${escapeHtml(img)}" alt="" loading="lazy">
                <span class="badge">${escapeHtml(badge)}</span>
              </div>
              <div class="card-body">
                <h3 class="card-title">${escapeHtml(p.title)}</h3>
                <p class="card-excerpt">${escapeHtml(p.excerpt || "")}</p>
                <div class="card-meta"><span>${escapeHtml(meta)}</span></div>
              </div>
            </a>
          </article>
        `.trim();
      })
      .join("");
  }

  return (async () => {
    const slug = getQueryParam("slug");
    if (!slug) throw new Error("Autor sem slug. Abra como autor.html?slug=...");

    const [authors, posts] = await Promise.all([loadAuthors(signal), loadCompiledPosts(signal)]);
    signal.throwIfAborted();

    const author = authors.find((a) => a && a.id === slug)
      || authors.find((a) => a && a.slug === slug);
    if (!author) throw new Error(`Autor não encontrado: ${slug}`);

    if (el.name) el.name.textContent = author.name || "Autor";
    if (el.role) el.role.textContent = author.role || "";
    if (el.bio) el.bio.textContent = author.bio || "";
    if (el.avatar && author.avatar) el.avatar.src = author.avatar;

    renderAuthorLinks(author.links);

    // Controles privados do titular da identidade editorial.
    const token = sessionStorage.getItem("imperio.session");

    if (token) {
      void (async () => {
        try {
          const response = await fetch("/api/editorial/me", {
            headers: {
              Authorization: "Bearer " + token,
              Accept: "application/json"
            },
            cache: "no-store",
            signal: AbortSignal.any([
              signal,
              AbortSignal.timeout(5000)
            ])
          });

          if (!response.ok) return;

          const identity = await response.json();

          if (signal.aborted ||
              sessionStorage.getItem("imperio.session") !== token) return;

          const ownProfile =
            identity.authorId === author.id &&
            ["CENTURIO", "IMPERATOR"].includes(identity.rank);

          const institutionalProfile =
            identity.rank === "IMPERATOR" &&
            author.id === "imperivm";

          if (!ownProfile && !institutionalProfile) return;

          const actions = document.createElement("div");
          actions.className = "author-links author-private-actions";
          actions.setAttribute("aria-label", "Controles do autor");

          const account = document.createElement("a");
          account.className = "chip";
          account.href = "conta.html";
          account.textContent = "Minha conta";

          const publications = document.createElement("a");
          publications.className = "chip";
          publications.href = "curia.html#publicacoes";
          publications.textContent = "Gerenciar publicações";

          actions.append(account, publications);

          root.querySelector(".author-meta")?.append(actions);

          mountProfileEditor({
            actions,
            signal,
            token,
            author,
            onSaved(updated) {
              Object.assign(author, updated);

              if (el.name) el.name.textContent = author.name;
              if (el.bio) el.bio.textContent = author.bio;

              if (el.avatar && author.avatar) {
                el.avatar.src = author.avatar;
              }

              renderAuthorLinks(author.links);

              document.title =
                author.name + " — Imperivm Bitcoin";
            }
          });

        } catch (error) {
          if (!signal.aborted) {
            console.debug("Controles privados indisponíveis.");
          }
        }
      })();
    }

    // posts do autor (pelo authorId)
    const list = posts
      .filter((p) => {
        const aid = String(p.authorId || "").trim();
        if (aid) return aid === author.id;

        const legacyAuthor = String(p.author || "").trim();
        return Boolean(legacyAuthor) && (
          legacyAuthor === author.id ||
          legacyAuthor === author.slug ||
          legacyAuthor === author.name
        );
      })
      .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

    renderAuthorPosts(list);
    if (el.count) {
      const n = list.length;
      el.count.textContent = n === 1 ? "1 publicação" : `${n} publicações`;
    }

    document.title = `${author.name || "Autor"} — Imperivm Bitcoin`;
  })().catch((err) => {
    if (signal.aborted) return;
    console.error(err);
    if (el.name) el.name.textContent = "Autor indisponível";
    if (el.bio) el.bio.textContent = "Não foi possível carregar este autor.";
    if (el.posts) el.posts.innerHTML = "";
    if (el.count) el.count.textContent = "";
    // se links estavam com # no HTML, esconde para não ficar feio
    if (el.linkX) el.linkX.hidden = true;
    if (el.linkTg) el.linkTg.hidden = true;
    if (el.linkSite) el.linkSite.hidden = true;
  });
}


export function mountEditorial(root, signal) {
  mountSections(root);
  const section = root.dataset.route.replace(/\.html$/, "");
  if (["noticias", "analises", "debates", "mercado"].includes(section)) return mountCatalogue(root, signal, section);
  if (section === "post") return mountPost(root, signal);
  if (section === "autor") return mountAutor(root, signal);
}
